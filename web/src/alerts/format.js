// 알림 목록에서 쓰는 표시 규칙. 서버는 UTC ISO 8601을 주고, 한국 시각으로 바꾸는 것은 화면뿐이다(G-07 "시각").

export const STATUS_LABEL = { NEW: '새 알림', ACK: '확인', CLOSED: '종결' }

const kst = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

// 2026-12-21T06:12:48Z → "12-21 15:12:48"
export function formatKst(iso) {
  if (!iso) return '-'
  const p = Object.fromEntries(kst.formatToParts(new Date(iso)).map((x) => [x.type, x.value]))
  return `${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`
}

// 정탐 확률은 백분율 정수, 비어 있으면 "-"(G-36 화면 상태)
export function formatProbability(p) {
  if (p === null || p === undefined) return '-'
  return `${Math.round(p * 100)}%`
}
