// 화면이 API를 부르는 길은 여기 하나다. 화면과 API는 같은 주소라 /api로 부른다(CORS 없음).
import { clearToken, getToken } from './auth/token.js'

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

/**
 * 토큰을 붙여 부르고 Response를 그대로 돌려준다. 알림 스트림처럼 본문을 직접 읽는 곳도 이것을 쓴다(G-07).
 * 401이면 토큰을 버린다. 그러면 RequireLogin이 로그인 화면으로 보낸다.
 */
export async function authFetch(path, init = {}) {
  const token = getToken()
  const headers = token ? { ...init.headers, Authorization: `Bearer ${token}` } : init.headers
  const res = await fetch('/api' + path, { ...init, headers })
  // 늦게 온 옛 토큰의 401이 그사이 새로 받은 토큰을 버리지 않게, 보낸 토큰이 그대로일 때만 버린다.
  if (res.status === 401 && token && getToken() === token) clearToken()
  return res
}

/** JSON을 보내고 받는다. 실패하면 ApiError를 던진다. 연결하지 못하면 status가 0이다. */
export async function api(method, path, body) {
  let res
  try {
    res = await authFetch(path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body && JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'NETWORK', '연결하지 못했습니다')
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, data.code, data.message)
  return data
}
