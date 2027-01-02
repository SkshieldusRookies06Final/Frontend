import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../App.jsx'

/** 게이트웨이 자리에 세우는 응답. */
const respond = (status, body) => fetch.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }))

// jsdom에는 dialog를 여닫는 함수가 없어 대신 세운다.
HTMLDialogElement.prototype.showModal ??= function () { this.open = true }
HTMLDialogElement.prototype.close ??= function () { this.open = false; this.dispatchEvent(new Event('close')) }

beforeEach(() => vi.stubGlobal('fetch', vi.fn()))
afterEach(() => { cleanup(); sessionStorage.clear(); vi.unstubAllGlobals() })

async function fillSignup() {
  render(<MemoryRouter initialEntries={['/login']}><App /></MemoryRouter>)
  await userEvent.click(screen.getByRole('tab', { name: '가입' }))
  await userEvent.type(screen.getByLabelText(/^아이디/), 'analyst1')
  await userEvent.type(screen.getByLabelText(/^비밀번호/), 'Passw0rd!')
  await userEvent.type(screen.getByLabelText(/^사원인증키/), 'key')
}

const clickSignup = () => userEvent.click(screen.getByRole('button', { name: '가입' }))

test('shows a notice and switches to the login tab after signup', async () => {
  await fillSignup()
  respond(201, { username: 'analyst1', created_at: '2026-12-14T01:00:00Z' })
  await clickSignup()

  expect(await screen.findByText('가입됐습니다.')).toBeTruthy()
  expect(screen.getByRole('tab', { name: '로그인' }).getAttribute('aria-selected')).toBe('true')
  expect(screen.getByLabelText('아이디').value).toBe('analyst1')
  const [url, init] = fetch.mock.calls[0]
  expect(url).toBe('/api/auth/signup')
  expect(JSON.parse(init.body)).toEqual({ username: 'analyst1', password: 'Passw0rd!', employee_key: 'key' })
})

test('marks the wrong fields and sends nothing when the signup format is wrong', async () => {
  render(<MemoryRouter initialEntries={['/login']}><App /></MemoryRouter>)
  await userEvent.click(screen.getByRole('tab', { name: '가입' }))
  await userEvent.type(screen.getByLabelText(/^아이디/), 'A')
  await clickSignup()
  expect(screen.getByLabelText(/^아이디/).getAttribute('aria-invalid')).toBe('true')
  expect(screen.getByLabelText(/^비밀번호/).getAttribute('aria-invalid')).toBe('true')
  expect(document.activeElement).toBe(screen.getByLabelText(/^아이디/))
  expect(fetch).not.toHaveBeenCalled()
})

test('sends nothing when only the employee key is empty', async () => {
  await fillSignup()
  await userEvent.clear(screen.getByLabelText(/^사원인증키/))
  await clickSignup()
  expect(fetch).not.toHaveBeenCalled()
})

test.each([
  [400, 'INVALID_PARAM', '이미 있는 아이디입니다', '이미 있는 아이디입니다'],
  [403, 'FORBIDDEN', '-', '사원인증키가 맞지 않습니다'],
  [429, 'TOO_MANY_ATTEMPTS', '-', '시도가 너무 많습니다. 잠시 뒤 다시 시도하세요'],
])('shows the fixed message for %i %s', async (status, code, message, shown) => {
  await fillSignup()
  respond(status, { code, message })
  await clickSignup()
  expect((await screen.findByRole('alert')).textContent).toBe(shown)
})

test('resends the same values with the retry button when the connection fails', async () => {
  await fillSignup()
  fetch.mockRejectedValueOnce(new TypeError('failed'))
  await clickSignup()
  expect((await screen.findByRole('alert')).textContent).toContain('지금 처리할 수 없습니다')

  respond(201, { username: 'analyst1' })
  await userEvent.click(screen.getByRole('button', { name: '다시 시도' }))
  expect(await screen.findByText('가입됐습니다.')).toBeTruthy()
  expect(fetch.mock.calls[1][1].body).toBe(fetch.mock.calls[0][1].body)
})

test('shows the button as processing and disables it while sending', async () => {
  await fillSignup()
  fetch.mockReturnValueOnce(new Promise(() => {}))
  await clickSignup()
  expect(screen.getByRole('button', { name: '처리 중' }).disabled).toBe(true)
})

async function login() {
  render(<MemoryRouter initialEntries={['/login']}><App /></MemoryRouter>)
  await userEvent.type(screen.getByLabelText('아이디'), 'analyst1')
  await userEvent.type(screen.getByLabelText('비밀번호'), 'Passw0rd!')
  await userEvent.click(screen.getByRole('button', { name: '로그인' }))
}

test('stores the token in session storage and goes to the main page after login', async () => {
  respond(200, { access_token: 'jwt', token_type: 'Bearer', expires_in: 3600 })
  respond(200, { username: 'analyst1' }) // 관제 메인이 부르는 /auth/me
  await login()
  expect(await screen.findByRole('heading', { name: '관제 메인' })).toBeTruthy()
  expect(sessionStorage.getItem('access_token')).toBe('jwt')

  await userEvent.click(screen.getByRole('button', { name: '로그아웃' }))
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '로그아웃' }))
  expect(screen.getByRole('tab', { name: '로그인' })).toBeTruthy()
  expect(sessionStorage.getItem('access_token')).toBeNull()
})

test('does not say which value was wrong when login fails', async () => {
  respond(401, { code: 'AUTH_FAILED', message: '-' })
  await login()
  expect((await screen.findByRole('alert')).textContent).toBe('아이디 또는 비밀번호가 맞지 않습니다')
  expect(screen.getByLabelText('아이디').value).toBe('analyst1')
  expect(screen.getByLabelText('비밀번호').value).toBe('')
  expect(sessionStorage.getItem('access_token')).toBeNull()
})

test('stays logged in when logout is cancelled', async () => {
  respond(200, { access_token: 'jwt' })
  respond(200, { username: 'analyst1' })
  await login()
  await userEvent.click(await screen.findByRole('button', { name: '로그아웃' }))
  await userEvent.click(screen.getByRole('button', { name: '취소' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(sessionStorage.getItem('access_token')).toBe('jwt')
})

test('folds and unfolds the menu', async () => {
  respond(200, { access_token: 'jwt' })
  respond(200, { username: 'analyst1' })
  await login()
  await userEvent.click(await screen.findByRole('button', { name: '메뉴 접기' }))
  expect(screen.getByRole('button', { name: '메뉴 펼치기' }).getAttribute('aria-expanded')).toBe('false')
})
