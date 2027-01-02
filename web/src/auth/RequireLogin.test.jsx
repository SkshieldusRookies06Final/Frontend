import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../App.jsx'
import { api } from '../api.js'

const respond = (status, body) => fetch.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }))
const open = (path) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)

beforeEach(() => vi.stubGlobal('fetch', vi.fn()))
afterEach(() => { cleanup(); sessionStorage.clear(); vi.unstubAllGlobals() })

test('shows the login page at any URL and calls no API without a token', () => {
  for (const path of ['/', '/events']) {
    open(path)
    expect(screen.getByRole('tab', { name: '로그인' })).toBeTruthy()
    cleanup()
  }
  expect(fetch).not.toHaveBeenCalled()
})

test('attaches the token to requests', async () => {
  sessionStorage.setItem('access_token', 'jwt')
  // 관제 메인은 알림도 부른다. 부르는 차례에 기대지 않게 주소로 답한다.
  fetch.mockImplementation(async (url) => new Response(
    JSON.stringify(url === '/api/auth/me' ? { username: 'analyst1' } : { items: [], total: 0 })))
  open('/')
  expect(await screen.findByText('analyst1')).toBeTruthy()
  expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer jwt')
})

test('drops the token and goes to the login page on 401', async () => {
  sessionStorage.setItem('access_token', 'expired')
  respond(401, { code: 'UNAUTHORIZED', message: '-' })
  open('/')
  expect(await screen.findByRole('tab', { name: '로그인' })).toBeTruthy()
  expect(sessionStorage.getItem('access_token')).toBeNull()
})

test('keeps the new token when a late 401 arrives for an old token', async () => {
  sessionStorage.setItem('access_token', 'old')
  let answer
  fetch.mockReturnValueOnce(new Promise((resolve) => { answer = resolve }))
  const call = api('GET', '/auth/me').catch((err) => err)
  sessionStorage.setItem('access_token', 'new')
  answer(new Response('{"code":"UNAUTHORIZED"}', { status: 401 }))
  expect((await call).code).toBe('UNAUTHORIZED')
  expect(sessionStorage.getItem('access_token')).toBe('new')
})
