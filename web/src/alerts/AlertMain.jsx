// 관제 메인(SCR-002)의 알림 요약과 목록(G07c-T-005).
// 오류 상태(400 · 401 · 503)는 G07d-T-002, 스트림은 G07e-T-002가 더한다.
import { useEffect, useRef, useState } from 'react'
import { fetchAlerts, fetchSummary, PRIORITY_FILTERS, STATUS_FILTERS } from './alertApi.js'
import { formatKst, formatProbability, STATUS_LABEL } from './format.js'
import './AlertMain.css'

const PRIORITIES = ['P1', 'P2', 'P3']
const SKELETON_ROWS = 8

export default function AlertMain() {
  const [statusKey, setStatusKey] = useState('OPEN')
  const [priorityKey, setPriorityKey] = useState('ALL')
  const [page, setPage] = useState(null) // { items, total }
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const seq = useRef(0)

  const statusFilter = STATUS_FILTERS.find((f) => f.key === statusKey)
  const priorityFilter = PRIORITY_FILTERS.find((f) => f.key === priorityKey)

  useEffect(() => {
    fetchSummary().then(setSummary, () => {})
  }, [])

  useEffect(() => {
    // 거르기를 빨리 바꾸면 늦게 온 앞 응답을 버린다
    const mine = ++seq.current
    setLoading(true)
    setPage(null)
    fetchAlerts(statusFilter.values, priorityFilter.values)
      .then((p) => mine === seq.current && setPage(p))
      .catch(() => {})
      .finally(() => mine === seq.current && setLoading(false))
  }, [statusFilter, priorityFilter])

  return (
    <main className="alert-main">
      <h1 className="alert-main__title">관제 메인</h1>
      <Summary summary={summary} />
      <section className="alert-list" aria-label="알림 목록">
        <header className="alert-list__head">
          <h2>
            {statusFilter.label} 알림 <span className="alert-list__total">{loading || !page ? '-' : page.total}</span>
          </h2>
          <FilterGroup name="상태" filters={STATUS_FILTERS} value={statusKey} onChange={setStatusKey} />
          <FilterGroup name="위험 등급" filters={PRIORITY_FILTERS} value={priorityKey} onChange={setPriorityKey} />
        </header>
        <AlertTable page={page} loading={loading} />
      </section>
    </main>
  )
}

function Summary({ summary }) {
  const n = (map, key) => (summary ? (map?.[key] ?? 0) : '-')
  const windowMinutes = summary?.window_minutes ?? 60
  return (
    <section className="alert-summary" aria-label="알림 요약">
      <div className="alert-summary__card" data-testid="summary-open-priority">
        <h3>미종결 · 위험 등급별</h3>
        {PRIORITIES.map((p) => (
          <Count key={p} label={<Badge priority={p} />} value={n(summary?.open_by_priority, p)} />
        ))}
      </div>
      <div className="alert-summary__card" data-testid="summary-open-status">
        <h3>미종결 · 상태별</h3>
        <Count label={STATUS_LABEL.NEW} value={n(summary?.open_by_status, 'NEW')} />
        <Count label={STATUS_LABEL.ACK} value={n(summary?.open_by_status, 'ACK')} />
      </div>
      <div className="alert-summary__card" data-testid="summary-recent">
        <h3>최근 {windowMinutes}분 발생 · 위험 등급별</h3>
        {PRIORITIES.map((p) => (
          <Count key={p} label={<Badge priority={p} />} value={n(summary?.recent_by_priority, p)} />
        ))}
      </div>
    </section>
  )
}

function Count({ label, value }) {
  return (
    <span className="alert-summary__count">
      {label} <strong>{value}</strong>
    </span>
  )
}

function Badge({ priority }) {
  return <span className={`badge badge--${priority.toLowerCase()}`}>{priority}</span>
}

function FilterGroup({ name, filters, value, onChange }) {
  return (
    <div className="filter" role="group" aria-label={name}>
      <span className="filter__name">{name}</span>
      {filters.map((f) => (
        <button
          key={f.key}
          type="button"
          className="filter__chip"
          aria-pressed={f.key === value}
          onClick={() => onChange(f.key)}
        >
          {f.label}
        </button>
      ))}
    </div>
  )
}

function AlertTable({ page, loading }) {
  if (loading) {
    return (
      <div className="alert-table" aria-busy="true">
        <TableHead />
        {Array.from({ length: SKELETON_ROWS }, (_, i) => (
          <div key={i} className="alert-row alert-row--skeleton" data-testid="skeleton-row" />
        ))}
      </div>
    )
  }
  if (!page) return null
  if (page.items.length === 0) {
    return <p className="alert-list__empty">조건에 맞는 알림이 없습니다</p>
  }

  // 위험 등급 순으로 오므로 등급이 바뀌는 자리에 등급 머리 줄을 넣는다
  const counts = page.items.reduce((m, a) => ({ ...m, [a.priority]: (m[a.priority] ?? 0) + 1 }), {})
  const rows = []
  page.items.forEach((a, i) => {
    if (i === 0 || page.items[i - 1].priority !== a.priority) {
      rows.push(
        <div key={`g-${a.priority}`} className="alert-group">
          <Badge priority={a.priority} /> {counts[a.priority]}건
        </div>,
      )
    }
    rows.push(<AlertRow key={a.id} alert={a} />)
  })

  return (
    <div className="alert-table">
      {page.total > page.items.length && (
        <p className="alert-list__notice">
          {page.total}건 가운데 {page.items.length}건을 보입니다. 거르기를 좁히세요
        </p>
      )}
      <TableHead />
      <div className="alert-table__body">{rows}</div>
    </div>
  )
}

function TableHead() {
  return (
    <div className="alert-row alert-row--head">
      <span>위험 등급</span>
      <span>규칙</span>
      <span>로그 소스</span>
      <span>발생 (KST)</span>
      <span>상태</span>
      <span>정탐 확률</span>
    </div>
  )
}

function AlertRow({ alert }) {
  return (
    <div className={`alert-row alert-row--${alert.priority.toLowerCase()}`} data-testid="alert-row">
      <span>
        <Badge priority={alert.priority} />
      </span>
      <span className="alert-row__rule">{alert.rule_name}</span>
      <span>{alert.source_type}</span>
      <span className="alert-row__time">{formatKst(alert.occurred_at)}</span>
      <span className={`status status--${alert.status.toLowerCase()}`}>{STATUS_LABEL[alert.status] ?? alert.status}</span>
      <span className="alert-row__prob">{formatProbability(alert.ml_probability)}</span>
    </div>
  )
}
