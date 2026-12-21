import { useState } from 'react'

// G-02 명세 "화면 상태"의 말이다. 여기 없는 오류(503 · 연결 실패 등)는 UNAVAILABLE로 보인다.
const MESSAGES = {
  AUTH_FAILED: '아이디 또는 비밀번호가 맞지 않습니다',
  FORBIDDEN: '사원인증키가 맞지 않습니다',
  TOO_MANY_ATTEMPTS: '시도가 너무 많습니다. 잠시 뒤 다시 시도하세요',
}
const UNAVAILABLE = '지금 처리할 수 없습니다. 잠시 뒤 다시 시도하세요'

export function errorView(err) {
  if (err.code === 'INVALID_PARAM') return { text: err.message, retry: false }
  if (MESSAGES[err.code]) return { text: MESSAGES[err.code], retry: false }
  return { text: UNAVAILABLE, retry: true }
}

/** 폼 하나의 보내는 중 · 오류 상태를 맡는다. action은 폼의 값과 폼을 받아 API를 부르는 함수다. */
export function useSubmit(action) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(null)

  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const values = Object.fromEntries(new FormData(form))
    setPending(true)
    setError(null)
    try {
      await action(values, form)
    } catch (err) {
      setError(errorView(err))
    } finally {
      setPending(false)
    }
  }

  return { pending, error, submit }
}
