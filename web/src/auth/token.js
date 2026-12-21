// 로그인해 받은 토큰. 세션 저장소라 탭을 닫으면 사라진다.
// 로그아웃은 이 토큰을 버리는 것이다. 서버에 토큰을 되돌리는 길은 없다(G-02 결정 10).
import { useSyncExternalStore } from 'react'

const KEY = 'access_token'
const listeners = new Set()

export const getToken = () => sessionStorage.getItem(KEY)

export function setToken(token) {
  sessionStorage.setItem(KEY, token)
  listeners.forEach((notify) => notify())
}

export function clearToken() {
  sessionStorage.removeItem(KEY)
  listeners.forEach((notify) => notify())
}

/** 토큰이 바뀌면 화면을 다시 그린다. 그래서 토큰을 버리기만 해도 RequireLogin이 로그인 화면으로 보낸다. */
export function useToken() {
  return useSyncExternalStore((notify) => {
    listeners.add(notify)
    return () => listeners.delete(notify)
  }, getToken)
}
