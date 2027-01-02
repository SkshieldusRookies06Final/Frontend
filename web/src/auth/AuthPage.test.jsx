import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../App.jsx'

/** 게이트웨이 자리에 세우는 응답. */
const respond = (status, body) => fetch.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }))

beforeEach(() => vi.stubGlobal('fetch', vi.fn()))
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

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
