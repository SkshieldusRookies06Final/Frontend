// 로그인과 가입 폼이 같이 쓰는 조각.
import { AlertIcon, RetryIcon } from '../icons.jsx'

export function Field({ label, hint, invalid = false, ...input }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input required aria-invalid={invalid} {...input} />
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
          <span>{error.text}</span>
        </p>
      )}
      <button type="submit" className="primary" disabled={pending}>
        {pending ? '처리 중' : error?.retry ? <><RetryIcon />다시 시도</> : label}
      </button>
    </>
  )
}
