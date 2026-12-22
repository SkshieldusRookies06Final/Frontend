// 새 알림 스트림 연결(G07e-T-002). 화면과 상관없는 동작만 둔다 — 화면은 콜백으로 받는다.
import { readEvents } from './sse.js'

export const RECONNECT_MS = 3000 // alert_stream_reconnect_seconds

/**
 * 스트림에 연결하고, 끊기면 3초 뒤 다시 연결한다. signal이 abort되면(화면을 떠남 · 로그아웃) 멈춘다.
 * - onOpen: 연결이 열릴 때마다(처음 · 다시 연결). 화면은 이때 목록과 요약을 다시 조회한다.
 * - onAlert: 새 알림 하나(목록과 같은 모양)
 * - onDown: 끊겼다(다시 연결하는 중)
 * 401이면 다시 연결하지 않는다(로그인 화면 이동은 공통 요청 도구 · G02d-T-002).
 */
export async function connectAlertStream({ onOpen, onAlert, onDown, signal, fetchImpl = fetch, delayMs = RECONNECT_MS }) {
  while (!signal.aborted) {
    try {
      const res = await fetchImpl('/api/alerts/stream', { headers: { Accept: 'text/event-stream' }, signal })
      if (res.status === 401) return
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`)
      onOpen()
      await readEvents(res.body, (e) => {
        if (e.event === 'alert.created') onAlert(JSON.parse(e.data))
      })
    } catch {
      // 연결 실패 · 끊김 · 화면을 떠남(abort) — 아래에서 함께 다룬다
    }
    if (signal.aborted) return
    onDown()
    await sleep(delayMs, signal)
  }
}

function sleep(ms, signal) {
  return new Promise((resolve) => {
    const t = setTimeout(resolve, ms)
    signal.addEventListener('abort', () => { clearTimeout(t); resolve() }, { once: true })
  })
}
