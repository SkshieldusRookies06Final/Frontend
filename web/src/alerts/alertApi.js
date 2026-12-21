// 알림 목록 · 요약 요청. 모든 API는 게이트웨이의 /api 아래로 나간다(G-07 "경로와 인증").
// 토큰을 붙이는 공통 요청 도구는 G02d-T-002가 만든다. 그것이 들어오면 request를 그것으로 바꾼다.

// 거르기는 허용 값만 보낸다(G-07c). 화면의 칸 하나가 보내는 값 묶음이다.
export const STATUS_FILTERS = [
  { key: 'OPEN', label: '미종결', values: ['NEW', 'ACK'] },
  { key: 'NEW', label: '새 알림', values: ['NEW'] },
  { key: 'ACK', label: '확인', values: ['ACK'] },
  { key: 'CLOSED', label: '종결', values: ['CLOSED'] },
]

export const PRIORITY_FILTERS = [
  { key: 'ALL', label: '전체', values: ['P1', 'P2', 'P3'] },
  { key: 'P1', label: 'P1', values: ['P1'] },
  { key: 'P2', label: 'P2', values: ['P2'] },
  { key: 'P3', label: 'P3', values: ['P3'] },
]

// 실패하면 status · code · message가 있는 오류를 던진다. 연결하지 못하면 status가 0이다(G02d-T-002의 api와 같은 모양).
async function request(path) {
  let res
  try {
    res = await fetch(`/api${path}`, { headers: { Accept: 'application/json' } })
  } catch {
    throw apiError(0, 'NETWORK', '연결하지 못했습니다')
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw apiError(res.status, body.code, body.message)
  }
  return res.json()
}

function apiError(status, code, message) {
  const err = new Error(message ?? `HTTP ${status}`)
  err.status = status
  err.code = code
  return err
}

// GET /alerts?status=NEW&status=ACK&priority=P1… → { items, total }
export function fetchAlerts(statuses, priorities) {
  const q = new URLSearchParams()
  statuses.forEach((s) => q.append('status', s))
  priorities.forEach((p) => q.append('priority', p))
  return request(`/alerts?${q}`)
}

// GET /alerts/summary → { open_by_priority, open_by_status, recent_by_priority, window_minutes }
export function fetchSummary() {
  return request('/alerts/summary')
}
