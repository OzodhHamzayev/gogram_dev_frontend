import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Eye, EyeOff, Globe, MailCheck, MessageCircle, Send } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { appMode, service } from '@/shared/api'
import { keys } from '@/shared/api/queryKeys'
import { languages } from '@/shared/i18n'
import { Avatar } from '@/shared/ui/Avatar'
import { BrandMark } from '@/shared/ui/Brand'
import { accountError, useViewer } from './queries'
import './account.css'

type Mode = 'signin' | 'register'
type Field = 'email' | 'password' | 'displayName'

const demoCredentials = { email: 'demo@minitelegram.app', password: 'demo1234' }

export function AuthPage({ mode }: { mode: Mode }) {
  return <AuthScreen key={mode} mode={mode} />
}

function AuthScreen({ mode }: { mode: Mode }) {
  const { t, i18n } = useTranslation()
  const client = useQueryClient()
  const navigate = useNavigate()
  const location = useLocation()
  const viewer = useViewer()
  const isRegistration = mode === 'register'
  const isDemo = appMode === 'demo'
  const requestedPath: unknown = location.state?.returnTo
  const returnTo =
    typeof requestedPath === 'string' &&
    /^\/(?:chats|settings|profile|sessions)(?:\/|\?|$)/.test(requestedPath) &&
    !requestedPath.includes('\\')
      ? requestedPath
      : '/chats'

  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [issues, setIssues] = useState<Partial<Record<Field, string>>>({})
  const [welcomedEmail, setWelcomedEmail] = useState<string | null>(null)

  const auth = useMutation({
    mutationFn: (values: { email: string; password: string; displayName: string }) =>
      isRegistration
        ? service.register(values)
        : service.signIn({ email: values.email, password: values.password }),
    onSuccess: async (result, values) => {
      await client.cancelQueries({ queryKey: keys.viewer })
      setPassword('')
      if (isRegistration && result.welcomeEmailSent === true) {
        setWelcomedEmail(values.email)
        client.setQueryData(keys.viewer, result.user)
      } else {
        client.setQueryData(keys.viewer, result.user)
        void navigate(returnTo, { replace: true })
      }
    },
  })

  const google = useMutation({ mutationFn: () => service.startGoogleOAuth(returnTo) })
  const busy = auth.isPending || google.isPending

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const values = { email: email.trim(), password, displayName: displayName.trim() }
    const nextIssues: Partial<Record<Field, string>> = {}

    if (isRegistration && (values.displayName.length < 2 || values.displayName.length > 60)) {
      nextIssues.displayName = 'account.invalidName'
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) nextIssues.email = 'account.invalidEmail'
    if (!password) nextIssues.password = 'account.requiredPassword'
    else if (isRegistration && password.length < 8) nextIssues.password = 'account.shortPassword'

    setIssues(nextIssues)
    auth.reset()
    google.reset()
    const firstIssue = Object.keys(nextIssues)[0]
    if (firstIssue) {
      const input = event.currentTarget.elements.namedItem(firstIssue)
      if (input instanceof HTMLInputElement) input.focus()
      return
    }
    auth.mutate(values)
  }

  function signInToDemo() {
    if (busy) return
    setIssues({})
    google.reset()
    auth.mutate({ ...demoCredentials, displayName: '' })
  }

  function changeField(field: Field, value: string, setter: (value: string) => void) {
    setter(value)
    if (issues[field]) setIssues((current) => ({ ...current, [field]: undefined }))
    if (auth.isError) auth.reset()
  }

  if (viewer.data && welcomedEmail === null) return <Navigate to={returnTo} replace />

  return (
    <main className="auth-layout">
      <section className="auth-panel">
        <header className="auth-panel-header">
          <div className="auth-brand">
            <BrandMark />
            <span>Mini Telegram</span>
          </div>
          <label className="auth-language">
            <Globe size={17} aria-hidden="true" />
            <select
              aria-label={t('account.language')}
              value={i18n.resolvedLanguage ?? 'uz'}
              onChange={(event) => void i18n.changeLanguage(event.currentTarget.value)}
            >
              {languages.map(({ id, label }) => <option key={id} value={id} lang={id}>{label}</option>)}
            </select>
          </label>
        </header>
        <div className="auth-form-wrap">
          {welcomedEmail !== null ? (
            <>
              <div className="account-welcome-icon"><MailCheck size={24} aria-hidden="true" /></div>
              <h1>{t('account.emailSent')}</h1>
              <p className="account-intro" role="status">{t('account.emailSentBody', { email: welcomedEmail })}</p>
              <Link className="primary-button auth-submit" to={returnTo} replace>
                {t('account.continue')} <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </>
          ) : (
            <>
              <h1>{t(isRegistration ? 'account.create' : 'account.welcome')}</h1>
              <p className="account-intro">{t(isRegistration ? 'account.registerPrompt' : 'account.signinPrompt')}</p>
              <form className="account-form" onSubmit={submit} noValidate>
                {isRegistration && (
                  <div className="account-field">
                    <label htmlFor="auth-name">{t('account.name')}</label>
                    <input
                      id="auth-name" name="displayName" autoComplete="name" required maxLength={60}
                      value={displayName} placeholder={t('account.namePlaceholder')} disabled={busy}
                      onChange={(event) => changeField('displayName', event.currentTarget.value, setDisplayName)}
                      aria-invalid={Boolean(issues.displayName)}
                      aria-describedby={issues.displayName ? 'auth-name-error' : undefined}
                    />
                    {issues.displayName && <p id="auth-name-error" className="account-error" role="alert">{t(issues.displayName)}</p>}
                  </div>
                )}
                <div className="account-field">
                  <label htmlFor="auth-email">{t('account.email')}</label>
                  <input
                    id="auth-email" type="email" name="email" autoComplete={isRegistration ? 'email' : 'username'} required maxLength={254}
                    placeholder="name@example.com" value={email} disabled={busy}
                    onChange={(event) => changeField('email', event.currentTarget.value, setEmail)}
                    aria-invalid={Boolean(issues.email)}
                    aria-describedby={issues.email ? 'auth-email-error' : undefined}
                  />
                  {issues.email && <p id="auth-email-error" className="account-error" role="alert">{t(issues.email)}</p>}
                </div>
                <div className="account-field">
                  <label htmlFor="auth-password">{t('account.password')}</label>
                  <div className="account-password">
                    <input
                      id="auth-password" name="password" type={passwordVisible ? 'text' : 'password'}
                      autoComplete={isRegistration ? 'new-password' : 'current-password'} required
                      placeholder="••••••••" value={password} disabled={busy}
                      onChange={(event) => changeField('password', event.currentTarget.value, setPassword)}
                      aria-invalid={Boolean(issues.password)}
                      aria-describedby={issues.password ? 'auth-password-error' : undefined}
                    />
                    <button
                      type="button" className="icon-button account-password-toggle"
                      onClick={() => setPasswordVisible((current) => !current)}
                      aria-label={t(passwordVisible ? 'account.hidePassword' : 'account.showPassword')}
                    >
                      {passwordVisible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                    </button>
                  </div>
                  {issues.password && <p id="auth-password-error" className="account-error" role="alert">{t(issues.password)}</p>}
                </div>
                {auth.isError && <p className="account-error" role="alert">{accountError(auth.error, t)}</p>}
                <button className="primary-button auth-submit" type="submit" disabled={busy}>
                  {t(auth.isPending
                    ? (isRegistration ? 'account.registering' : 'account.signingIn')
                    : (isRegistration ? 'account.register' : 'account.signin'))}
                  {!auth.isPending && <ArrowRight size={17} aria-hidden="true" />}
                </button>
              </form>
              <div className="auth-divider"><span>{t('account.or')}</span></div>
              <button
                className="secondary-button auth-google"
                type="button"
                onClick={() => {
                  auth.reset()
                  google.mutate()
                }}
                disabled={isDemo || busy}
                aria-describedby={isDemo ? 'google-unavailable' : undefined}
              >
                <span className="auth-google-icon" aria-hidden="true">G</span>
                {t(google.isPending ? 'account.googlePending' : 'account.google')}
              </button>
              {isDemo && <p id="google-unavailable" className="auth-google-note">{t('account.googleUnavailable')}</p>}
              {google.isError && <p className="account-error" role="alert">{accountError(google.error, t, 'account.googleError')}</p>}
              <p className="auth-account-link">
                {t(isRegistration ? 'account.haveAccount' : 'account.noAccount')}{' '}
                <Link to={isRegistration ? '/sign-in' : '/register'} state={location.state}>
                  {t(isRegistration ? 'account.signin' : 'account.register')}
                </Link>
              </p>
              {isDemo && !isRegistration && (
                <aside className="auth-demo">
                  <div>
                    <strong>{t('account.demoCredentials')}</strong>
                    <div>{demoCredentials.email} · {demoCredentials.password}</div>
                  </div>
                  <button type="button" className="secondary-button" disabled={busy} onClick={signInToDemo}>
                    {t('account.demoSignin')}
                  </button>
                </aside>
              )}
            </>
          )}
        </div>
      </section>
      <section className="auth-poster" aria-hidden="true">
        <div className="auth-poster-sparks"><Send size={31} strokeWidth={1.5} /></div>
        <div className="auth-poster-art">
          <div className="auth-poster-incoming">
            <Avatar person={{ displayName: 'Laylo Karimova', avatarUrl: '/avatars/laylo.webp' }} size={37} />
            <span>{t('account.posterIncoming')}</span>
          </div>
          <div className="auth-poster-outgoing"><span>{t('account.posterOutgoing')}</span><MessageCircle size={18} /></div>
        </div>
        <div className="auth-poster-copy">
          <p className="auth-poster-heading">{t('account.authPosterHeading')}</p>
          <p>{t('account.authPosterCaption')}</p>
        </div>
      </section>
    </main>
  )
}
