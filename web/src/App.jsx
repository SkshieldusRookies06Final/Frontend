import { Navigate, Route, Routes } from 'react-router'
import Layout from './Layout.jsx'
import MainPage from './MainPage.jsx'
import AuthPage from './auth/AuthPage.jsx'
import RequireLogin from './auth/RequireLogin.jsx'

/** 화면의 주소. 새 화면은 Layout 안에 한 줄을 더한다. 그러면 로그인한 사람에게만 열린다. */
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage />} />
      <Route element={<RequireLogin />}>
        <Route element={<Layout />}>
          <Route path="/" element={<MainPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
