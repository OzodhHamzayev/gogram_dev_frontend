import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MessageCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router-dom'
import { ApiError, service } from '@/shared/api'
import type { Chat } from '@/shared/api'
import { keys } from '@/shared/api/queryKeys'
import { Avatar } from '@/shared/ui/Avatar'
import { AccountLoadError, AccountPage } from '../auth/AccountPage'
import { accountError, useViewer } from '../auth/queries'

export function UserPage() {
  const { t } = useTranslation()
  const { username = '' } = useParams()
  const navigate = useNavigate()
  const client = useQueryClient()
  const { data: me } = useViewer()
  const profile = useQuery({ queryKey: keys.user(username), queryFn: () => service.getUser(username), retry: false })
  const direct = useMutation({
    mutationFn: (userId: string) => service.openDirectChat(userId),
    onSuccess: (chat) => {
      client.setQueryData<Chat[]>(keys.chats, (current) => [chat, ...(current ?? []).filter((entry) => entry.id !== chat.id)])
      void client.invalidateQueries({ queryKey: keys.chats })
      void client.invalidateQueries({ queryKey: ['search'] })
      navigate(`/chats/${encodeURIComponent(chat.id)}`)
    },
  })
  const person = profile.data
  const notFound = profile.error instanceof ApiError && profile.error.status === 404

  return (
    <AccountPage title={person?.displayName ?? t('account.profile')} description={person && `@${person.username}`}>
      {profile.isPending && <p role="status">{t('loading')}</p>}
      {!person && notFound && <div className="account-card"><p role="alert">{t('account.userNotFound')}</p></div>}
      {!person && profile.isError && !notFound && (
        <AccountLoadError message={accountError(profile.error, t, 'account.userLoadFailed')} retry={() => void profile.refetch()} />
      )}
      {person && (
        <section className="account-card account-profile-form" aria-labelledby="account-page-title">
          <div className="account-profile-photo">
            <Avatar person={person} size={80} />
            <p className="account-bio">{person.bio || t('account.noBio')}</p>
          </div>
          {direct.isError && <p role="alert" className="account-error">{t('chatOpenError')}</p>}
          {me?.id !== person.id && (
            <footer className="account-card-actions">
              <button type="button" className="primary-button" disabled={direct.isPending} onClick={() => direct.mutate(person.id)}>
                <MessageCircle size={17} aria-hidden="true" /> {t(direct.isPending ? 'openingChat' : 'account.writeMessage')}
              </button>
            </footer>
          )}
        </section>
      )}
    </AccountPage>
  )
}
