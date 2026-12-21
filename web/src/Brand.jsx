import { ShieldIcon } from './icons.jsx'

export default function Brand({ sub }) {
  return (
    <span className="brand">
      <ShieldIcon />
      <span><strong>Cloud SOC</strong><small>{sub}</small></span>
    </span>
  )
}
