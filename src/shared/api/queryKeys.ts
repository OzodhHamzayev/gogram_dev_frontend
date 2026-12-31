export const keys = {
  viewer: ['viewer'] as const,
  chats: ['chats'] as const,
  messages: (chatId: string) => ['messages', chatId] as const,
  search: (query: string) => ['search', query] as const,
  user: (username: string) => ['user', username] as const,
  preferences: ['notification-preferences'] as const,
  sessions: ['sessions'] as const,
}
