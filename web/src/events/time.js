// 화면은 한국 시각, API는 UTC다(G-08). 입력란(datetime-local)의 값은 시간대가 없어 늘 한국 시각으로 읽는다.
// 브라우저의 시간대는 쓰지 않는다.

const KST_OFFSET_MS = 9 * 60 * 60 * 1000 // 한국은 서머타임이 없어 늘 9시간이다

/** Date → 입력란의 값 "2026-12-15T14:20:01"(한국 시각). 초 아래는 버린다. */
export const toKstInput = (date) => new Date(date.getTime() + KST_OFFSET_MS).toISOString().slice(0, 19)

/** 입력란의 값(한국 시각) → UTC ISO 8601. 비었거나 읽을 수 없으면 빈 문자열이다. */
export function kstInputToUtc(value) {
  const date = new Date(`${value}+09:00`)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString()
}

/** UTC ISO 8601 → "2026-12-15 14:20:01"(한국 시각). */
export function formatKst(iso) {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '-' : toKstInput(date).replace('T', ' ')
}

/** 기간을 한 줄로 보인다. 같은 날이면 끝의 날짜를 뺀다. */
export function formatRange(from, to) {
  const [start, end] = [formatKst(from), formatKst(to)]
  return `${start} ~ ${start.slice(0, 10) === end.slice(0, 10) ? end.slice(11) : end}`
}
