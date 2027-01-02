import { useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router'
import Brand from './Brand.jsx'
import { api } from './api.js'
import { clearToken } from './auth/token.js'
import LogoutDialog from './LogoutDialog.jsx'
import { GridIcon, LogoutIcon, PanelIcon, PulseIcon, ReportIcon, SearchIcon } from './icons.jsx'

// 왼쪽 메뉴. 아직 없는 화면은 to가 없어 누를 수 없다. 화면을 만든 스토리가 to를 적는다.
const MENU = [
  { group: '관제', items: [
    { label: '현황판', Icon: PulseIcon }, // 명세에 아직 없는 화면
    { label: '관제 메인', Icon: GridIcon, to: '/' },
    { label: '이벤트 검색', Icon: SearchIcon }, // SCR-003 · G-08
  ] },
  { group: '보고', items: [
    { label: '보고서 · 평가', Icon: ReportIcon }, // SCR-004 · G-27
  ] },
]

/** 로그인한 뒤 모든 화면이 같이 쓰는 틀(왼쪽 메뉴 · 상단). 화면은 Outlet 자리에 들어간다. */
export default function Layout() {
  const [username, setUsername] = useState('')
  const [folded, setFolded] = useState(false)
  const [leaving, setLeaving] = useState(false) // 로그아웃 확인 창이 떠 있나

  // 토큰이 지났으면 여기서 401을 받고 로그인 화면으로 간다. 다른 오류면 이름만 비워 둔다.
  useEffect(() => {
    api('GET', '/auth/me').then((me) => setUsername(me.username), () => {})
  }, [])

  return (
    <div className={folded ? 'shell folded' : 'shell'}>
      <header className="topbar">
        <Brand />
        <div className="user">
          {username && (
            <span className="user__name">
              <span className="avatar" aria-hidden="true">{(username[0] + username.at(-1)).toUpperCase()}</span>
              <strong>{username}</strong>
            </span>
          )}
          <button onClick={() => setLeaving(true)} aria-label="로그아웃" title="로그아웃"><LogoutIcon /></button>
        </div>
      </header>
      <nav className="menu">
        <button className="menu__fold" aria-expanded={!folded} aria-label={folded ? '메뉴 펼치기' : '메뉴 접기'}
          onClick={() => setFolded(!folded)}><PanelIcon /></button>
        {MENU.map(({ group, items }) => (
          <div key={group}>
            <h2>{group}</h2>
            {items.map(({ label, Icon, to }) => (to
              ? <NavLink key={label} to={to} end title={label}><Icon /><b>{label}</b></NavLink>
              : <span key={label} aria-disabled="true" title={`${label} (준비 중)`}><Icon /><b>{label}</b></span>))}
          </div>
        ))}
      </nav>
      <main className="page"><Outlet /></main>
      {leaving && <LogoutDialog onLogout={clearToken} onClose={() => setLeaving(false)} />}
    </div>
  )
}
