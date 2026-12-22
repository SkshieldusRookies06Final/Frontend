import { describe, expect, it } from 'vitest'
import { parseBlock, readEvents } from './sse.js'

function body(...chunks) {
  const enc = new TextEncoder()
  return new ReadableStream({
    start(c) { chunks.forEach((x) => c.enqueue(enc.encode(x))); c.close() },
  })
}

describe('SSE 읽기', () => {
  it('event · id · data 줄을 읽는다', () => {
    expect(parseBlock('event:alert.created\nid:42\ndata:{"id":42}')).toEqual({ event: 'alert.created', id: '42', data: '{"id":42}' })
  })

  it('주석 줄(: ping)만 있으면 이벤트가 아니다', () => {
    expect(parseBlock(': ping')).toBeNull()
  })

  it('조각으로 나뉘어 와도 빈 줄 단위로 이벤트를 만든다', async () => {
    const got = []
    await readEvents(body(': ping\n\nevent:alert.cre', 'ated\nid:1\ndata:{"id":1}\n', '\n'), (e) => got.push(e))
    expect(got).toEqual([{ event: 'alert.created', id: '1', data: '{"id":1}' }])
  })

  it('CRLF 줄바꿈도 읽는다', async () => {
    const got = []
    await readEvents(body('event:alert.created\r\ndata:{"id":2}\r\n\r\n'), (e) => got.push(e))
    expect(got[0].data).toBe('{"id":2}')
  })
})
