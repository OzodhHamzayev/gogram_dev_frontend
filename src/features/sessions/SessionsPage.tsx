import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Laptop, ShieldCheck, Smartphone } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { service, type Session } from '@/shared/api'
import { keys } from '@/shared/api/queryKeys'
import { AccountLoadError, AccountPage } from '../auth/AccountPage'
import { accountError } from '../auth/queries'

export function SessionsPage() {
  const { t, i18n } = useTranslation()
  const client = useQueryClient()
  const [selected, setSelected] = useState<Session | null>(null)
  const sessionButton = useRef<HTMLButtonElement | null>(null)
  const successStatus = useRef<HTMLParagraphElement>(null)
  const list = useQuery({ queryKey: keys.sessions, queryFn: () => service.listSessions() })
  const end = useMutation({
    mutationFn: (id: string) => service.endSession(id),
    onSuccess: async (_, id) => {
      await client.cancelQueries({ queryKey: keys.sessions })
      client.setQueryData<Session[]>(keys.sessions, (sessions) => sessions?.filter((session) => session.id !== id))
      setSelected(null)
      void client.invalidateQueries({ queryKey: keys.sessions })
      requestAnimationFrame(() => successStatus.current?.focus())
    },
  })

  function closeConfirmation() {
    if (end.isPending) return
    setSelected(null)
    requestAnimationFrame(() => sessionButton.current?.focus())
  }

  const formatTime = new Intl.DateTimeFormat(i18n.resolvedLanguage || 'uz', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
  const sessions = [...(list.data ?? [])].sort((a, b) =>
    Number(b.current) - Number(a.current) || Date.parse(b.lastActivity) - Date.parse(a.lastActivity),
  )

  return (
    <AccountPage
      title={t('account.sessionTitle')} description={t('account.sessionDescription')}
      backTo="/settings" backLabel={t('account.backToSettings')}
    >
      {list.isPending && <p className="account-card account-muted" role="status">{t('account.loading')}</p>}
      {list.isError && !list.data && (
        <AccountLoadError message={accountError(list.error, t)} retry={() => void list.refetch()} />
      )}
      {list.isSuccess && sessions.length === 0 && <p className="account-card account-muted">{t('account.noSessions')}</p>}
      {sessions.length > 0 && (
        <ul className="account-card account-sessions">
          {sessions.map((session) => {
            const Icon = /android|iphone|ipad|mobile/i.test(session.device) ? Smartphone : Laptop
            const activity = new Date(session.lastActivity)

            return (
              <li className="account-session" key={session.id}>
                <div className="account-session-icon"><Icon size={22} aria-hidden="true" /></div>
                <div className="account-session-details">
                  <p className="account-session-device">
                    {session.device}
                    {session.current && (
                      <span className="account-current-device"><ShieldCheck size={14} aria-hidden="true" /> {t('account.currentDevice')}</span>
                    )}
                  </p>
                  <p>
                    {session.location && <>{session.location} · </>}
                    {Number.isNaN(activity.getTime())
                      ? t('account.unknownActivity')
                      : t('account.lastActive', { date: formatTime.format(activity) })}
                  </p>
                </div>
                {!session.current && (
                  <button
                    type="button" className="secondary-button account-session-end"
                    aria-label={t('account.endDevice', { device: session.device })}
                    onClick={(event) => {
                      end.reset()
                      sessionButton.current = event.currentTarget
                      setSelected(session)
                    }}
                  >
                    {t('account.end')}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {end.isSuccess && (
        <p className="account-success" ref={successStatus} tabIndex={-1} role="status">{t('account.sessionEnded')}</p>
      )}
      {selected && (
        <ConfirmSession
          session={selected} pending={end.isPending} error={end.isError ? accountError(end.error, t) : undefined}
          close={closeConfirmation}
          confirm={() => {
            if (!end.isPending) end.mutate(selected.id)
          }}
        />
      )}
    </AccountPage>
  )
}

function ConfirmSession({ session, pending, error, close, confirm }: {
  session: Session
  pending: boolean
  error?: string
  close: () => void
  confirm: () => void
}) {
  const { t } = useTranslation()
  const dialog = useRef<HTMLDialogElement>(null)
  const cancelButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const element = dialog.current
    if (element && !element.open) {
      element.showModal()
      cancelButton.current?.focus()
    }
    return () => element?.close()
  }, [])

  return (
    <dialog
      className="account-dialog" ref={dialog} aria-labelledby="confirm-session-title" aria-describedby="confirm-session-description"
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
    >
      <h2 id="confirm-session-title">{t('account.confirmEnd')}</h2>
      <p id="confirm-session-description">{t('account.confirmEndDescription', { device: session.device })}</p>
      {error && <p className="account-error" role="alert">{error}</p>}
      <footer className="account-card-actions">
        <button ref={cancelButton} className="secondary-button" type="button" disabled={pending} onClick={close}>{t('account.cancel')}</button>
        <button className="primary-button account-danger-button" type="button" onClick={confirm} disabled={pending}>
          {t(pending ? 'account.ending' : 'account.end')}
        </button>
      </footer>
    </dialog>
  )
}
