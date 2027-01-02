import { useEffect, useRef } from 'react'
import { LogoutIcon } from './icons.jsx'

/** 로그아웃 확인 창(SCR-002-23). 초점 가두기와 Esc로 닫기는 브라우저의 dialog가 맡는다. */
export default function LogoutDialog({ onLogout, onClose }) {
  const ref = useRef(null)
  useEffect(() => { ref.current.showModal() }, [])

  return (
    <dialog ref={ref} className="confirm" aria-labelledby="logout-title" onClose={onClose}>
      <h2 id="logout-title">로그아웃할까요?</h2>
      <div>
        <button onClick={() => ref.current.close()}>취소</button>
        <button className="primary" onClick={onLogout}><LogoutIcon />로그아웃</button>
      </div>
    </dialog>
  )
}
