import { useState } from 'react'
import { useNavigate } from 'react-router'
import LoginForm from './LoginForm.jsx'
import SignupForm from './SignupForm.jsx'
import Brand from '../Brand.jsx'
import { CheckIcon } from '../icons.jsx'
import Curves from './Curves.jsx'

/** SCR-001 가입 · 로그인. 한 화면에 두 탭을 둔다. */
export default function AuthPage() {
  const navigate = useNavigate()
  const [tab, setTab] = useState('login')
  const [joined, setJoined] = useState('') // 방금 가입한 아이디. 로그인 탭에 채워 둔다

  function handleJoined(username) {
    setJoined(username)
    setTab('login')
  }

  return (
    <main className="auth"><Curves /><div className="card">
      <h1><Brand /></h1>
      <div role="tablist" className="tabs">
        <button role="tab" aria-selected={tab === 'login'} onClick={() => setTab('login')}>로그인</button>
        <button role="tab" aria-selected={tab === 'signup'} onClick={() => setTab('signup')}>가입</button>
      </div>
      {tab === 'signup' ? <SignupForm onDone={handleJoined} /> : (
        <>
          {joined && <p className="message notice" role="status"><CheckIcon />가입됐습니다.</p>}
          <LoginForm username={joined} onDone={() => navigate('/')} />
        </>
      )}
    </div></main>
  )
}
