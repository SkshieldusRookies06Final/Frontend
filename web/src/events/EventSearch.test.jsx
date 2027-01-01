// 응답 대역으로 보는 화면 시험이다. 실제 API에 붙인 인수조건(test_search_empty_result_shows_message)을 대신하지 않는다.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import EventSearch from './EventSearch.jsx'

const NOW = new Date('2026-12-15T06:20:01.500Z') // 한국 15:20:01
const EMPTY = '조회 조건에 해당하는 이벤트가 없습니다.'
const FUTURE = '종료 시각이 현재보다 늦습니다. 저장된 이벤트를 기준으로 조회합니다.'
const CHANGED = /지금 입력한 조건과 다릅니다/

let requests // 보낸 차례대로 { query, answer(body, status) }

const makeEvent = (id, over = {}) => ({
  event_id: id, '@timestamp': '2026-12-15T06:18:02.000Z', source_type: 'web', message: `message ${id}`, ...over,
})
const page = (items, total = items.length) => ({ total, page: 1, size: 20, items })
const answer = (i, body, status) => act(async () => requests[i].answer(body, status))
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const click = (name) => fireEvent.click(screen.getByRole('button', { name }))
const dataRows = () => screen.getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell').map((c) => c.textContent))

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
  requests = []
  vi.stubGlobal('fetch', vi.fn((url) => new Promise((resolve) => {
    requests.push({
      url,
      query: Object.fromEntries(new URL(url, 'http://web').searchParams),
      answer: (body, status = 200) => resolve(new Response(JSON.stringify(body), { status })),
    })
  })))
})
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals() })

test('처음에는 최근 1시간을 한국 시각으로 보이고 UTC로 조회한다', () => {
  render(<EventSearch />)
  expect(screen.getByLabelText('기간 시작 *').value).toMatch(/^2026-12-15T14:20:01/)
  expect(screen.getByLabelText('기간 끝 *').value).toMatch(/^2026-12-15T15:20:01/)
  expect(screen.getByText('이벤트는 한국 날짜 기준 7일 보관합니다.')).toBeTruthy()
  expect(requests).toHaveLength(1)
  expect(requests[0].url.startsWith('/api/events?')).toBe(true)
  // 빈 조건은 보내지 않는다
  expect(requests[0].query).toEqual({ from: '2026-12-15T05:20:01.000Z', to: '2026-12-15T06:20:01.000Z' })
})

test('입력한 조건을 모두 계약의 이름으로, 앞뒤 공백까지 그대로 보낸다', () => {
  render(<EventSearch />)
  type('기간 시작 *', '2026-12-15T00:30:00')
  type('로그 소스', 'cloudtrail')
  type('출발지', ' not-an-ip ')
  type('행위 계정', 'alice')
  type('AWS 계정', '123456789012')
  click('검색')
  expect(requests[1].query).toEqual({
    from: '2026-12-14T15:30:00.000Z', to: '2026-12-15T06:20:01.000Z',
    source_type: 'cloudtrail', src_ip: ' not-an-ip ', user: 'alice', cloud_account: '123456789012',
  })
})

test('공백뿐인 조건을 빼지 않고 그대로 보낸다', () => {
  render(<EventSearch />)
  const blanks = { 출발지: ' ', '행위 계정': '  ', 'AWS 계정': '   ' }
  Object.entries(blanks).forEach(([label, value]) => type(label, value))
  click('검색')
  // 빠지면 조건 없는 검색이 되어 결과가 조용히 넓어진다
  expect(requests[1].query).toEqual({ ...requests[0].query, src_ip: ' ', user: '  ', cloud_account: '   ' })
})

test('전체 건수와 이벤트를 서버가 준 순서로 보인다', async () => {
  render(<EventSearch />)
  await answer(0, page([
    makeEvent('b', { action: 'failure', src_ip: '198.51.100.90' }),
    makeEvent('a', { '@timestamp': '2026-12-14T15:00:00.000Z', source_type: 'cloudtrail', event_name: 'ConsoleLogin', action: 'success', user: 'alice', cloud_account: '123456789012' }),
  ], 12480))
  expect(screen.getByText('전체 12,480건')).toBeTruthy()
  expect(dataRows()).toEqual([
    ['2026-12-15 15:18:02', 'web', '-', 'failure', '198.51.100.90', '-', '-', 'message b'],
    ['2026-12-15 00:00:00', 'cloudtrail', 'ConsoleLogin', 'success', '-', 'alice', '123456789012', 'message a'],
  ])
  expect(screen.queryByText(EMPTY)).toBeNull()
  expect(screen.queryByText(FUTURE)).toBeNull()
})

test('로딩 중에는 조건을 그대로 두고 결과 자리에 로딩을 보인다', async () => {
  render(<EventSearch />)
  await answer(0, page([makeEvent('old')]))
  type('행위 계정', 'alice')
  click('검색')
  const result = screen.getByRole('region', { name: '검색 결과' })
  expect(result.getAttribute('aria-busy')).toBe('true')
  expect(screen.getByText('이벤트를 조회하는 중입니다.')).toBeTruthy()
  expect(screen.queryByText('message old')).toBeNull()
  expect(screen.getByLabelText('행위 계정').value).toBe('alice')
  await answer(1, page([]))
  expect(result.getAttribute('aria-busy')).toBe('false')
  expect(screen.getByLabelText('행위 계정').value).toBe('alice')
})

test('빈 결과에는 조건과 표 머리를 남기고 안내를 보인다', async () => {
  render(<EventSearch />)
  expect(screen.queryByText(EMPTY)).toBeNull()
  await answer(0, page([]))
  expect(screen.getByText(EMPTY)).toBeTruthy()
  expect(screen.getByText('전체 0건')).toBeTruthy()
  expect(screen.getByText('2026-12-15 14:20:01 ~ 15:20:01 · 전체 로그 소스')).toBeTruthy()
  expect(screen.getAllByRole('columnheader')).toHaveLength(8)
})

test('끝이 미래면 결과와 함께 안내를 보인다', async () => {
  render(<EventSearch />)
  type('기간 끝 *', '2026-12-15T15:20:02')
  click('검색')
  await answer(1, page([makeEvent('a')]))
  expect(screen.getByText(FUTURE)).toBeTruthy()
  expect(screen.getByText('message a')).toBeTruthy()
})

test('입력을 바꿔도 결과에 쓴 조건은 그대로이고 다르다고 알린다', async () => {
  render(<EventSearch />)
  await answer(0, page([makeEvent('a')]))
  expect(screen.queryByText(CHANGED)).toBeNull()
  type('로그 소스', 'web')
  expect(screen.getByText('2026-12-15 14:20:01 ~ 15:20:01 · 전체 로그 소스 · 지금 입력한 조건과 다릅니다')).toBeTruthy()
  expect(requests).toHaveLength(1)
  click('검색')
  await answer(1, page([makeEvent('a')]))
  expect(screen.getByText('2026-12-15 14:20:01 ~ 15:20:01 · web')).toBeTruthy()
  expect(screen.queryByText(CHANGED)).toBeNull()
})

test('결과에 쓴 조건에서 눈에 띄지 않는 공백을 원문 그대로 구별해 보인다', async () => {
  render(<EventSearch />)
  const values = { 출발지: ' 203.0.113.24 ', '행위 계정': 'spoofed  value', 'AWS 계정': '   ' }
  Object.entries(values).forEach(([label, value]) => type(label, value))
  click('검색')
  await answer(1, page([]))
  const applied = screen.getByText('결과에 쓴 조건').parentElement
  expect([...applied.querySelectorAll('code')].map((code) => code.textContent)).toEqual(Object.values(values))
  expect(applied.textContent).toContain(
    '출발지  203.0.113.24  (공백 2자 포함) · 행위 계정 spoofed  value (공백 2자 포함) · AWS 계정     (공백 3자 포함)',
  )
  // 표시만 바꾼다. 보낸 값은 입력 그대로다
  expect(requests[1].query).toMatchObject({ src_ip: ' 203.0.113.24 ', user: 'spoofed  value', cloud_account: '   ' })
})

test('탭처럼 빈칸과 헷갈리는 공백도 구별해 보인다', async () => {
  render(<EventSearch />)
  type('행위 계정', 'spoofed\tvalue')
  click('검색')
  await answer(1, page([]))
  expect(screen.getByText(/공백 1자 포함/).querySelector('code').textContent).toBe('spoofed\tvalue')
})

test('낱말 사이 빈칸 하나뿐인 일반 조건값은 꾸미지 않고 보인다', async () => {
  render(<EventSearch />)
  type('출발지', '203.0.113.24')
  type('행위 계정', 'spoofed value')
  type('AWS 계정', '123456789012')
  click('검색')
  await answer(1, page([]))
  expect(screen.getByText('2026-12-15 14:20:01 ~ 15:20:01 · 전체 로그 소스 · 출발지 203.0.113.24 · 행위 계정 spoofed value · AWS 계정 123456789012')).toBeTruthy()
  expect(screen.queryByText(/공백/)).toBeNull()
})

test('먼저 보낸 요청의 늦은 응답은 나중 결과를 덮어쓰지 않는다', async () => {
  render(<EventSearch />)
  type('행위 계정', 'alice')
  click('검색')
  await answer(1, page([makeEvent('new')]))
  await answer(0, page([makeEvent('old')]))
  expect(screen.getByText('message new')).toBeTruthy()
  expect(screen.queryByText('message old')).toBeNull()
  expect(screen.getByText(/행위 계정 alice/)).toBeTruthy()
})

test('먼저 보낸 요청의 응답이 먼저 와도 마지막 요청을 계속 기다린다', async () => {
  render(<EventSearch />)
  click('검색')
  await answer(0, { code: 'STORE_UNAVAILABLE' }, 503)
  expect(screen.getByRole('region', { name: '검색 결과' }).getAttribute('aria-busy')).toBe('true')
  await answer(1, page([makeEvent('new')]))
  expect(screen.getByText('message new')).toBeTruthy()
})

test('"현재 시각으로"는 끝만 지금으로 바꾸고, 초기화는 처음 조건으로 되돌린다', () => {
  render(<EventSearch />)
  type('출발지', '203.0.113.24')
  vi.setSystemTime(new Date('2026-12-15T07:00:00Z'))
  click('현재 시각으로')
  expect(screen.getByLabelText('기간 시작 *').value).toMatch(/^2026-12-15T14:20:01/)
  expect(screen.getByLabelText('기간 끝 *').value).toMatch(/^2026-12-15T16:00/)
  click('초기화')
  expect(screen.getByLabelText('기간 시작 *').value).toMatch(/^2026-12-15T15:00/)
  expect(screen.getByLabelText('출발지').value).toBe('')
  expect(requests).toHaveLength(1)
})

test('조회에 실패하면 빈 결과 안내를 보이지 않는다', async () => {
  render(<EventSearch />)
  await answer(0, { code: 'STORE_UNAVAILABLE', message: '-' }, 503)
  expect(screen.queryByText(EMPTY)).toBeNull()
  expect(screen.getByRole('region', { name: '검색 결과' }).getAttribute('aria-busy')).toBe('false')
})
