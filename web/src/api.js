// 화면이 API를 부르는 길은 여기 하나다. 화면과 API는 같은 주소라 /api로 부른다(CORS 없음).

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

/** JSON을 보내고 받는다. 실패하면 ApiError를 던진다. 연결하지 못하면 status가 0이다. */
export async function api(method, path, body) {
  let res
  try {
    res = await fetch('/api' + path, {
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
