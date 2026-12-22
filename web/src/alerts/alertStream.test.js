import { describe, expect, it } from 'vitest'
import { connectAlertStream } from './alertStream.js'

const enc = new TextEncoder()

/** 열린 스트림 응답. push로 줄을 보내고 end로 끊는다. */
function openStream() {
  let ctrl
  const body = new ReadableStream({ start(c) { ctrl = c } })
  return {
    res: new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } }),
    push: (text) => ctrl.enqueue(enc.encode(text)),
    end: () => ctrl.close(),
  }
}

const tick = () => new Promise((r) => setTimeout(r, 0))
async function until(ok) {
  for (let i = 0; i < 200 && !ok(); i++) await new Promise((r) => setTimeout(r, 5))
  expect(ok()).toBe(true)
}

describe('스트림 연결', () => {
  it('열리면 onOpen, alert.created면 onAlert, 끊기면 onDown 뒤 다시 연결한다', async () => {
    const streams = []
    const calls = []
    const controller = new AbortController()
    const fetchImpl = async (url, init) => {
      calls.push({ url, accept: init.headers.Accept })
      const s = openStream()
      streams.push(s)
      return s.res
    }
    const log = []
    connectAlertStream({
      signal: controller.signal, fetchImpl, delayMs: 10,
      onOpen: () => log.push('open'),
      onAlert: (a) => log.push(`alert:${a.id}`),
      onDown: () => log.push('down'),
    })
    await until(() => streams.length === 1)
    expect(calls[0]).toEqual({ url: '/api/alerts/stream', accept: 'text/event-stream' })

    streams[0].push(': ping\n\nevent:alert.created\nid:7\ndata:{"id":7}\n\n')
    await until(() => log.includes('alert:7'))

    streams[0].end()
    await until(() => streams.length === 2)
    await tick()
    expect(log).toEqual(['open', 'alert:7', 'down', 'open'])
    controller.abort()
  })

  it('401이면 다시 연결하지 않는다', async () => {
    let n = 0
    const log = []
    await connectAlertStream({
      signal: new AbortController().signal, delayMs: 10,
      fetchImpl: async () => { n++; return new Response('', { status: 401 }) },
      onOpen: () => log.push('open'), onAlert: () => {}, onDown: () => log.push('down'),
    })
    expect(n).toBe(1)
    expect(log).toEqual([])
  })

  it('연결하지 못하면 onDown 뒤 다시 시도한다', async () => {
    let n = 0
    const controller = new AbortController()
    const log = []
    connectAlertStream({
      signal: controller.signal, delayMs: 10,
      fetchImpl: async () => { n++; throw new TypeError('Failed to fetch') },
      onOpen: () => {}, onAlert: () => {}, onDown: () => log.push('down'),
    })
    await until(() => n >= 3)
    controller.abort()
    expect(log.length).toBeGreaterThanOrEqual(2)
  })

  it('abort하면(화면을 떠남) 멈춘다', async () => {
    const controller = new AbortController()
    let n = 0
    const done = connectAlertStream({
      signal: controller.signal, delayMs: 10,
      fetchImpl: async (url, init) => {
        n++
        return new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(new DOMException('', 'AbortError'))))
      },
      onOpen: () => {}, onAlert: () => {}, onDown: () => {},
    })
    await until(() => n === 1)
    controller.abort()
    await done
    expect(n).toBe(1)
  })
})
