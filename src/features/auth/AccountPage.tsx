import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import './account.css'

export function AccountPage({ title, description, children, backTo = '/chats', backLabel }: {
  title: string
  description?: string
  backTo?: string
  backLabel?: string
  children: ReactNode
}) {
  const { t } = useTranslation()

  return (
    <main className="account-page" aria-labelledby="account-page-title">
      <div className="account-page-inner">
        <Link className="icon-button account-back" to={backTo} aria-label={backLabel ?? t('account.back')}>
          <ArrowLeft size={21} aria-hidden="true" />
        </Link>
        <header className="account-page-heading">
          <h1 id="account-page-title">{title}</h1>
          {description && <p>{description}</p>}
        </header>
        {children}
      </div>
    </main>
  )
}

export function AccountLoadError({ message, retry }: { message: string; retry: () => void }) {
  const { t } = useTranslation()

  return (
    <div className="account-card account-load-error">
      <p role="alert">{message}</p>
      <button className="secondary-button" type="button" onClick={retry}>{t('account.retry')}</button>
    </div>
  )
}
