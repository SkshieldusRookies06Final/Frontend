// 알림 상세를 불러오는 일만 한다(G19a-T-002). 모양은 AlertDetail.jsx가 맡는다.
// 조회(GET)만 한다. NEW 알림을 열 때 확인(PATCH)을 부르는 것은 G19b-T-002가 더한다.
import { useCallback, useEffect, useState } from 'react'
import { fetchAlert } from './alertApi.js'

// { state: 'loading' | 'ok' | 'notFound' | 'error', alert, retry }
export function useAlertDetail(id) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({ state: 'loading', alert: null })

  useEffect(() => {
    // 다른 알림을 바로 이어 누르면 늦게 온 앞 응답을 버린다
    let stale = false
    setResult({ state: 'loading', alert: null })
    fetchAlert(id).then(
      (alert) => !stale && setResult({ state: 'ok', alert }),
      (err) => !stale && setResult({ state: err.status === 404 ? 'notFound' : 'error', alert: null }),
    )
    return () => {
      stale = true
    }
  }, [id, attempt])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])
  return { ...result, retry }
}
