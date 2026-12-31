import { startTransition, useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { MessageCircle, MessageSquareDashed, Search, SquarePen, X } from 'lucide-react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useViewer } from '@/features/auth/auth'
import { Conversation } from '@/features/messages/Conversation'
import { SearchResults } from '@/features/search/SearchResults'
import { service } from '@/shared/api'
import type { Chat } from '@/shared/api'
import { keys } from '@/shared/api/queryKeys'
import { ChatRow } from './ChatRow'

const searchDelay = 300

export function ChatsPage() {
  const { t } = useTranslation()
  const { chatId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const client = useQueryClient()
  const viewer = useViewer().data
  const chats = useQuery({ queryKey: keys.chats, queryFn: () => service.listChats() })
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const list = chats.data ?? []
  const selected = list.find((chat) => chat.id === chatId)
  const unreadChats = list.filter((chat) => chat.unreadCount > 0)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), searchDelay)
    return () => window.clearTimeout(timer)
  }, [query])

  useEffect(() => {
    if (location.state?.focusSearch) {
      document.getElementById('chat-search')?.focus()
    }
  }, [location.key, location.state])

  const selectedUnread = selected?.unreadCount
  const throughMessageId = selected?.lastMessage?.id
  useEffect(() => {
    if (!chatId || !selectedUnread) return
    let active = true
    void service.markChatRead(chatId, throughMessageId).then(() => {
      if (!active) return
      client.setQueryData<Chat[]>(keys.chats, (current) => current?.map((chat) =>
        chat.id === chatId && chat.lastMessage?.id === throughMessageId ? { ...chat, unreadCount: 0 } : chat,
      ))
      void client.invalidateQueries({ queryKey: ['search'] })
    }).catch(() => {
      if (active) void client.invalidateQueries({ queryKey: keys.chats })
    })
    return () => { active = false }
  }, [chatId, selectedUnread, throughMessageId, client])

  function openChat(id: string) {
    startTransition(() => {
      setSearching(false)
      setQuery('')
      navigate(`/chats/${encodeURIComponent(id)}`)
    })
  }

  function beginSearch() {
    setSearching(true)
    document.getElementById('chat-search')?.focus()
  }

  function resetSearch() {
    setQuery('')
    setSearching(false)
  }

  if (!viewer) return null

  return (
    <div className={`chat-layout${chatId ? ' chat-layout--selected' : ''}`}>
      <aside className="chat-list" aria-label={t('chats')}>
        <div className="chat-list-tools">
          <div className="chat-list-heading">
            <h1>{t('chats')}</h1>
            <button className="icon-button new-chat" aria-label={t('newChat')} title={t('newChat')} onClick={beginSearch}><SquarePen size={19} strokeWidth={1.9} /></button>
          </div>
          <div className="chat-search">
            <Search size={17} strokeWidth={1.8} aria-hidden="true" />
            <input id="chat-search" type="search" autoComplete="off" placeholder={t('searchPlaceholder')} aria-label={t('searchPlaceholder')} value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Escape') resetSearch() }} />
            {searching || query
              ? <button className="search-clear" aria-label={t('clearSearch')} onClick={resetSearch}><X size={15} /></button>
              : <kbd aria-hidden="true">{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd>}
          </div>
          {!searching && !query && <div className="chat-filters" role="group" aria-label={t('latest')}>
            <button type="button" aria-pressed={!unreadOnly} onClick={() => setUnreadOnly(false)}>{t('allChats')}</button>
            <button type="button" aria-pressed={unreadOnly} onClick={() => setUnreadOnly(true)}>{t('unread')}{unreadChats.length > 0 && <span>{unreadChats.length}</span>}</button>
          </div>}
        </div>
        <div className="chat-list-scroll">
          {searching || query ? <SearchResults query={debouncedQuery} viewer={viewer} selectedId={chatId} onOpen={openChat} />
            : chats.isPending ? <div role="status" aria-label={t('loading')} className="chat-skeletons">{[0, 1, 2, 3, 4].map((item) => <div className="chat-skeleton" aria-hidden="true" key={item}><i /><span><b /><b /></span></div>)}</div>
            : chats.isError && !chats.data ? <div className="list-state" role="alert"><p>{t('networkError')}</p><button className="secondary-button" onClick={() => void chats.refetch()}>{t('retry')}</button></div>
            : !list.length ? <div className="list-state"><MessageSquareDashed size={25} /><p>{t('emptyChats')}</p><small>{t('emptyChatsBody')}</small><button className="secondary-button" onClick={beginSearch}>{t('newChat')}</button></div>
            : unreadOnly && !unreadChats.length ? <div className="list-state"><p>{t('emptyUnread')}</p></div>
            : (unreadOnly ? unreadChats : list).map((chat) => <ChatRow key={chat.id} chat={chat} viewer={viewer} active={chatId === chat.id} onOpen={openChat} />)}
        </div>
      </aside>
      <main className="conversation-pane">
        {selected ? <Conversation key={selected.id} chat={selected} viewer={viewer} onBack={() => navigate('/chats')} />
          : chatId && chats.isPending ? <div className="pane-empty" role="status">{t('loading')}</div>
          : <div className="pane-empty">
            <div className="empty-icon"><MessageCircle size={32} strokeWidth={1.65} aria-hidden="true" /></div>
            <h2>{chatId && chats.isError ? t('networkError') : t('selectChatTitle')}</h2>
            <p>{t('selectChatBody')}</p>
            {chatId && <button className="secondary-button" onClick={() => navigate('/chats')}>{t('chats')}</button>}
          </div>}
      </main>
    </div>
  )
}
