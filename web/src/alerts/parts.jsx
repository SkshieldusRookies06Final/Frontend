// 알림 목록과 상세가 같이 쓰는 작은 조각.

export function Badge({ priority }) {
  return <span className={`badge badge--${priority.toLowerCase()}`}>{priority}</span>
}

export function Icon({ size, children }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}
