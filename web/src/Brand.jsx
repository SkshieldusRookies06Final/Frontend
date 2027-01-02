import { ShieldIcon } from './icons.jsx'

export default function Brand() {
  return (
    <span className="brand">
      <ShieldIcon />
      <span className="brand__text"><strong>Log人</strong><small>보안 관제</small></span>
    </span>
  )
}
