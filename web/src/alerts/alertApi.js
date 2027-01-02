// 알림 목록 · 요약 요청. 토큰 붙이기와 401 처리는 공통 요청 도구(api.js)가 한다.
import { api } from '../api.js'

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

// GET /alerts?status=NEW&status=ACK&priority=P1&source_type=web… → { items, total }
export function fetchAlerts(statuses, priorities, sources) {
  const q = new URLSearchParams()
  statuses.forEach((s) => q.append('status', s))
  priorities.forEach((p) => q.append('priority', p))
  sources.forEach((s) => q.append('source_type', s))
  return api('GET', `/alerts?${q}`)
}

// GET /alerts/summary → { open_by_priority, open_by_status, recent_by_priority, window_minutes }
export function fetchSummary() {
  return api('GET', '/alerts/summary')
}
