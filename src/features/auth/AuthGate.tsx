import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { BrandMark } from '@/shared/ui/Brand'
import { accountError, useViewer } from './queries'
import './account.css'

export function AuthGate({ children }: { children?: ReactNode }) {
  const viewer = useViewer()
  const location = useLocation()
  const { t } = useTranslation()

  if (viewer.isPending) {
    return (
      <main className="account-gate" role="status">
        <BrandMark />
        {t('account.loading')}
      </main>
    )
  }

  if (viewer.isError && !viewer.data) {
    return (
      <main className="account-gate">
        <BrandMark />
        <p role="alert">{accountError(viewer.error, t, 'account.sessionError')}</p>
        <button className="primary-button" type="button" onClick={() => void viewer.refetch()}>
          {t('account.retry')}
        </button>
      </main>
    )
  }

  if (!viewer.data) {
    return <Navigate to="/sign-in" state={{ returnTo: location.pathname + location.search }} replace />
  }

  return children ?? <Outlet />
}
