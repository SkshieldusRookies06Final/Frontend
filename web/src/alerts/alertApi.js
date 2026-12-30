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

export const SOURCE_FILTERS = [
  { key: 'ALL', label: '로그 소스 전체', values: ['cloudtrail', 'aws_waf', 'web'] },
  { key: 'cloudtrail', label: 'CloudTrail', values: ['cloudtrail'] },
  { key: 'aws_waf', label: 'AWS WAF', values: ['aws_waf'] },
  { key: 'web', label: 'Web', values: ['web'] },
]

async function request(path) {
  const res = await fetch(`/api${path}`, { headers: { Accept: 'application/json' } })
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    const err = new Error(body?.message ?? `HTTP ${res.status}`)
    err.status = res.status
    err.code = body?.code
    throw err
  }
  return res.json()
}

// GET /alerts?status=NEW&status=ACK&priority=P1&source_type=web… → { items, total }
export function fetchAlerts(statuses, priorities, sources) {
  const q = new URLSearchParams()
  statuses.forEach((s) => q.append('status', s))
  priorities.forEach((p) => q.append('priority', p))
  sources.forEach((s) => q.append('source_type', s))
  return request(`/alerts?${q}`)
}

// GET /alerts/{id} → 알림 하나 + evidence · history. 상태를 바꾸지 않는다(G-19)
export function fetchAlert(id) {
  return request(`/alerts/${encodeURIComponent(id)}`)
}

// GET /alerts/summary → { open_by_priority, open_by_status, recent_by_priority, window_minutes }
export function fetchSummary() {
  return request('/alerts/summary')
}
