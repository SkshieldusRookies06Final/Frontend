// 이벤트 검색 화면(SCR-003 · G08a-T-005). 기간과 조건으로 찾아 목록을 보인다.
// 쪽 번호와 10,000건 안내는 G-08b, 기간 검사는 G-08c, 오류 문구와 실패 때의 결과 처리는 G-08d, 한 건 상세는 G-09가 더한다.
import { Fragment, useEffect, useRef, useState } from 'react'
import { SearchIcon } from '../icons.jsx'
import { searchEvents, SOURCES, toQuery } from './eventApi.js'
import { formatKst, formatRange, toKstInput } from './time.js'
import './EventSearch.css'

const HOUR_MS = 60 * 60 * 1000
const SKELETON_ROWS = 8
const COLUMNS = ['발생 시각 (KST)', '로그 소스', '이벤트명', '결과', '출발지', '행위 계정', 'AWS 계정', '메시지']

// 처음 조건: 최근 1시간(끝은 지금)
function initialForm() {
  const now = Date.now()
  return {
    from: toKstInput(new Date(now - HOUR_MS)),
    to: toKstInput(new Date(now)),
    source_type: '',
    src_ip: '',
    user: '',
    cloud_account: '',
  }
}

export default function EventSearch() {
  const [form, setForm] = useState(initialForm) // 입력 중인 조건
  const [result, setResult] = useState(null) // { query, endsInFuture, total, items } — query는 이 결과에 쓴 조건
  const [loading, setLoading] = useState(false)
  const lastRequest = useRef(0)

  async function search() {
    const mine = ++lastRequest.current
    const query = toQuery(form)
    const endsInFuture = Date.parse(query.to) > Date.now()
    setLoading(true)
    setResult(null)
    try {
      const { total, items } = await searchEvents(query)
      // 먼저 보낸 요청의 응답이 늦게 오면 버린다. 마지막으로 보낸 요청의 응답만 쓴다.
      if (mine === lastRequest.current) setResult({ query, endsInFuture, total, items })
    } catch {
      // 오류 문구는 G-08d가 더한다. 그때까지는 빈 결과 안내로 잘못 읽히지 않게 결과 자리를 비워 둔다.
    } finally {
      if (mine === lastRequest.current) setLoading(false)
    }
  }

  // 화면을 열면 최근 1시간을 바로 조회한다(시안 SCR-003-01)
  useEffect(() => { search() }, [])

  const set = (name) => (e) => setForm({ ...form, [name]: e.target.value })

  return (
    <div className="event-search">
      <h1 className="event-search__title">이벤트 검색</h1>
      <form className="event-search__card event-form" aria-label="검색 조건" onSubmit={(e) => { e.preventDefault(); search() }}>
        <div className="event-form__row">
          <label>기간 시작 *<input type="datetime-local" step="1" value={form.from} onChange={set('from')} /></label>
          <label>기간 끝 *<input type="datetime-local" step="1" value={form.to} onChange={set('to')} /></label>
          <label>로그 소스
            <select value={form.source_type} onChange={set('source_type')}>
              <option value="">전체</option>
              {SOURCES.map((source) => <option key={source}>{source}</option>)}
            </select>
          </label>
          <label>출발지<input className="event-form__mono" placeholder="예: 203.0.113.24" value={form.src_ip} onChange={set('src_ip')} /></label>
          <label className="event-form__wide">행위 계정<input className="event-form__mono" placeholder="행위 계정" value={form.user} onChange={set('user')} /></label>
          <label>AWS 계정<input className="event-form__mono" placeholder="AWS 계정" value={form.cloud_account} onChange={set('cloud_account')} /></label>
          <button className="event-form__submit"><SearchIcon />검색</button>
          <button type="button" onClick={() => setForm(initialForm())}>초기화</button>
        </div>
        <div className="event-form__row">
          <button type="button" className="event-form__now" onClick={() => setForm({ ...form, to: toKstInput(new Date()) })}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></svg>
            현재 시각으로
          </button>
          <small>이벤트는 한국 날짜 기준 7일 보관합니다.</small>
        </div>
      </form>
      <section className="event-search__card" aria-label="검색 결과" aria-busy={loading}>
        <header className="event-result__head">
          <h2>검색 결과</h2>
          {result && <strong>전체 {result.total.toLocaleString('ko-KR')}건</strong>}
          {result && <AppliedConditions query={result.query} changed={!sameQuery(result.query, toQuery(form))} />}
          {result?.endsInFuture && (
            <p role="status">종료 시각이 현재보다 늦습니다. 저장된 이벤트를 기준으로 조회합니다.</p>
          )}
        </header>
        <div className="event-result__scroll">
          <table>
            <thead><tr>{COLUMNS.map((name) => <th key={name} scope="col">{name}</th>)}</tr></thead>
            <tbody>
              {loading && Array.from({ length: SKELETON_ROWS }, (_, i) => (
                <tr key={i} className="event-result__skeleton" aria-hidden="true"><td colSpan={COLUMNS.length}><span /></td></tr>
              ))}
              {result?.items.map((event) => <EventRow key={event.event_id} event={event} />)}
            </tbody>
          </table>
        </div>
        {loading && <p className="event-search__title" role="status">이벤트를 조회하는 중입니다.</p>}
        {result?.total === 0 && <p className="event-result__empty" role="status">조회 조건에 해당하는 이벤트가 없습니다.</p>}
      </section>
    </div>
  )
}

const sameQuery = (a, b) => new URLSearchParams(a).toString() === new URLSearchParams(b).toString()

// 결과에 쓴 조건. 입력란을 그 뒤에 바꿨으면 다르다고 알린다.
function AppliedConditions({ query, changed }) {
  const conditions = [
    formatRange(query.from, query.to),
    query.source_type ?? '전체 로그 소스',
    query.src_ip && <>출발지 {showSpaces(query.src_ip)}</>,
    query.user && <>행위 계정 {showSpaces(query.user)}</>,
    query.cloud_account && <>AWS 계정 {showSpaces(query.cloud_account)}</>,
    changed && '지금 입력한 조건과 다릅니다',
  ].filter(Boolean)
  return (
    <div className="event-result__applied" data-changed={changed}>
      <b>결과에 쓴 조건</b> <span>{conditions.map((condition, i) => <Fragment key={i}>{i > 0 && ' · '}{condition}</Fragment>)}</span>
    </div>
  )
}

// 앞뒤 공백, 이어진 공백, 탭 같은 특수 공백은 그냥 쓰면 눈에 띄지 않는다. 값은 그대로 상자에 넣고 공백 글자 수를 붙인다.
function showSpaces(value) {
  if (!/^\s|\s$|\s\s|[^\S ]/.test(value)) return value
  return <><code className="event-result__spaces">{value}</code> (공백 {value.match(/\s/g).length}자 포함)</>
}

function EventRow({ event }) {
  const cells = [
    [formatKst(event['@timestamp'])],
    [event.source_type],
    [event.event_name, 'event-result__name'],
    [event.action, 'event-result__action'],
    [event.src_ip, 'event-result__mono'],
    [event.user, 'event-result__mono'],
    [event.cloud_account, 'event-result__mono'],
    [event.message],
  ]
  return (
    <tr>
      {cells.map(([value, className], i) => <td key={COLUMNS[i]} className={className} title={value}>{value || '-'}</td>)}
    </tr>
  )
}
