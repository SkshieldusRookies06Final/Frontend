import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import AlertMain from './AlertMain.jsx'

const SUMMARY = {
  open_by_priority: { P1: 8, P2: 15, P3: 7 },
  open_by_status: { NEW: 26, ACK: 4 },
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
    const card = screen.getByTestId('summary-open-status')
    expect(within(card).getAllByText('-')).toHaveLength(2)
  })

  it('한 행에 위험 등급 · 규칙 이름 · 로그 소스 · 한국 시각 · 상태 · 정탐 확률을 보인다', async () => {
    alertsResponse = {
      items: [
        alert(1, { rule_name: 'R-012 Log4j RCE' }),
        alert(2, { priority: 'P2', source_type: 'cloudtrail', status: 'ACK', ml_probability: null }),
      ],
      total: 2,
    }
    render(<AlertMain />)
    const rows = await screen.findAllByTestId('alert-row')
    expect(rows).toHaveLength(2)
    const first = within(rows[0])
    expect(first.getByText('P1')).toBeTruthy()
    expect(first.getByText('R-012 Log4j RCE')).toBeTruthy()
    expect(first.getByText('aws_waf')).toBeTruthy()
    expect(first.getByText('12-21 15:12:48')).toBeTruthy()
    expect(first.getByText('새 알림')).toBeTruthy()
    expect(first.getByText('88%')).toBeTruthy()
    const second = within(rows[1])
    expect(second.getByText('확인')).toBeTruthy()
    expect(second.getByText('-')).toBeTruthy()
  })

  it('요약에 등급별 · 상태별 미종결 수와 최근 60분 등급별 발생 수를 보인다', async () => {
    render(<AlertMain />)
    const open = screen.getByTestId('summary-open-priority')
    await waitFor(() => expect(within(open).getByText('15')).toBeTruthy())
    expect(within(open).getByText('8')).toBeTruthy()
    expect(within(screen.getByTestId('summary-open-status')).getByText('26')).toBeTruthy()
    const recent = screen.getByTestId('summary-recent')
    expect(within(recent).getByText('최근 60분 발생 · 위험 등급별')).toBeTruthy()
    expect(within(recent).getByText('6')).toBeTruthy()
  })

  it('100건을 넘으면 목록 위에 안내를 보인다', async () => {
    alertsResponse = { items: Array.from({ length: 100 }, (_, i) => alert(i + 1)), total: 130 }
    render(<AlertMain />)
    expect(await screen.findByText('130건 가운데 100건을 보입니다. 거르기를 좁히세요')).toBeTruthy()
  })

  it('100건 이하면 안내가 없다', async () => {
    alertsResponse = { items: [alert(1)], total: 1 }
    render(<AlertMain />)
    await screen.findAllByTestId('alert-row')
    expect(screen.queryByText(/거르기를 좁히세요/)).toBeNull()
  })

  it('빈 결과면 "조건에 맞는 알림이 없습니다"', async () => {
    render(<AlertMain />)
    expect(await screen.findByText('조건에 맞는 알림이 없습니다')).toBeTruthy()
  })

  it('처음에는 미종결(NEW · ACK)과 모든 등급을 묻는다', async () => {
    render(<AlertMain />)
    await screen.findByText('조건에 맞는 알림이 없습니다')
    expect(calls).toContain('/api/alerts?status=NEW&status=ACK&priority=P1&priority=P2&priority=P3&source_type=cloudtrail&source_type=aws_waf&source_type=web')
  })

  it('거르기를 바꾸면 허용 값만 보내 다시 묻는다', async () => {
    render(<AlertMain />)
    await screen.findByText('조건에 맞는 알림이 없습니다')
    fireEvent.click(within(screen.getByRole('group', { name: '상태' })).getByText('종결'))
    fireEvent.click(within(screen.getByRole('group', { name: '위험 등급' })).getByText('P2'))
    await waitFor(() => expect(calls).toContain('/api/alerts?status=CLOSED&priority=P2&source_type=cloudtrail&source_type=aws_waf&source_type=web'))
    fireEvent.change(screen.getByLabelText('로그 소스로 거르기'), { target: { value: 'web' } })
    await waitFor(() => expect(calls).toContain('/api/alerts?status=CLOSED&priority=P2&source_type=web'))
    const listCalls = calls.filter((u) => u.startsWith('/api/alerts?'))
    const allowed = /^\/api\/alerts\?((status=(NEW|ACK|CLOSED)|priority=P[123]|source_type=(cloudtrail|aws_waf|web))&?)+$/
    listCalls.forEach((u) => expect(u).toMatch(allowed))
  })

  it('등급이 바뀌는 자리에 등급 머리 줄과 건수를 넣는다', async () => {
    alertsResponse = { items: [alert(1), alert(2), alert(3, { priority: 'P2' })], total: 3 }
    render(<AlertMain />)
    await screen.findAllByTestId('alert-row')
    expect(screen.getByText('2건')).toBeTruthy()
    expect(screen.getByText('1건')).toBeTruthy()
  })
})
