import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { service } from '@/shared/api'
import type { Chat, ConnectionStatus, Message, NotificationPreferences, User } from '@/shared/api'
import { keys } from '@/shared/api/queryKeys'
import { mergeIncomingMessage } from '@/features/messages/message-cache'

export interface MessageAlert { id: string; chatId: string; name: string; text: string }

function sortChats(chats: Chat[]) {
  return [...chats].sort((first, second) => (second.lastMessage?.createdAt ?? '').localeCompare(first.lastMessage?.createdAt ?? ''))
}

export function useLiveMessages(viewer: User, activeChatId: string | undefined) {
  const client = useQueryClient()
  const active = useRef(activeChatId)
  const [status, setStatus] = useState<ConnectionStatus>('connecting')
  const [alerts, setAlerts] = useState<MessageAlert[]>([])
  const [toast, setToast] = useState<MessageAlert | null>(null)
  const [hasUnread, setHasUnread] = useState(false)
  useQuery({ queryKey: keys.preferences, queryFn: () => service.getNotificationPreferences() })

  useLayoutEffect(() => { active.current = activeChatId }, [activeChatId])

  useEffect(() => {
    const seen = new Set<string>()
    return service.connect({
      onStatus: setStatus,
      onReconnect: () => {
        void client.invalidateQueries({ queryKey: keys.chats })
        if (active.current) void client.invalidateQueries({ queryKey: keys.messages(active.current) })
      },
      onEvent: (event) => {
        if (event.type === 'session.ended') {
          if (event.current) {
            client.removeQueries({ predicate: (query) => query.queryKey[0] !== keys.viewer[0] })
            client.setQueryData(keys.viewer, null)
          } else {
            void client.invalidateQueries({ queryKey: keys.sessions })
          }
          return
        }
        const message = event.message
        if (seen.has(message.id)) return
        if (seen.size >= 1000) {
          const oldest = seen.values().next().value
          if (oldest) seen.delete(oldest)
        }
        seen.add(message.id)
        const own = message.senderId === viewer.id
        const viewing = active.current === message.chatId
        const previous = client.getQueryData<Chat[]>(keys.chats)?.find((chat) => chat.id === message.chatId)
        const alreadyListed = previous?.lastMessage?.id === message.id
        const chat = event.chat ?? previous
        mergeIncomingMessage(client, message)
        if (chat) {
          const chatId = message.chatId
          const lastMessage = [previous?.lastMessage, chat.lastMessage].reduce<Message>((latest, candidate) =>
            candidate && Date.parse(candidate.createdAt) > Date.parse(latest.createdAt) ? candidate : latest, message,
          )
          const unreadCount = viewing ? 0 : own || alreadyListed
            ? (previous?.unreadCount ?? chat.unreadCount)
            : Math.max(chat.unreadCount, (previous?.unreadCount ?? 0) + 1)
          client.setQueryData<Chat[]>(keys.chats, (chats) => chats && sortChats([
            ...chats.filter((entry) => entry.id !== chatId),
            { ...chat, lastMessage, unreadCount },
          ]))
        }
        if (!previous) void client.invalidateQueries({ queryKey: keys.chats })
        void client.invalidateQueries({ queryKey: ['search'] })
        if (viewing && !own) {
          void service.markChatRead(message.chatId, message.id).catch(() => client.invalidateQueries({ queryKey: keys.chats }))
        }
        if (!viewing && !own && !alreadyListed && client.getQueryData<NotificationPreferences>(keys.preferences)?.inApp) {
          const alert = { id: message.id, chatId: message.chatId, name: chat?.person.displayName ?? '', text: message.text }
          setAlerts((current) => [alert, ...current].slice(0, 12))
          setToast(alert)
          setHasUnread(true)
        }
      },
    })
  }, [client, viewer.id])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 5900)
    return () => window.clearTimeout(timer)
  }, [toast])

  return { status, alerts, toast, dismissToast: () => setToast(null), hasUnread, seeAlerts: () => setHasUnread(false) }
}
