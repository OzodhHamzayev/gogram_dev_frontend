import type { QueryClient } from '@tanstack/react-query';
import type { Chat, Message } from '@/shared/api';
import { keys } from '@/shared/api/queryKeys';

export const liveMessageKey = (chatId: string) => ['live-messages', chatId] as const;

export function mergeIncomingMessage(queryClient: QueryClient, message: Message) {
  // Keep arrivals separate from REST pages so a pending page request cannot replace them.
  queryClient.setQueryData<Message[]>(liveMessageKey(message.chatId), (current = []) =>
    current.some((entry) => entry.id === message.id) ? current : [...current, message],
  );
}

export function updateSentPreview(queryClient: QueryClient, message: Message) {
  queryClient.setQueryData<Chat[]>(keys.chats, (chats) => chats?.map((chat) => {
    if (chat.id !== message.chatId) return chat;
    if (chat.lastMessage && Date.parse(chat.lastMessage.createdAt) > Date.parse(message.createdAt)) return chat;
    return { ...chat, lastMessage: message };
  }).sort((left, right) => {
    const leftTime = left.lastMessage ? Date.parse(left.lastMessage.createdAt) : 0;
    const rightTime = right.lastMessage ? Date.parse(right.lastMessage.createdAt) : 0;
    return rightTime - leftTime;
  }));
}
