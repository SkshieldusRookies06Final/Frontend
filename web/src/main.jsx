// 화면의 시작점. 라우터와 로그인은 G-02가 더한다. 지금은 관제 메인(SCR-002)만 연다.
import { createRoot } from 'react-dom/client'
import AlertMain from './alerts/AlertMain.jsx'

createRoot(document.getElementById('root')).render(<AlertMain />)
