import { Navigate, Outlet } from 'react-router'
import { useToken } from './token.js'

/** 토큰이 없으면 안의 화면을 열지 않고 로그인 화면으로 보낸다. */
export default function RequireLogin() {
  return useToken() ? <Outlet /> : <Navigate to="/login" replace />
}
