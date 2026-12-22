// 관제 메인이 스트림을 쓰는 훅(G07e-T-002). 화면을 열면 연결하고, 떠나면 닫는다.
import { useEffect, useRef, useState } from 'react'
import { connectAlertStream } from './alertStream.js'

/** onOpen · onAlert는 최신 것을 부른다. 끊긴 동안 down이 true다. */
export function useAlertStream({ onOpen, onAlert }) {
  const [down, setDown] = useState(false)
  const handlers = useRef({ onOpen, onAlert })
  handlers.current = { onOpen, onAlert }

  useEffect(() => {
    const controller = new AbortController()
    connectAlertStream({
      signal: controller.signal,
      onOpen: () => { setDown(false); handlers.current.onOpen() },
      onAlert: (alert) => handlers.current.onAlert(alert),
      onDown: () => setDown(true),
    })
    return () => controller.abort() // 화면을 떠나거나 로그아웃하면 스트림을 닫는다
  }, [])

  return { down }
}
