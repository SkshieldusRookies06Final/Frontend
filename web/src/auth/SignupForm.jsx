import { api } from '../api.js'
import { Field, SubmitArea } from './fields.jsx'
import { useSubmit } from './useSubmit.js'

export default function SignupForm({ onDone }) {
  const { pending, error, submit } = useSubmit(async (values) => {
    const { username } = await api('POST', '/auth/signup', values)
    onDone(username)
  })

  // 조건에 맞는지는 서버가 본다. 화면은 조건을 적어 두고, 서버가 준 말을 보인다.
  return (
    <form onSubmit={submit}>
      <Field label="아이디" name="username" autoComplete="username"
        hint="영문 소문자로 시작 · 영문 소문자 · 숫자 · 밑줄만 · 4~20자" />
      <Field label="비밀번호" name="password" type="password" autoComplete="new-password"
        hint="8~64자 · 영문 · 숫자 · 기호만" />
      <Field label="사원인증키" name="employee_key" type="password" autoComplete="off" />
      <SubmitArea label="가입" pending={pending} error={error} />
    </form>
  )
}
