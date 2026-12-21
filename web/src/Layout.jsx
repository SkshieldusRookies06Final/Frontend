import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import Brand from './Brand.jsx'
import { api } from './api.js'
import { clearToken } from './auth/token.js'
import { GridIcon, LogoutIcon, ReportIcon, SearchIcon } from './icons.jsx'

// 왼쪽 메뉴. 아직 없는 화면은 to가 없어 누를 수 없다. 화면을 만든 스토리가 to를 적는다.
const MENU = [
  { group: 'MONITORING', items: [
    { label: '관제 메인', Icon: GridIcon, to: '/' },
    { label: '이벤트 검색', Icon: SearchIcon }, // SCR-003 · G-08
  ] },
  { group: 'REPORT', items: [
    { label: '보고서 · 평가', Icon: ReportIcon }, // SCR-004 · G-27
  ] },
]

/** 로그인한 뒤 모든 화면이 같이 쓰는 틀(왼쪽 메뉴 · 상단). 화면은 Outlet 자리에 들어간다. */
export default function Layout() {
  const { pathname } = useLocation()
  const [username, setUsername] = useState('')
  const here = MENU.flatMap((m) => m.items).find((item) => item.to === pathname)

  // 토큰이 지났으면 여기서 401을 받고 로그인 화면으로 간다. 다른 오류면 이름만 비워 둔다.
  useEffect(() => {
    api('GET', '/auth/me').then((me) => setUsername(me.username), () => {})
  }, [])

  return (
    <div className="shell">
      <Brand sub="SECURITY OPERATIONS CENTER" />
      <header className="topbar">
        <div>Cloud SOC / <b>{here?.label}</b></div>
        <div className="user">
          {username && (
            <>
              <span className="avatar" aria-hidden="true">{(username[0] + username.at(-1)).toUpperCase()}</span>
              <div><strong>{username}</strong><small>관제 요원</small></div>
            </>
          )}
          <button onClick={clearToken} aria-label="로그아웃" title="로그아웃"><LogoutIcon /></button>
        </div>
      </header>
      <nav className="menu">
        {MENU.map(({ group, items }) => (
          <div key={group}>
            <h2>{group}</h2>
            {items.map(({ label, Icon, to }) => (to
              ? <NavLink key={label} to={to} end><Icon />{label}</NavLink>
              : <span key={label} aria-disabled="true" title="준비 중"><Icon />{label}</span>))}
          </div>
        ))}
      </nav>
      <main className="page"><Outlet /></main>
    </div>
  )
}
