import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Search, UserRoundSearch } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { service } from '@/shared/api'
import type { Chat, User } from '@/shared/api'
import { keys } from '@/shared/api/queryKeys'
import { Avatar } from '@/shared/ui/Avatar'
import { ChatRow } from '@/features/chats/ChatRow'

interface SearchResultsProps {
  query: string
  viewer: User
  selectedId?: string
  onOpen: (chatId: string) => void
}

export function SearchResults({ query, viewer, selectedId, onOpen }: SearchResultsProps) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const result = useQuery({ queryKey: keys.search(query), queryFn: () => service.search(query), enabled: Boolean(query) })
  const direct = useMutation({
    mutationFn: (userId: string) => service.openDirectChat(userId),
    onSuccess: (chat) => {
      client.setQueryData<Chat[]>(keys.chats, (current) => [chat, ...(current ?? []).filter((entry) => entry.id !== chat.id)])
      void client.invalidateQueries({ queryKey: keys.chats })
      void client.invalidateQueries({ queryKey: ['search'] })
      onOpen(chat.id)
    },
  })

  if (!query) return <div className="list-state"><UserRoundSearch size={25} /><p>{t('searchPeoplePrompt')}</p></div>
  if (result.isPending) return <div className="list-state" role="status">{t('loading')}</div>
  if (result.isError && !result.data) return <div className="list-state" role="alert"><p>{t('networkError')}</p><button className="secondary-button" onClick={() => void result.refetch()}>{t('retry')}</button></div>
  if (!result.data?.chats.length && !result.data?.users.length) {
    return <div className="list-state"><Search size={24} /><p>{t('noResults')}</p><small>{t('noResultsBody')}</small></div>
  }
  const people = result.data.users.filter((person) => !result.data.chats.some((chat) => chat.person.id === person.id))

  return (
    <div className="search-results">
      {direct.isError && <div role="alert" className="list-error">{t('chatOpenError')} <button onClick={() => direct.variables && direct.mutate(direct.variables)}>{t('retry')}</button></div>}
      {result.data.chats.length > 0 && <section aria-label={t('searchChats')}>
        <h2>{t('searchChats')}</h2>
        {result.data.chats.map((chat) => <ChatRow key={chat.id} chat={chat} viewer={viewer} active={selectedId === chat.id} onOpen={onOpen} />)}
      </section>}
      {people.length > 0 && <section aria-label={t('people')}>
        <h2>{t('people')}</h2>
        {people.map((person) => <button className="chat-row person-row" key={person.id} onClick={() => direct.mutate(person.id)} disabled={direct.isPending}>
          <Avatar person={person} size={45} />
          <span className="chat-row-text">
            <strong>{person.displayName}</strong>
            {direct.isPending && direct.variables === person.id && <small role="status">{t('openingChat')}</small>}
          </span>
        </button>)}
      </section>}
    </div>
  )
}
