import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import AlertMain from './AlertMain.jsx'

const SUMMARY = {
  open_by_priority: { P1: 8, P2: 15, P3: 7 },
  open_by_status: { NEW: 26, ACK: 4 },
  closed_by_priority: { P1: 21, P2: 32, P3: 43 },
  recent_by_priority: { P1: 3, P2: 6, P3: 1 },
  window_minutes: 60,
}

function alert(id, over = {}) {
  return {
    id,
    priority: 'P1',
    rule_name: `규칙 ${id}`,
    source_type: 'aws_waf',
    occurred_at: '2026-12-21T06:12:48Z',
    status: 'NEW',
    ml_probability: 0.88,
    ...over,
  }
}

let alertsResponse
let calls

function json(body, status = 200) {
  return Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))
}

beforeEach(() => {
  calls = []
  alertsResponse = { items: [], total: 0 }
  vi.stubGlobal('fetch', (url) => {
    calls.push(url)
    if (url === '/api/alerts/summary') return json(SUMMARY)
    if (url.startsWith('/api/alerts?')) return json(alertsResponse)
    return json({ code: 'NOT_FOUND', message: '' }, 404)
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('관제 메인 알림 목록 · 요약', () => {
  it('로딩 중에는 빈 행의 틀과 요약 숫자 "-"를 보인다', () => {
    vi.stubGlobal('fetch', () => new Promise(() => {}))
    render(<AlertMain />)
    expect(screen.getAllByTestId('skeleton-row').length).toBeGreaterThan(0)
    expect(within(screen.getByRole('group', { name: '위험 등급별 알림 수' })).getAllByText('-')).toHaveLength(3)
    expect(within(screen.getByRole('group', { name: '상태로 거르기' })).getAllByText('-')).toHaveLength(3)
  })

  it('한 행에 위험 등급 · 규칙 이름 · 대상 · 로그 소스 · 한국 시각 · 상태 · 정탐 확률을 보인다', async () => {
    alertsResponse = {
      items: [
        alert(1, { rule_id: 'R-012', rule_name: 'Log4j RCE', group: { source_ip: '203.0.113.41' } }),
        alert(2, { priority: 'P2', source_type: 'cloudtrail', status: 'ACK', ml_probability: null, group: { cloud_account: '123456789012' } }),
      ],
      total: 2,
    }
    render(<AlertMain />)
    const rows = await screen.findAllByTestId('alert-row')
    expect(rows).toHaveLength(2)
    const first = within(rows[0])
    expect(first.getByText('P1')).toBeTruthy()
    expect(first.getByText('R-012 Log4j RCE')).toBeTruthy()
    expect(first.getByText('203.0.113.41')).toBeTruthy()
    expect(first.getByText('aws_waf')).toBeTruthy()
    expect(first.getByText('12-21 15:12:48')).toBeTruthy()
    expect(first.getByText('새 알림')).toBeTruthy()
    expect(first.getByText('88%')).toBeTruthy()
    const second = within(rows[1])
    expect(second.getByText('확인')).toBeTruthy()
    expect(second.getByText('-')).toBeTruthy()
  })

  it('등급 칸에 미종결 수를, 종결 목록이면 종결 수를 보이고 상태 칸은 감춘다', async () => {
    render(<AlertMain />)
    expect(await screen.findByRole('button', { name: 'P1 미종결 8건' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'P2 미종결 15건' })).toBeTruthy()
    const chips = within(screen.getByRole('group', { name: '상태로 거르기' }))
    ;['30', '26', '4'].forEach((n) => expect(chips.getByText(n)).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: '종결' }))
    expect(screen.getByRole('heading', { name: '종결 알림' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'P1 종결 21건' })).toBeTruthy()
    expect(screen.queryByRole('group', { name: '상태로 거르기' })).toBeNull()
  })

  it('100건을 넘으면 상태 칸 옆에 몇 건 중 몇 건인지 보인다', async () => {
    alertsResponse = { items: Array.from({ length: 100 }, (_, i) => alert(i + 1)), total: 130 }
    render(<AlertMain />)
    expect(await screen.findByText('130건 중 100건 표시')).toBeTruthy()
  })

  it('100건 이하면 건수 안내가 없다', async () => {
    alertsResponse = { items: [alert(1)], total: 1 }
    render(<AlertMain />)
    await screen.findAllByTestId('alert-row')
    expect(screen.queryByText(/건 표시$/)).toBeNull()
  })

  it('빈 결과면 "조건에 맞는 알림이 없습니다"', async () => {
    render(<AlertMain />)
    expect(await screen.findByText('조건에 맞는 알림이 없습니다')).toBeTruthy()
  })

  it('처음에는 미종결(NEW · ACK)과 모든 등급 · 모든 로그 소스를 묻는다', async () => {
    render(<AlertMain />)
    await screen.findByText('조건에 맞는 알림이 없습니다')
    expect(calls).toContain('/api/alerts?status=NEW&status=ACK&priority=P1&priority=P2&priority=P3&source_type=cloudtrail&source_type=aws_waf&source_type=web')
  })

  it('거르기를 바꾸면 허용 값만 보내 다시 묻는다', async () => {
    render(<AlertMain />)
    await screen.findByText('조건에 맞는 알림이 없습니다')
    fireEvent.click(within(screen.getByRole('group', { name: '상태' })).getByText('종결'))
    fireEvent.click(within(screen.getByRole('group', { name: '위험 등급별 알림 수' })).getByText('P2'))
    await waitFor(() => expect(calls).toContain('/api/alerts?status=CLOSED&priority=P2&source_type=cloudtrail&source_type=aws_waf&source_type=web'))
    fireEvent.change(screen.getByLabelText('로그 소스로 거르기'), { target: { value: 'web' } })
    await waitFor(() => expect(calls).toContain('/api/alerts?status=CLOSED&priority=P2&source_type=web'))
    const listCalls = calls.filter((u) => u.startsWith('/api/alerts?'))
    const allowed = /^\/api\/alerts\?((status=(NEW|ACK|CLOSED)|priority=P[123]|source_type=(cloudtrail|aws_waf|web))&?)+$/
    listCalls.forEach((u) => expect(u).toMatch(allowed))
  })

  it.each(['cloudtrail', 'aws_waf', 'web'])('로그 소스 %s를 고르면 그 소스만 묻고, 전체를 고르면 모두 묻는다', async (source) => {
    render(<AlertMain />)
    await screen.findByText('조건에 맞는 알림이 없습니다')
    const select = screen.getByLabelText('로그 소스로 거르기')
    const base = '/api/alerts?status=NEW&status=ACK&priority=P1&priority=P2&priority=P3'
    fireEvent.change(select, { target: { value: source } })
    await waitFor(() => expect(calls.at(-1)).toBe(`${base}&source_type=${source}`))
    expect(select.value).toBe(source)
    fireEvent.change(select, { target: { value: 'ALL' } })
    await waitFor(() => expect(calls.at(-1)).toBe(`${base}&source_type=cloudtrail&source_type=aws_waf&source_type=web`))
  })

  it('등급이 바뀌는 자리에 등급 머리 줄과 건수를 넣는다', async () => {
    alertsResponse = { items: [alert(1), alert(2), alert(3, { priority: 'P2' })], total: 3 }
    render(<AlertMain />)
    await screen.findAllByTestId('alert-row')
    expect(screen.getByText('2건')).toBeTruthy()
    expect(screen.getByText('1건')).toBeTruthy()
  })

  it('등급 안에서는 내가 확인한 알림을 위에 두고, 나머지 순서는 서버가 준 대로다', async () => {
    alertsResponse = {
      items: [
        alert(1),
        alert(2, { status: 'ACK' }),
        alert(3),
        alert(4, { status: 'ACK' }),
        alert(5, { priority: 'P2' }),
        alert(6, { priority: 'P2', status: 'ACK' }),
      ],
      total: 6,
    }
    render(<AlertMain />)
    const rows = await screen.findAllByTestId('alert-row')
    expect(rows.map((r) => r.textContent.match(/규칙 (\d)/)[1])).toEqual(['2', '4', '1', '3', '6', '5'])
  })

  it('등급 머리 줄을 누르면 그 등급의 행을 접고 다시 편다', async () => {
    alertsResponse = { items: [alert(1), alert(2, { priority: 'P2' })], total: 2 }
    render(<AlertMain />)
    const head = await screen.findByRole('button', { name: 'P1 1건' })
    fireEvent.click(head)
    expect(head.getAttribute('aria-expanded')).toBe('false')
    expect(screen.getAllByTestId('alert-row')).toHaveLength(1)
    fireEvent.click(head)
    expect(screen.getAllByTestId('alert-row')).toHaveLength(2)
  })

  it('등급 칸을 누르면 그 등급만 묻고, 다시 누르면 모든 등급을 묻는다', async () => {
    render(<AlertMain />)
    const card = await screen.findByRole('button', { name: 'P1 미종결 8건' })
    const source = 'source_type=cloudtrail&source_type=aws_waf&source_type=web'
    fireEvent.click(card)
    await waitFor(() => expect(calls.at(-1)).toBe(`/api/alerts?status=NEW&status=ACK&priority=P1&${source}`))
    expect(card.getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(card)
    await waitFor(() => expect(calls.at(-1)).toBe(`/api/alerts?status=NEW&status=ACK&priority=P1&priority=P2&priority=P3&${source}`))
  })

  it.each([['새 알림', 'NEW'], ['확인', 'ACK']])('상태 칸 %s를 누르면 %s만 묻는다', async (label, status) => {
    render(<AlertMain />)
    await screen.findByText('조건에 맞는 알림이 없습니다')
    fireEvent.click(within(screen.getByRole('group', { name: '상태로 거르기' })).getByText(label))
    await waitFor(() => expect(calls.at(-1)).toMatch(new RegExp(`^/api/alerts\\?status=${status}&priority=P1`)))
  })
})
