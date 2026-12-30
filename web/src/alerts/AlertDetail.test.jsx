import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import AlertMain from './AlertMain.jsx'

const SUMMARY = { open_by_priority: { P1: 0, P2: 0, P3: 0 }, open_by_status: { NEW: 0, ACK: 0 }, closed_by_priority: { P1: 1, P2: 0, P3: 0 } }
const EVIDENCE = { group: { src_ip: '203.0.113.7' }, source_type: 'aws_waf', from: '2026-12-21T05:42:48Z', to: '2026-12-21T06:42:48Z' }
const T1 = { from_status: null, to_status: 'NEW', memo: null, changed_by: 'SYSTEM', changed_at: '2026-12-21T06:12:51Z' }
const T2 = { from_status: 'NEW', to_status: 'ACK', memo: null, changed_by: 'agenta', changed_at: '2026-12-21T06:17:48Z' }
const T3 = { from_status: 'ACK', to_status: 'CLOSED', memo: '차단 확인', changed_by: 'agenta', changed_at: '2026-12-21T06:30:00Z' }

function detail(id, over = {}) {
  return {
    id,
    priority: 'P1',
    rule_id: 'R-012',
    rule_name: `규칙 ${id}`,
    source_type: 'aws_waf',
    group: { src_ip: '203.0.113.7' },
    occurred_at: '2026-12-21T06:12:48Z',
    status: 'ACK',
    verdict: null,
    assignee_id: 'agenta',
    ml_probability: 0.87,
    evidence: EVIDENCE,
    history: [T1, T2],
    ...over,
  }
}

let db // 알림 번호 → 상세. 확인(PATCH)이 오면 서버처럼 상태를 바꾼다
let calls // [method, url]
let failDetail // 상세 응답 대신 줄 것

function json(body, status = 200) {
  return Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-21T07:00:00Z') })
  db = new Map()
  calls = []
  failDetail = null
  vi.stubGlobal('fetch', (url, init) => {
    const method = init?.method ?? 'GET'
    calls.push([method, url])
    if (url === '/api/alerts/summary') return json(SUMMARY)
    if (url.startsWith('/api/alerts?')) return json({ items: [...db.values()], total: db.size })
    const id = Number(url.match(/^\/api\/alerts\/(\d+)$/)?.[1])
    if (failDetail) return failDetail()
    const found = db.get(id)
    if (!found) return json({ code: 'NOT_FOUND', message: '없는 알림입니다' }, 404)
    if (method === 'PATCH') db.set(id, { ...found, status: 'ACK', history: [...found.history, T2] })
    return json(db.get(id))
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const row = (name) => screen.findByRole('button', { name: new RegExp(name) })
const panel = () => screen.queryByRole('region', { name: '알림 상세' })
const detailCalls = () => calls.filter(([, url]) => /^\/api\/alerts\/\d+$/.test(url))

async function open(alert, props) {
  db.set(alert.id, alert)
  render(<AlertMain {...props} />)
  fireEvent.click(await row(alert.rule_name))
  await screen.findByRole('heading', { name: `R-012 ${alert.rule_name}` })
  return within(panel())
}

const fact = (p, name) => p.getByText(name).nextSibling.textContent

describe('관제 메인 알림 상세', () => {
  it('test_alert_open_closed_keeps_state', async () => {
    const closed = detail(1, { status: 'CLOSED', verdict: 'TRUE_POSITIVE', history: [T1, T2, T3] })
    const before = structuredClone(closed)

    const p = await open(closed)

    expect(detailCalls()).toEqual([['GET', '/api/alerts/1']])
    expect(calls.filter(([method]) => method !== 'GET')).toEqual([])
    expect(db.get(1)).toEqual(before)
    expect(fact(p, '상태')).toBe('종결')
    expect(fact(p, '판정')).toBe('정탐')
    expect(fact(p, '담당 요원')).toBe('agenta')
    expect(p.getAllByRole('listitem')).toHaveLength(3)
  })

  it('위험 등급 · 규칙 이름 · 로그 소스 · 한국 시각 · 상태 · 판정 · 담당 요원 · 정탐 확률을 보인다', async () => {
    const p = await open(detail(1))
    expect(p.getByText('P1')).toBeTruthy()
    expect(fact(p, '로그 소스')).toBe('aws_waf')
    expect(fact(p, '발생 시각')).toBe('12-21 15:12:48 (KST)')
    expect(fact(p, '상태')).toBe('확인')
    expect(fact(p, '판정')).toBe('-')
    expect(fact(p, '담당 요원')).toBe('agenta')
    expect(fact(p, '정탐 확률 · ML 참고용')).toBe('87%')
  })

  it('정탐 확률과 담당 요원이 비어 있으면 "-"다', async () => {
    const p = await open(detail(1, { status: 'NEW', assignee_id: null, ml_probability: null, history: [T1] }))
    expect(fact(p, '정탐 확률 · ML 참고용')).toBe('-')
    expect(fact(p, '담당 요원')).toBe('-')
  })

  it('상태 변경 이력을 받은 순서대로 시각 · 상태 · 바꾼 사람 · 메모로 보인다', async () => {
    const p = await open(detail(1, { status: 'CLOSED', verdict: 'BENIGN', history: [T1, T2, T3] }))
    expect(p.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      '12-21 15:12:51새 알림SYSTEM',
      '12-21 15:17:48새 알림 → 확인agenta',
      '12-21 15:30:00확인 → 종결agenta차단 확인',
    ])
  })

  it('근거 보기를 누르면 응답의 evidence를 그대로 넘긴다', async () => {
    const onOpenEvidence = vi.fn()
    const p = await open(detail(1), { onOpenEvidence })
    fireEvent.click(p.getByRole('button', { name: '근거 보기' }))
    expect(onOpenEvidence).toHaveBeenCalledExactlyOnceWith(EVIDENCE)
  })

  it('이벤트 검색 화면이 아직 없으면 근거 보기를 누를 수 없다', async () => {
    const p = await open(detail(1))
    expect(p.getByRole('button', { name: '근거 보기' }).disabled).toBe(true)
  })

  it('새 알림이고 대상 값이 있으면 근거 안내가 없다', async () => {
    const p = await open(detail(1))
    expect(p.queryByText(/보관합니다/)).toBeNull()
    expect(p.queryByText(/대상 값이 없어/)).toBeNull()
  })

  it('오래됐고 대상 값도 비었으면 두 안내를 함께 보인다', async () => {
    const p = await open(detail(1, { occurred_at: '2026-12-01T00:00:00Z', group: { src_ip: ' ' } }))
    expect(p.getByText('원본 로그는 7일만 보관합니다. 근거가 비어 있거나 일부만 보일 수 있습니다')).toBeTruthy()
    expect(p.getByText('대상 값이 없어 로그 소스와 시간 구간으로만 검색합니다')).toBeTruthy()
  })

  it('불러오는 동안 빈 틀을 보인다', async () => {
    db.set(1, detail(1))
    failDetail = () => new Promise(() => {})
    render(<AlertMain />)
    fireEvent.click(await row('규칙 1'))
    expect(screen.getByTestId('detail-skeleton')).toBeTruthy()
    expect(panel().getAttribute('aria-busy')).toBe('true')
  })

  it('404면 "없는 알림입니다"를 알리고 목록으로 돌아간다', async () => {
    db.set(1, detail(1))
    failDetail = () => json({ code: 'NOT_FOUND', message: '' }, 404)
    render(<AlertMain />)
    const target = await row('규칙 1')
    fireEvent.click(target)
    expect((await screen.findByRole('alert')).textContent).toBe('없는 알림입니다')
    expect(panel()).toBeNull()
    expect(document.activeElement).toBe(target)
  })

  it.each([
    ['503', () => json({ code: 'STORE_UNAVAILABLE', message: '' }, 503)],
    ['연결 실패', () => Promise.reject(new TypeError('Failed to fetch'))],
  ])('%s이면 알리고, 다시 시도를 누르면 다시 불러온다', async (_, fail) => {
    db.set(1, detail(1))
    failDetail = fail
    render(<AlertMain />)
    fireEvent.click(await row('규칙 1'))
    expect(await screen.findByText('알림을 불러오지 못했습니다')).toBeTruthy()
    failDetail = null
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(await screen.findByRole('heading', { name: 'R-012 규칙 1' })).toBeTruthy()
    expect(screen.queryByText('알림을 불러오지 못했습니다')).toBeNull()
  })

  it('이어서 다른 알림을 누르면 늦게 온 앞 응답을 버린다', async () => {
    db.set(1, detail(1)).set(2, detail(2))
    let answerFirst
    failDetail = () => new Promise((resolve) => (answerFirst = resolve))
    render(<AlertMain />)
    fireEvent.click(await row('규칙 1'))
    failDetail = null
    fireEvent.click(await row('규칙 2'))
    await screen.findByRole('heading', { name: 'R-012 규칙 2' })
    answerFirst(await json(detail(1)))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(screen.queryByRole('heading', { name: 'R-012 규칙 1' })).toBeNull()
    expect(screen.getByRole('heading', { name: 'R-012 규칙 2' })).toBeTruthy()
  })

  it('연 알림의 행을 표시하고, 닫으면 상세를 없애고 그 행으로 초점을 돌려준다', async () => {
    await open(detail(1))
    const target = await row('규칙 1')
    expect(target.getAttribute('aria-current')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: '알림 상세 닫기' }))
    await waitFor(() => expect(panel()).toBeNull())
    expect(target.getAttribute('aria-current')).toBeNull()
    expect(document.activeElement).toBe(target)
  })
})
