// 로그인과 가입 폼이 같이 쓰는 조각.
import { AlertIcon } from '../icons.jsx'

export function Field({ label, hint, ...input }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input required placeholder={label} {...input} />
      {hint && <small>{hint}</small>}
    </label>
  )
}

export function SubmitArea({ label, pending, error }) {
  return (
    <>
      {error && (
        <p className="message error" role="alert">
          <AlertIcon />
          <span>
            {error.text}
            {error.retry && <button type="submit" className="link" disabled={pending}>다시 시도</button>}
          </span>
        </p>
      )}
      <button type="submit" className="primary" disabled={pending}>{pending ? '처리 중' : label}</button>
    </>
  )
}
