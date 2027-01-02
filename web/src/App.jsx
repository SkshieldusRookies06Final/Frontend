import { Navigate, Route, Routes } from 'react-router'
import Layout from './Layout.jsx'
import MainPage from './MainPage.jsx'
import AuthPage from './auth/AuthPage.jsx'

/** 화면의 주소. 새 화면은 Layout 안에 한 줄을 더한다. */
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage />} />
      <Route element={<Layout />}>
        <Route path="/" element={<MainPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
