// G07d-T-002 — 목록 · 요약이 실패했을 때의 화면(스토리 명세 G-07 "화면 상태").
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import AlertMain from './AlertMain.jsx'

const SUMMARY = {
  open_by_priority: { P1: 1, P2: 0, P3: 0 },
  open_by_status: { NEW: 1, ACK: 0 },
  recent_by_priority: { P1: 1, P2: 0, P3: 0 },
  window_minutes: 60,
}

const PAGE = {
  items: [
    {
      id: 1,
      priority: 'P1',
      rule_name: 'Log4j RCE',
      source_type: 'aws_waf',
      occurred_at: '2026-12-21T06:12:48Z',
      status: 'NEW',
      ml_probability: 0.9,
    },
  ],
  total: 1,
}

const UNAVAILABLE = 'unavailable'
const NETWORK = 'network'

function json(body, status = 200) {
  return Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))
}

function reply(kind, okBody) {
  if (kind === NETWORK) return Promise.reject(new TypeError('Failed to fetch'))
  if (kind === UNAVAILABLE) return json({ code: 'STORE_UNAVAILABLE', message: '저장소에 닿지 못했습니다' }, 503)
  if (kind && kind.status) return json(kind.body, kind.status)
  return json(okBody)
}

// 응답을 차례로 꺼내 쓴다. 비면 성공이다.
let listReplies
let summaryReplies

beforeEach(() => {
  listReplies = []
  summaryReplies = []
  vi.stubGlobal('fetch', (url) => {
    if (url === '/api/alerts/summary') return reply(summaryReplies.shift(), SUMMARY)
    if (url.startsWith('/api/alerts?')) return reply(listReplies.shift(), PAGE)
    return json({}, 404)
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('목록 · 요약의 오류 화면', () => {
  it('503이면 "알림을 불러오지 못했습니다"와 다시 시도 버튼을 보이고, 다시 시도하면 목록이 뜬다', async () => {
    listReplies = [UNAVAILABLE]
    render(<AlertMain />)
    const banner = await screen.findByRole('alert')
    expect(within(banner).getByText('알림을 불러오지 못했습니다')).toBeTruthy()

    fireEvent.click(within(banner).getByRole('button', { name: '다시 시도' }))

    expect(await screen.findAllByTestId('alert-row')).toHaveLength(1)
    await waitFor(() => expect(screen.queryByText('알림을 불러오지 못했습니다')).toBeNull())
  })

  it('연결하지 못해도 같은 안내를 보인다', async () => {
    listReplies = [NETWORK]
    render(<AlertMain />)
    expect(await screen.findByText('알림을 불러오지 못했습니다')).toBeTruthy()
  })

  it('이미 보이던 목록은 지우지 않는다', async () => {
    // 목록은 뜨고 요약만 실패해 다시 시도 버튼이 보이는 상태
    summaryReplies = [UNAVAILABLE]
    render(<AlertMain />)
    expect(await screen.findAllByTestId('alert-row')).toHaveLength(1)
    const retry = await screen.findByRole('button', { name: '다시 시도' })

    // 다시 시도했는데 이번에는 목록도 실패한다
    listReplies = [UNAVAILABLE]
    summaryReplies = [UNAVAILABLE]
    fireEvent.click(retry)

    await waitFor(() => expect(screen.getByRole('button', { name: '다시 시도' }).disabled).toBe(false))
    expect(screen.getByText('알림을 불러오지 못했습니다')).toBeTruthy()
    expect(screen.getAllByTestId('alert-row')).toHaveLength(1)
    expect(screen.getByText('Log4j RCE')).toBeTruthy()
  })

  it('요약만 실패해도 안내를 보이고, 요약 숫자는 "-"로 둔다', async () => {
    summaryReplies = [UNAVAILABLE]
    render(<AlertMain />)
    expect(await screen.findByText('알림을 불러오지 못했습니다')).toBeTruthy()
    expect(within(screen.getByTestId('summary-open-status')).getAllByText('-')).toHaveLength(2)
    expect(await screen.findAllByTestId('alert-row')).toHaveLength(1)
  })

  it('400이면 서버의 message를 목록 자리에 보인다', async () => {
    listReplies = [{ status: 400, body: { code: 'INVALID_PARAM', message: 'status 값이 허용 값이 아닙니다' } }]
    render(<AlertMain />)
    expect(await screen.findByText('status 값이 허용 값이 아닙니다')).toBeTruthy()
    expect(screen.queryByTestId('alert-row')).toBeNull()
    expect(screen.queryByText('알림을 불러오지 못했습니다')).toBeNull()
  })

  it('401은 이 화면에서 오류로 보이지 않는다(로그인 화면 이동은 공통 요청 도구가 한다)', async () => {
    listReplies = [{ status: 401, body: { code: 'UNAUTHORIZED', message: '인증이 필요합니다' } }]
    summaryReplies = [{ status: 401, body: { code: 'UNAUTHORIZED', message: '인증이 필요합니다' } }]
    render(<AlertMain />)
    await waitFor(() => expect(screen.queryByTestId('skeleton-row')).toBeNull())
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
