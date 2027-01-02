import { useState } from 'react'
import { api } from '../api.js'
import { Field, SubmitArea } from './fields.jsx'
import { useSubmit } from './useSubmit.js'

// 서버(인증 서비스)의 형식과 같다. 마지막 판단은 서버가 한다.
const FORMATS = { username: /^[a-z][a-z0-9_]{3,19}$/, password: /^[ -~]{8,64}$/ }

export default function SignupForm({ onDone }) {
  const [invalid, setInvalid] = useState([]) // 조건에 맞지 않는 칸의 이름
  const { pending, error, submit } = useSubmit(async (values) => {
    const { username } = await api('POST', '/auth/signup', values)
    onDone(username)
  })

  // 조건에 맞지 않으면 요청을 보내지 않고 그 칸의 조건을 붉게 보인다(SCR-001-03).
  function checkAndSubmit(event) {
    const form = event.currentTarget
    const wrong = Object.keys(FORMATS).filter((name) => !FORMATS[name].test(form.elements[name].value))
    setInvalid(wrong)
    if (wrong.length === 0 && form.reportValidity()) return submit(event)
    event.preventDefault()
    if (wrong.length > 0) form.elements[wrong[0]].focus()
  }

  return (
    <form onSubmit={checkAndSubmit} noValidate>
      <Field label="아이디" name="username" autoComplete="username" invalid={invalid.includes('username')}
        hint="영문 소문자로 시작 · 영문 소문자 · 숫자 · 밑줄만 · 4~20자" />
      <Field label="비밀번호" name="password" type="password" autoComplete="new-password" invalid={invalid.includes('password')}
        hint="8~64자 · 영문 · 숫자 · 기호만" />
      <Field label="사원인증키" name="employee_key" type="password" autoComplete="off" />
      <SubmitArea label="가입" pending={pending} error={error} />
    </form>
  )
}
