// 관제 메인(SCR-002)의 알림 상세(G19a-T-002). 종결 버튼과 창은 G19c-T-002가 더한다.
import { useEffect } from 'react'
import {
  formatKst,
  formatProbability,
  formatRule,
  hasBlankGroupValue,
  isPastRetention,
  LOAD_RETENTION_DAYS,
  probabilityTier,
  STATUS_LABEL,
  VERDICT_LABEL,
} from './format.js'
import { Badge, Icon } from './parts.jsx'
import { useAlertDetail } from './useAlertDetail.js'
import './AlertDetail.css'

// onOpenEvidence(evidence): 이벤트 검색 화면(SCR-003 · G-08)을 근거 조건으로 연다. 그 화면이 없으면 버튼을 누를 수 없다.
export default function AlertDetail({ id, onClose, onNotFound, onOpenEvidence }) {
  const { state, alert, retry } = useAlertDetail(id)

  useEffect(() => {
    if (state === 'notFound') onNotFound()
  }, [state, onNotFound])

  return (
    <section className="alert-detail" aria-label="알림 상세" aria-busy={state === 'loading'}>
      <button type="button" className="alert-detail__close" aria-label="알림 상세 닫기" title="닫기" onClick={onClose}>
        <Icon size={18}>
          <path d="M18 6 6 18M6 6l12 12" />
        </Icon>
      </button>
      {state === 'loading' && <Skeleton />}
      {state === 'error' && (
        <div className="alert-detail__error" role="alert">
          <p>알림을 불러오지 못했습니다</p>
          <button type="button" className="alert-detail__retry" onClick={retry}>
            다시 시도
          </button>
        </div>
      )}
      {state === 'ok' && <Body alert={alert} onOpenEvidence={onOpenEvidence} />}
    </section>
  )
}

function Skeleton() {
  return (
    <div data-testid="detail-skeleton">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="alert-detail__skeleton" />
      ))}
    </div>
  )
}

function Body({ alert, onOpenEvidence }) {
  const rule = formatRule(alert)
  return (
    <>
      <header className="alert-detail__head">
        <Badge priority={alert.priority} />
        <h2 title={rule}>{rule}</h2>
        <div className="alert-detail__prob">
          <span>정탐 확률 · ML 참고용</span>
          <strong className={`prob prob--${probabilityTier(alert.ml_probability)}`}>{formatProbability(alert.ml_probability)}</strong>
        </div>
      </header>
      <dl className="alert-detail__meta">
        <Fact name="로그 소스" hideName>
          {alert.source_type}
        </Fact>
        <Fact name="발생 시각">{formatKst(alert.occurred_at)} (KST)</Fact>
      </dl>
      <dl className="alert-detail__meta">
        <Fact name="상태" hideName>
          {STATUS_LABEL[alert.status] ?? alert.status}
        </Fact>
        <Fact name="판정">{VERDICT_LABEL[alert.verdict] ?? alert.verdict ?? '-'}</Fact>
        <Fact name="담당 요원">{alert.assignee_id ?? '-'}</Fact>
      </dl>
      <Evidence alert={alert} onOpen={onOpenEvidence} />
      <History lines={alert.history} />
    </>
  )
}

// 값만 봐도 아는 것은 이름을 화면에서 감추고 화면 낭독기에만 읽어 준다
function Fact({ name, hideName, children }) {
  return (
    <div>
      <dt className={hideName && 'sr-only'}>{name}</dt>
      <dd>{children}</dd>
    </div>
  )
}

// 두 안내는 함께 보일 수 있다(G-19 화면 상태)
function Evidence({ alert, onOpen }) {
  return (
    <section className="alert-detail__section" aria-label="근거">
      <div className="alert-detail__section-head">
        <h3>근거</h3>
        <button
          type="button"
          className="alert-detail__evidence"
          disabled={!onOpen}
          title={onOpen ? undefined : '준비 중'}
          onClick={() => onOpen(alert.evidence)}
        >
          <Icon size={13}>
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </Icon>
          근거 보기
        </button>
      </div>
      {isPastRetention(alert.occurred_at, Date.now()) && (
        <p>원본 로그는 {LOAD_RETENTION_DAYS}일만 보관합니다. 근거가 비어 있거나 일부만 보일 수 있습니다</p>
      )}
      {hasBlankGroupValue(alert.group) && <p>대상 값이 없어 로그 소스와 시간 구간으로만 검색합니다</p>}
    </section>
  )
}

// 서버가 이른 것부터 준다. 첫 줄은 이전 상태가 없다
function History({ lines }) {
  const label = (status) => STATUS_LABEL[status] ?? status
  return (
    <section className="alert-detail__section" aria-label="상태 변경 이력">
      <div className="alert-detail__section-head">
        <h3>상태 변경 이력</h3>
      </div>
      <ol className="alert-history">
        {lines.map((h, i) => (
          <li key={i}>
            <time dateTime={h.changed_at}>{formatKst(h.changed_at)}</time>
            <span>{h.from_status ? `${label(h.from_status)} → ${label(h.to_status)}` : label(h.to_status)}</span>
            <span className="alert-history__by">{h.changed_by}</span>
            {h.memo && <p>{h.memo}</p>}
          </li>
        ))}
      </ol>
    </section>
  )
}
