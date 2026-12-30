// 관제 메인(SCR-002)의 알림 요약과 목록(G07c-T-005). 등급 칸 · 상태 칸이 요약이면서 거르기다(G-07 결정 33).
// 오류 상태(400 · 401 · 503)는 G07d-T-002, 스트림은 G07e-T-002가 더한다. 알림 상세는 AlertDetail.jsx다(G19a-T-002).
import { useCallback, useEffect, useRef, useState } from 'react'
import AlertDetail from './AlertDetail.jsx'
import { fetchAlerts, fetchSummary, PRIORITY_FILTERS, SOURCE_FILTERS, STATUS_FILTERS } from './alertApi.js'
import { formatAgo, formatKst, formatProbability, formatRule, formatTarget, probabilityTier, STATUS_LABEL } from './format.js'
import { Badge, Icon } from './parts.jsx'
import './AlertMain.css'

const PRIORITIES = ['P1', 'P2', 'P3']
const SKELETON_ROWS = 8
const AGE_REFRESH_MS = 15000

export default function AlertMain({ onOpenEvidence }) {
  const [statusKey, setStatusKey] = useState('OPEN')
  const [priorityKey, setPriorityKey] = useState('ALL')
  const [sourceKey, setSourceKey] = useState('ALL')
  const [page, setPage] = useState(null) // { items, total }
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [openId, setOpenId] = useState(null) // 상세를 연 알림
  const [missing, setMissing] = useState(false) // 연 알림이 404였다
  const seq = useRef(0)
  const openedRow = useRef(null)

  const statusFilter = STATUS_FILTERS.find((f) => f.key === statusKey)
  const priorityFilter = PRIORITY_FILTERS.find((f) => f.key === priorityKey)
  const sourceFilter = SOURCE_FILTERS.find((f) => f.key === sourceKey)
  const closed = statusKey === 'CLOSED'
  const capped = page !== null && page.total > page.items.length // 목록 응답 상한(100건)에서 잘렸다

  useEffect(() => {
    fetchSummary().then(setSummary, () => {})
  }, [])

  useEffect(() => {
    // 거르기를 빨리 바꾸면 늦게 온 앞 응답을 버린다
    const mine = ++seq.current
    setLoading(true)
    setPage(null)
    fetchAlerts(statusFilter.values, priorityFilter.values, sourceFilter.values)
      .then((p) => mine === seq.current && setPage(p))
      .catch(() => {})
      .finally(() => mine === seq.current && setLoading(false))
  }, [statusFilter, priorityFilter, sourceFilter])

  const openDetail = (id, row) => {
    openedRow.current = row
    setMissing(false)
    setOpenId(id)
  }
  // 닫으면 연 행으로 초점을 돌려준다
  const closeDetail = useCallback(() => {
    setOpenId(null)
    openedRow.current?.focus()
  }, [])
  const detailNotFound = useCallback(() => {
    setMissing(true)
    closeDetail()
  }, [closeDetail])

  return (
    <main className={openId === null ? 'alert-main' : 'alert-main alert-main--split'}>
      <h1 className="sr-only">관제 메인</h1>
      <section className="alert-list" aria-labelledby="alert-list-title">
        <header className="alert-list__head">
          <Icon size={22}>
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            <path d="m9 12 2 2 4-4" />
          </Icon>
          <h2 id="alert-list-title">{closed ? '종결 알림' : '미종결 알림'}</h2>
          <select
            className="source-select"
            aria-label="로그 소스로 거르기"
            value={sourceKey}
            onChange={(e) => setSourceKey(e.target.value)}
          >
            {SOURCE_FILTERS.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </select>
          <div className="chips" role="group" aria-label="상태">
            <button type="button" className="chip" aria-pressed={!closed} onClick={() => setStatusKey('OPEN')}>
              미종결
            </button>
            <button type="button" className="chip" aria-pressed={closed} onClick={() => setStatusKey('CLOSED')}>
              종결
            </button>
          </div>
        </header>
        <PriorityCards
          counts={closed ? summary?.closed_by_priority : summary?.open_by_priority}
          closed={closed}
          value={priorityKey}
          onChange={setPriorityKey}
        />
        {(!closed || capped) && (
          <div className="status-bar">
            {!closed && <StatusChips counts={summary?.open_by_status} value={statusKey} onChange={setStatusKey} />}
            {capped && (
              <p className="alert-list__notice">
                {page.total}건 중 {page.items.length}건 표시
              </p>
            )}
          </div>
        )}
        {missing && (
          <p className="alert-list__alert" role="alert">
            없는 알림입니다
          </p>
        )}
        <AlertTable page={page} loading={loading} grouped={priorityKey === 'ALL'} openId={openId} onOpen={openDetail} />
      </section>
      {openId !== null && (
        <AlertDetail id={openId} onClose={closeDetail} onNotFound={detailNotFound} onOpenEvidence={onOpenEvidence} />
      )}
    </main>
  )
}

// 등급 칸. 누르면 그 등급만 보고, 한 번 더 누르면 모든 등급으로 돌아간다
function PriorityCards({ counts, closed, value, onChange }) {
  return (
    <div className="priority-cards" role="group" aria-label="위험 등급별 알림 수">
      {PRIORITIES.map((p) => {
        const n = counts?.[p] ?? '-'
        return (
          <button
            key={p}
            type="button"
            className="priority-card"
            aria-pressed={value === p}
            aria-label={`${p} ${closed ? '종결' : '미종결'} ${n}건`}
            onClick={() => onChange(value === p ? 'ALL' : p)}
          >
            <Badge priority={p} />
            <span>
              <strong>{n}</strong> 건
            </span>
          </button>
        )
      })}
    </div>
  )
}

function StatusChips({ counts, value, onChange }) {
  const chips = [
    { key: 'OPEN', label: '전체', n: counts ? counts.NEW + counts.ACK : '-' },
    { key: 'NEW', label: STATUS_LABEL.NEW, n: counts?.NEW ?? '-', mark: <i className="status-chip__dot" /> },
    { key: 'ACK', label: STATUS_LABEL.ACK, n: counts?.ACK ?? '-', mark: <CheckIcon /> },
  ]
  return (
    <div className="status-chips" role="group" aria-label="상태로 거르기">
      {chips.map((c) => (
        <button
          key={c.key}
          type="button"
          className="status-chip"
          aria-pressed={value === c.key}
          onClick={() => onChange(c.key)}
        >
          {c.mark}
          <span>{c.label}</span>
          <strong>{c.n}</strong>
        </button>
      ))}
    </div>
  )
}

function AlertTable({ page, loading, grouped, openId, onOpen }) {
  const [folded, setFolded] = useState({}) // { P1: true } — 접은 등급
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    setNow(Date.now())
    const t = setInterval(() => setNow(Date.now()), AGE_REFRESH_MS)
    return () => clearInterval(t)
  }, [page])

  if (loading) {
    return (
      <div className="alert-table" aria-busy="true">
        <TableHead />
        {Array.from({ length: SKELETON_ROWS }, (_, i) => (
          <div key={i} className="alert-row--skeleton" data-testid="skeleton-row" />
        ))}
      </div>
    )
  }
  if (!page) return null

  // 서버가 준 순서(위험 등급 → 발생 시각)를 그대로 두고 등급으로만 묶는다
  const groups = PRIORITIES.map((p) => [p, page.items.filter((a) => a.priority === p)]).filter(([, items]) => items.length)

  return (
    <div className="alert-table">
      <TableHead />
      {groups.length === 0 ? (
        <div className="alert-list__empty" role="status">
          <Icon size={24}>
            <path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z" />
          </Icon>
          <p>조건에 맞는 알림이 없습니다</p>
        </div>
      ) : (
        <div className="alert-table__body" tabIndex={0} role="region" aria-label="알림 목록">
          {groups.map(([p, items]) => {
            const open = !grouped || !folded[p] // 한 등급만 볼 때는 머리 줄도 접기도 없다
            return (
              <div key={p}>
                {grouped && (
                  <button
                    type="button"
                    className="alert-group"
                    aria-expanded={open}
                    aria-label={`${p} ${items.length}건`}
                    onClick={() => setFolded((f) => ({ ...f, [p]: !f[p] }))}
                  >
                    <Icon size={16}>
                      <path d="m6 9 6 6 6-6" />
                    </Icon>
                    <Badge priority={p} />
                    <span>{items.length}건</span>
                  </button>
                )}
                {open && items.map((a) => <AlertRow key={a.id} alert={a} now={now} current={a.id === openId} onOpen={onOpen} />)}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function TableHead() {
  return (
    <div className="alert-row alert-row--head">
      <span />
      <span>규칙</span>
      <span>대상</span>
      <span>로그 소스</span>
      <span>발생</span>
      <span>경과</span>
      <span>상태</span>
      <span className="alert-row__prob">확률</span>
    </div>
  )
}

function AlertRow({ alert, now, current, onOpen }) {
  const rule = formatRule(alert)
  const target = formatTarget(alert.group)
  return (
    <button
      type="button"
      className="alert-row alert-row--button"
      data-testid="alert-row"
      aria-current={current || undefined}
      onClick={(e) => onOpen(alert.id, e.currentTarget)}
    >
      <span className={`alert-row__bar alert-row__bar--${alert.priority.toLowerCase()}`}>
        <span className="sr-only">{alert.priority}</span>
      </span>
      <span className="alert-row__rule" title={rule}>
        {rule}
      </span>
      <span className="alert-row__mono" title={target}>
        {target}
      </span>
      <span>{alert.source_type}</span>
      <span className="alert-row__mono">{formatKst(alert.occurred_at)}</span>
      <span className="alert-row__age">{alert.status === 'CLOSED' ? '-' : formatAgo(alert.occurred_at, now)}</span>
      <span>
        <span className={`status status--${alert.status.toLowerCase()}`}>{STATUS_LABEL[alert.status] ?? alert.status}</span>
      </span>
      <span className="alert-row__prob">
        <span className={`prob prob--${probabilityTier(alert.ml_probability)}`}>{formatProbability(alert.ml_probability)}</span>
      </span>
    </button>
  )
}

function CheckIcon() {
  return (
    <Icon size={14}>
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </Icon>
  )
}
