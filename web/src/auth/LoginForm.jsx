import { api } from '../api.js'
import { Field, SubmitArea } from './fields.jsx'
import { setToken } from './token.js'
import { useSubmit } from './useSubmit.js'

export default function LoginForm({ username, onDone }) {
  const { pending, error, submit } = useSubmit(async (values, form) => {
    try {
      const { access_token } = await api('POST', '/auth/login', values)
      setToken(access_token)
      onDone()
    } catch (err) {
      // 틀렸으면 아이디는 남기고 비밀번호만 비운다. 연결하지 못한 때에는 다시 시도하도록 그대로 둔다.
      if (err.status === 401) form.elements.password.value = ''
      throw err
    }
  })

  return (
    <form onSubmit={submit}>
      <Field label="아이디" name="username" autoComplete="username" defaultValue={username} />
      <Field label="비밀번호" name="password" type="password" autoComplete="current-password" />
      <SubmitArea label="로그인" pending={pending} error={error} />
    </form>
  )
}
