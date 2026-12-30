// 알림 목록에서 쓰는 표시 규칙. 서버는 UTC ISO 8601을 주고, 한국 시각으로 바꾸는 것은 화면뿐이다(G-07 "시각").

export const STATUS_LABEL = { NEW: '새 알림', ACK: '확인', CLOSED: '종결' }
export const VERDICT_LABEL = { TRUE_POSITIVE: '정탐', FALSE_POSITIVE: '오탐', BENIGN: '정상 행위' }

// 원본 이벤트의 보관 기간 load_retention_days(G-05)
export const LOAD_RETENTION_DAYS = 7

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

// 정탐 확률 칸의 색 단계. 경계(80% · 50%)는 화면 시안의 값이다
export function probabilityTier(p) {
  if (p === null || p === undefined) return 'none'
  if (p >= 0.8) return 'hi'
  return p >= 0.5 ? 'mid' : 'lo'
}

// 발생한 뒤 지난 시간: "방금" · "7분 전" · "5시간 전"
export function formatAgo(iso, now) {
  if (!iso) return '-'
  const m = Math.floor((now - new Date(iso)) / 60000)
  if (m < 1) return '방금'
  return m < 60 ? `${m}분 전` : `${Math.floor(m / 60)}시간 전`
}

// "R-002 루트 계정 사용". 규칙 행이 없으면 서버가 rule_name에 rule_id를 싣는다(ADR-152)
export function formatRule({ rule_id: id, rule_name: name }) {
  return !id || name === id ? name : `${id} ${name}`
}

// 대상은 대표 규칙의 그룹 키 값이다(RQ-13)
export function formatTarget(group) {
  return Object.values(group ?? {}).join(' · ') || '-'
}

// 원본 이벤트가 지워졌을 만큼 오래됐나. 보관 기간은 한국 날짜로 센다(G-05 "색인 이름과 보관 기간")
export function isPastRetention(iso, now) {
  const kstDay = (t) => Math.floor((new Date(t).getTime() + 9 * 3600000) / 86400000)
  return kstDay(now) - kstDay(iso) > LOAD_RETENTION_DAYS
}

// 그룹 키 값이 비었나: null · 빈 문자열 · 공백뿐인 글. 서버는 그 키를 근거 조건에서 뺀다(G-19)
export function hasBlankGroupValue(group) {
  return Object.values(group ?? {}).some((v) => v === null || (typeof v === 'string' && v.trim() === ''))
}
