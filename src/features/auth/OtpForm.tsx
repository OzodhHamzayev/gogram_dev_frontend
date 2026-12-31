import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { appMode, service } from '@/shared/api'
import { keys } from '@/shared/api/queryKeys'
import { accountError } from './queries'

const resendDelay = 60

export function OtpForm() {
  const { t } = useTranslation()
  const client = useQueryClient()
  const emailInput = useRef<HTMLInputElement>(null)
  const [email, setEmail] = useState('')
  const [emailIssue, setEmailIssue] = useState(false)
  const [code, setCode] = useState('')
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [resendIn, setResendIn] = useState(0)

  const start = useMutation({
    mutationFn: (address: string) => service.startOtp(address),
    onSuccess: (_, address) => {
      setSentTo(address)
      setCode('')
      setResendIn(resendDelay)
      verify.reset()
    },
  })
  const verify = useMutation({
    mutationFn: (input: { email: string; code: string }) => service.verifyOtp(input.email, input.code),
    onSuccess: () => client.fetchQuery({ queryKey: keys.viewer, queryFn: () => service.getCurrentUser(), staleTime: 0 }),
  })

  useEffect(() => {
    if (resendIn <= 0) return
    const timer = window.setTimeout(() => setResendIn(resendIn - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [resendIn])

  function submitEmail(event: FormEvent) {
    event.preventDefault()
    if (!emailInput.current?.checkValidity()) {
      setEmailIssue(true)
      emailInput.current?.focus()
      return
    }
    start.mutate(email.trim())
  }

  if (sentTo === null) {
    return (
      <form className="auth-otp" onSubmit={submitEmail} noValidate>
        <div className="account-field">
          <label htmlFor="otp-email">{t('account.email')}</label>
          <input
            ref={emailInput} id="otp-email" type="email" autoComplete="email" value={email}
            disabled={start.isPending} required
            aria-invalid={emailIssue} aria-describedby={emailIssue ? 'otp-email-error' : undefined}
            onChange={(event) => {
              setEmail(event.currentTarget.value)
              setEmailIssue(false)
              start.reset()
            }}
          />
          {emailIssue && <p id="otp-email-error" className="account-error" role="alert">{t('account.invalidEmail')}</p>}
        </div>
        {start.isError && <p className="account-error" role="alert">{accountError(start.error, t)}</p>}
        <button className="primary-button" type="submit" disabled={start.isPending}>
          {t(start.isPending ? 'account.sendingCode' : 'account.sendCode')}
        </button>
      </form>
    )
  }

  const error = verify.error ?? start.error

  return (
    <form
      className="auth-otp"
      onSubmit={(event) => {
        event.preventDefault()
        verify.mutate({ email: sentTo, code })
      }}
      noValidate
    >
      <p className="auth-otp-sent" role="status">{t('account.codeSent', { email: sentTo })}</p>
      <div className="account-field">
        <label htmlFor="otp-code">{t('account.code')}</label>
        <input
          id="otp-code" className="auth-otp-code" inputMode="numeric" autoComplete="one-time-code" autoFocus
          value={code} disabled={verify.isPending} required
          aria-invalid={verify.isError} aria-describedby={error ? 'otp-code-error' : undefined}
          onChange={(event) => {
            setCode(event.currentTarget.value.replace(/\D/g, '').slice(0, 6))
            verify.reset()
          }}
        />
      </div>
      {appMode === 'demo' && <p className="auth-google-note">{t('account.codeDemo')}</p>}
      {error && <p id="otp-code-error" className="account-error" role="alert">{accountError(error, t)}</p>}
      <button className="primary-button" type="submit" disabled={code.length !== 6 || verify.isPending || start.isPending}>
        {t(verify.isPending ? 'account.verifyingCode' : 'account.verifyCode')}
      </button>
      <div className="auth-otp-actions">
        <button
          type="button" disabled={verify.isPending || start.isPending}
          onClick={() => {
            setSentTo(null)
            start.reset()
            verify.reset()
          }}
        >
          {t('account.changeEmail')}
        </button>
        <button type="button" disabled={resendIn > 0 || start.isPending || verify.isPending} onClick={() => start.mutate(sentTo)}>
          {resendIn > 0 ? t('account.resendIn', { seconds: resendIn }) : t('account.resendCode')}
        </button>
      </div>
    </form>
  )
}
