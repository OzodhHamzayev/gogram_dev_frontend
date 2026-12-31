import { useMutation } from '@tanstack/react-query'
import { Globe, MessageCircle, Send } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Navigate, useLocation } from 'react-router-dom'
import { appMode, service } from '@/shared/api'
import { languages } from '@/shared/i18n'
import { Avatar } from '@/shared/ui/Avatar'
import { BrandMark } from '@/shared/ui/Brand'
import { OtpForm } from './OtpForm'
import { accountError, useViewer } from './queries'
import './account.css'

export function AuthPage() {
  const { t, i18n } = useTranslation()
  const location = useLocation()
  const viewer = useViewer()
  const isDemo = appMode === 'demo'
  const requestedPath: unknown = location.state?.returnTo
  const returnTo =
    typeof requestedPath === 'string' &&
    /^\/(?:chats|settings|profile|sessions)(?:\/|\?|$)/.test(requestedPath) &&
    !requestedPath.includes('\\')
      ? requestedPath
      : '/chats'

  const google = useMutation({ mutationFn: () => service.startGoogleOAuth(returnTo) })

  if (viewer.data) return <Navigate to={returnTo} replace />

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
          <h1>{t('account.welcome')}</h1>
          <p className="account-intro">{t('account.signinPrompt')}</p>
          <button
            className="secondary-button auth-google"
            type="button"
            onClick={() => google.mutate()}
            disabled={google.isPending}
            aria-describedby={isDemo ? 'google-demo-note' : undefined}
          >
            <span className="auth-google-icon" aria-hidden="true">G</span>
            {t(google.isPending ? 'account.googlePending' : 'account.google')}
          </button>
          {isDemo && <p id="google-demo-note" className="auth-google-note">{t('account.googleDemo')}</p>}
          {google.isError && <p className="account-error" role="alert">{accountError(google.error, t, 'account.googleError')}</p>}
          <p className="auth-divider">{t('account.or')}</p>
          <OtpForm />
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
