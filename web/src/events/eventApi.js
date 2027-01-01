// 이벤트 검색 요청 GET /events(G-08). 토큰 붙이기와 401 처리는 공통 요청 도구 api.js(G02d-T-002)가 한다.
import { api } from '../api.js'
import { kstInputToUtc } from './time.js'

export const SOURCES = ['cloudtrail', 'aws_waf', 'web']

/**
 * 입력한 조건을 요청 쿼리로 바꾼다. 쿼리의 이름과 form의 이름이 같다.
 * 입력하지 않은 조건(빈 문자열)만 뺀다. 서버는 원본 문자열과 정확히 같은 것만 찾으므로 입력한 값은 공백까지 그대로 보낸다.
 * 공백뿐인 값도 빼지 않는다. 빼면 결과가 조용히 넓어진다. 400으로 답하는 것은 서버다(G-08 "기간과 조건의 검사").
 */
export function toQuery(form) {
  const query = {
    from: kstInputToUtc(form.from),
    to: kstInputToUtc(form.to),
    source_type: form.source_type,
    src_ip: form.src_ip,
    user: form.user,
    cloud_account: form.cloud_account,
  }
  return Object.fromEntries(Object.entries(query).filter(([, value]) => value))
}

/** → { total, page, size, items } */
export const searchEvents = (query) => api('GET', `/events?${new URLSearchParams(query)}`)
