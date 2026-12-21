import { Navigate, Route, Routes } from 'react-router'
import AuthPage from './auth/AuthPage.jsx'

/** 화면의 주소. 새 화면은 여기에 한 줄을 더한다. */
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}
