// 화면에서 쓰는 선 아이콘. 크기와 색은 쓰는 곳의 CSS가 정한다. 읽어 주는 글은 옆의 말이나 aria-label이 맡는다.

const icon = (paths) => function Icon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths}</svg>
  )
}

export const ShieldIcon = icon(<path d="M12 2.5 20 5.5v6c0 5-3.4 8.4-8 10-4.6-1.6-8-5-8-10v-6z" />)
export const RetryIcon = icon(<path d="M21 4v6h-6M3 20v-6h6M20 10a8.5 8.5 0 0 0-14.5-3.5L3 9M4 14a8.5 8.5 0 0 0 14.5 3.5L21 15" />)
export const AlertIcon = icon(<><circle cx="12" cy="12" r="10" /><path d="M12 7v6M12 16.5v.1" /></>)
export const CheckIcon = icon(<><circle cx="12" cy="12" r="10" /><path d="m8 12.5 3 3 5-6" /></>)
