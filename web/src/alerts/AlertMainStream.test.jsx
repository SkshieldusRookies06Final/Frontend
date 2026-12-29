// G07e-T-002 — 관제 메인이 스트림을 쓰는 모습.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import AlertMain from './AlertMain.jsx'

const SUMMARY = { open_by_priority: { P1: 0, P2: 0, P3: 0 }, open_by_status: { NEW: 0, ACK: 0 }, recent_by_priority: { P1: 0, P2: 0, P3: 0 }, window_minutes: 60 }
const alert = (id, priority, minute, rule = `규칙 ${id}`) => ({
  id, priority, rule_name: rule, source_type: 'aws_waf', status: 'NEW', ml_probability: null,
  occurred_at: `2026-12-22T01:${String(minute).padStart(2, '0')}:00Z`,
})

const enc = new TextEncoder()
let stream // 지금 열린 스트림
let calls

function json(body) {
  return Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }))
}

beforeEach(() => {
  calls = { list: 0, summary: 0 }
  vi.stubGlobal('fetch', (url) => {
    if (url === '/api/alerts/stream') {
      let ctrl
      const body = new ReadableStream({ start(c) { ctrl = c } })
      stream = { push: (t) => ctrl.enqueue(enc.encode(t)), end: () => ctrl.close() }
      return Promise.resolve(new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }))
    }
    if (url === '/api/alerts/summary') { calls.summary++; return json(SUMMARY) }
    if (url.startsWith('/api/alerts?')) { calls.list++; return json({ items: [alert(1, 'P1', 5, '앞'), alert(2, 'P2', 9, '뒤')], total: 2 }) }
    return json({})
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const send = (a) => stream.push(`event:alert.created\nid:${a.id}\ndata:${JSON.stringify(a)}\n\n`)
const rules = () => screen.getAllByTestId('alert-row').map((r) => r.children[1].textContent)

describe('관제 메인의 스트림', () => {
  it('스트림이 열리면 목록과 요약을 다시 조회한다', async () => {
    render(<AlertMain />)
    await waitFor(() => expect(calls.list).toBeGreaterThanOrEqual(2))
    expect(calls.summary).toBeGreaterThanOrEqual(2)
  })

  it('새 알림을 순서에 맞는 자리에 넣고 강조하며, 요약을 다시 조회한다', async () => {
    render(<AlertMain />)
    await waitFor(() => expect(calls.list).toBeGreaterThanOrEqual(2))
    await screen.findByText('뒤')
    const before = calls.summary

    send(alert(3, 'P1', 1, '새 알림'))

    await waitFor(() => expect(rules()).toEqual(['앞', '새 알림', '뒤']))
    const row = screen.getAllByTestId('alert-row')[1]
    expect(row.className).toContain('alert-row--fresh')
    await waitFor(() => expect(calls.summary).toBeGreaterThan(before))
    expect(screen.getByText('3', { selector: '.alert-list__total' })).toBeTruthy()
  })

  it('지금 거르기에 맞지 않는 알림은 넣지 않는다', async () => {
    render(<AlertMain />)
    await waitFor(() => expect(calls.list).toBeGreaterThanOrEqual(2))
    await screen.findByText('뒤')
    fireEvent.click(within(screen.getByRole('group', { name: '위험 등급' })).getByText('P1'))
    await waitFor(() => expect(calls.list).toBeGreaterThanOrEqual(3))
    await screen.findByText('뒤')

    send(alert(4, 'P3', 1, '거른 밖'))
    send(alert(5, 'P1', 0, '거른 안'))

    await screen.findByText('거른 안')
    expect(screen.queryByText('거른 밖')).toBeNull()
  })

  it('고른 로그 소스와 다른 알림은 스트림으로 와도 넣지 않는다', async () => {
    render(<AlertMain />)
    await waitFor(() => expect(calls.list).toBeGreaterThanOrEqual(2))
    await screen.findByText('뒤')
    const before = calls.list
    fireEvent.change(screen.getByLabelText('로그 소스로 거르기'), { target: { value: 'web' } })
    await waitFor(() => expect(calls.list).toBe(before + 1))
    await screen.findByText('뒤')

    send(alert(4, 'P1', 1, '다른 소스'))
    send({ ...alert(5, 'P1', 0, '고른 소스'), source_type: 'web' })

    await screen.findByText('고른 소스')
    expect(screen.queryByText('다른 소스')).toBeNull()
  })

  it('같은 번호가 이미 있으면 넣지 않는다', async () => {
    render(<AlertMain />)
    await waitFor(() => expect(calls.list).toBeGreaterThanOrEqual(2))
    await screen.findByText('뒤')
    send(alert(1, 'P1', 5, '앞'))
    send(alert(6, 'P3', 0, '확인용'))
    await screen.findByText('확인용')
    expect(screen.getAllByText('앞')).toHaveLength(1)
  })

  it('끊기면 "실시간 연결이 끊겼습니다. 다시 연결하는 중입니다"를 보이고 목록은 그대로 둔다', async () => {
    render(<AlertMain />)
    await waitFor(() => expect(calls.list).toBeGreaterThanOrEqual(2))
    await screen.findByText('뒤')

    stream.end()

    expect(await screen.findByText('실시간 연결이 끊겼습니다. 다시 연결하는 중입니다')).toBeTruthy()
    expect(rules()).toEqual(['앞', '뒤'])
  })
})

describe('다시 조회와 스트림이 겹칠 때', () => {
  it('목록 응답보다 먼저 온 새 알림이 늦게 온 응답에 덮여 사라지지 않는다', async () => {
    // 목록 응답을 붙잡아 두었다가, 그 사이 스트림으로 새 알림을 보낸 뒤에 응답을 풀어 준다.
    // 응답마다 규칙 이름을 달리해(목록1, 목록2 …) 응답이 실제로 반영된 것을 확인하고 검사한다.
    const held = []
    let n = 0
    vi.stubGlobal('fetch', (url) => {
      if (url === '/api/alerts/stream') {
        let ctrl
        const body = new ReadableStream({ start(c) { ctrl = c } })
        stream = { push: (t) => ctrl.enqueue(enc.encode(t)), end: () => ctrl.close() }
        return Promise.resolve(new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }))
      }
      if (url === '/api/alerts/summary') return json(SUMMARY)
      if (url.startsWith('/api/alerts?')) {
        const name = `목록${++n}`
        return new Promise((resolve) => held.push(() => resolve(new Response(
          JSON.stringify({ items: [alert(1, 'P1', 5, name)], total: 1 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }))))
      }
      return json({})
    })
    render(<AlertMain />)
    // 처음 조회와 스트림이 열려 생긴 다시 조회가 모두 나갈 때까지 기다린 뒤, 마지막 것만 남기고 푼다
    await waitFor(() => expect(held.length).toBe(2))
    held.shift()()

    send(alert(9, 'P1', 9, '겹친 새 알림'))
    await new Promise((r) => setTimeout(r, 50))
    held.shift()()

    await screen.findByText('목록2') // 늦게 온 응답이 반영됐다
    expect(rules()).toEqual(['겹친 새 알림', '목록2'])
  })
})
