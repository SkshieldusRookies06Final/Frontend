// 서버가 보내는 이벤트(SSE) 읽기. EventSource는 Authorization 헤더를 못 붙여서 fetch 응답 본문을 직접 읽는다(G-07).

/** 한 덩어리(빈 줄로 끝나는 줄들)를 { event, id, data }로. 주석 줄(`: ping`)만 있으면 null. */
export function parseBlock(block) {
  let event = 'message'
  let id = null
  const data = []
  for (const line of block.split('\n')) {
    if (line === '' || line.startsWith(':')) continue
    const i = line.indexOf(':')
    const field = i < 0 ? line : line.slice(0, i)
    const value = i < 0 ? '' : line.slice(i + 1).replace(/^ /, '')
    if (field === 'event') event = value
    else if (field === 'id') id = value
    else if (field === 'data') data.push(value)
  }
  return data.length ? { event, id, data: data.join('\n') } : null
}

/** 응답 본문을 끝까지 읽으며 이벤트마다 onEvent를 부른다. 연결이 끝나면 돌아온다. */
export async function readEvents(body, onEvent) {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) return
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n?/g, '\n')
    let end
    while ((end = buffer.indexOf('\n\n')) >= 0) {
      const event = parseBlock(buffer.slice(0, end))
      buffer = buffer.slice(end + 2)
      if (event) onEvent(event)
    }
  }
}
