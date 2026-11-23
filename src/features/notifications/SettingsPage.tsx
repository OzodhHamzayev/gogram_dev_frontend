import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, ChevronRight, Laptop, LogOut, Moon, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useTheme } from '@/app/theme'
import { service, type NotificationPreferences } from '@/shared/api'
import { keys } from '@/shared/api/queryKeys'
import { languages } from '@/shared/i18n'
import { AccountLoadError, AccountPage } from '../auth/AccountPage'
import { accountError, useSignOut } from '../auth/queries'

export function SettingsPage() {
  const { t, i18n } = useTranslation()
  const { theme, setTheme } = useTheme()
  const client = useQueryClient()
  const preferences = useQuery({
    queryKey: keys.preferences,
    queryFn: () => service.getNotificationPreferences(),
  })
  const save = useMutation({
    mutationFn: (values: NotificationPreferences) => service.updateNotificationPreferences(values),
    onSuccess: (values) => client.setQueryData(keys.preferences, values),
  })

  const signOut = useSignOut()
  const settings = preferences.data

  return (
    <AccountPage title={t('account.settings')}>
      <section className="account-card account-settings-card" aria-labelledby="appearance-heading">
        <h2 id="appearance-heading">{t('account.preferences')}</h2>
        <div className="account-setting-row">
          <label htmlFor="settings-language">{t('account.language')}</label>
          <select
            id="settings-language" className="account-select"
            value={i18n.resolvedLanguage ?? 'uz'} onChange={(event) => void i18n.changeLanguage(event.currentTarget.value)}
          >
            {languages.map(({ id, label }) => <option key={id} value={id} lang={id}>{label}</option>)}
          </select>
        </div>
        <div className="account-setting-row">
          <span id="theme-label">{t('account.theme')}</span>
          <div className="account-theme-options" role="radiogroup" aria-labelledby="theme-label">
            <label>
              <input type="radio" name="theme" value="light" checked={theme === 'light'} onChange={() => setTheme('light')} />
              <span><Sun size={16} aria-hidden="true" /> {t('account.light')}</span>
            </label>
            <label>
              <input type="radio" name="theme" value="dark" checked={theme === 'dark'} onChange={() => setTheme('dark')} />
              <span><Moon size={16} aria-hidden="true" /> {t('account.dark')}</span>
            </label>
          </div>
        </div>
      </section>
      <section className="account-card account-settings-card" aria-labelledby="notifications-heading">
        <h2 id="notifications-heading"><Bell size={19} aria-hidden="true" /> {t('account.notifications')}</h2>
        {preferences.isPending && <p className="account-muted" role="status">{t('account.loading')}</p>}
        {preferences.isError && !preferences.data && (
          <AccountLoadError message={accountError(preferences.error, t)} retry={() => void preferences.refetch()} />
        )}
        {settings && (
          <div className="account-setting-row">
            <div>
              <div id="in-app-label">{t('account.inAppNotifications')}</div>
              <p id="in-app-description">{t('account.notificationHint')}</p>
            </div>
            <button
              type="button" className="account-switch" role="switch"
              aria-checked={save.isPending ? save.variables.inApp : settings.inApp}
              aria-labelledby="in-app-label" aria-describedby="in-app-description"
              aria-busy={save.isPending} disabled={save.isPending}
              onClick={() => save.mutate({ inApp: !settings.inApp })}
            >
              <span aria-hidden="true" />
            </button>
          </div>
        )}
        {save.isError && <p className="account-error" role="alert">{accountError(save.error, t)}</p>}
      </section>
      <section className="account-card account-settings-card" aria-labelledby="security-heading">
        <h2 id="security-heading">{t('account.security')}</h2>
        <Link className="account-settings-action" to="/sessions">
          <Laptop size={19} aria-hidden="true" /> <span>{t('account.sessionTitle')}</span>
          <ChevronRight size={16} aria-hidden="true" />
        </Link>
        <button
          type="button" className="account-settings-action account-signout" disabled={signOut.isPending}
          onClick={() => signOut.mutate()}
        >
          <LogOut size={19} aria-hidden="true" />
          <span>{t(signOut.isPending ? 'account.signingOut' : 'account.signout')}</span>
        </button>
        {signOut.isError && <p className="account-error" role="alert">{accountError(signOut.error, t)}</p>}
      </section>
    </AccountPage>
  )
}
