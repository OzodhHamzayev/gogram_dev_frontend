import { useTranslation } from 'react-i18next'
import type { Chat, User } from '@/shared/api'
import { Avatar } from '@/shared/ui/Avatar'

import { uzbekMonths } from '@/shared/i18n/dates'

function formatTimestamp(value: string, locale: string, yesterday: string) {
  const date = new Date(value)
  const today = new Date()
  const previousDay = new Date(today)
  previousDay.setDate(previousDay.getDate() - 1)

  if (date.toDateString() === today.toDateString()) return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date)
  if (date.toDateString() === previousDay.toDateString()) return yesterday
  if (locale === 'uz') return `${date.getDate()}-${uzbekMonths[date.getMonth()].slice(0, 3)}`
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(date)
}

export function ChatRow({ chat, viewer, active, onOpen }: { chat: Chat; viewer: User; active?: boolean; onOpen: (id: string) => void }) {
  const { person, lastMessage, unreadCount } = chat
  const { t, i18n } = useTranslation()
  return (
    <button className={`chat-row${active ? ' chat-row--active' : ''}`} aria-current={active ? 'page' : undefined} onClick={() => onOpen(chat.id)}>
      <Avatar person={person} size={47} />
      <span className="chat-row-text">
        <strong>{person.displayName}</strong>
        <span className="chat-row-preview">{lastMessage?.senderId === viewer.id && <b>{t('you')}: </b>}{lastMessage?.text ?? t('noMessages')}</span>
      </span>
      <span className="chat-row-meta">
        {lastMessage && <time dateTime={lastMessage.createdAt}>{formatTimestamp(lastMessage.createdAt, i18n.language, t('yesterday'))}</time>}
        {unreadCount > 0 && <span className="unread-badge" aria-label={t('unreadCount', { count: unreadCount })}>{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </span>
    </button>
  )
}
