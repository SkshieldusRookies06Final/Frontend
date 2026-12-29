// 스트림으로 온 새 알림을 지금 목록에 넣는 규칙(G-07 "새 알림을 넣는 법").

const RANK = { P1: 0, P2: 1, P3: 2 }

/** 목록 순서: 위험 등급(P1 먼저) → 발생 시각 늦은 것 → 번호 큰 것. 서버의 ORDER BY와 같다. */
export function compareAlerts(a, b) {
  return (RANK[a.priority] - RANK[b.priority])
    || (Date.parse(b.occurred_at) - Date.parse(a.occurred_at))
    || (b.id - a.id)
}

/**
 * 넣은 목록과 넣었는지를 돌려준다. 넣지 않는 때:
 * - 지금 거르기(상태 · 위험 등급 · 로그 소스)에 맞지 않는다
 * - 같은 id가 이미 있다
 * 넣은 뒤 limit(100)을 넘으면 맨 뒤를 뺀다. total은 1 는다.
 */
export function insertAlert(page, alert, { statuses, priorities, sources }, limit = 100) {
  if (!page) return { page, inserted: false }
  if (!statuses.includes(alert.status) || !priorities.includes(alert.priority) || !sources.includes(alert.source_type)) {
    return { page, inserted: false }
  }
  if (page.items.some((a) => a.id === alert.id)) return { page, inserted: false }
  const items = [...page.items, alert].sort(compareAlerts)
  const kept = items.length > limit ? items.slice(0, limit) : items
  return { page: { items: kept, total: page.total + 1 }, inserted: kept.includes(alert) }
}
