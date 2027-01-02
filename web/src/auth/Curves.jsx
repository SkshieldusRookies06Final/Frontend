// 로그인 화면 배경의 곡선. 값은 "화면 흐름도 v4"의 SCR-001-01에서 가져왔다.
// [왼쪽 끝 y, 카드 쪽 당김점 y, 카드에 닿는 y, 진한 선인가]
const LINES = [
  [22, 314, 338, false], [102, 326, 344, true], [160, 334, 349, false], [240, 346, 355, false],
  [298, 355, 360, false], [355, 363, 364, true], [435, 376, 371, false], [493, 384, 375, false],
  [573, 396, 382, false], [630, 405, 386, true], [688, 413, 391, false],
]

export default function Curves() {
  return (
    <svg className="auth__curves" viewBox="0 0 982 730" preserveAspectRatio="none" aria-hidden="true">
      {LINES.map(([start, pull, end, strong]) => (
        <path key={start} className={strong ? 'strong' : undefined} vectorEffect="non-scaling-stroke"
          d={`M0 ${start}C327 ${start} 682 ${pull} 982 ${end}`} />
      ))}
    </svg>
  )
}
