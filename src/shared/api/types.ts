export interface User {
  id: string;
  displayName: string;
  email?: string;
  avatarUrl?: string;
  online?: boolean;
}

export interface FoundUser extends User {
  username: string;
}

export interface UserProfile extends FoundUser {
  bio: string;
}

export interface Message {
  id: string;
  chatId: string;
  senderId: string;
  text: string;
  createdAt: string;
  clientId?: string;
}

export interface Chat {
  id: string;
  person: User;
  lastMessage: Message | null;
  unreadCount: number;
}

export interface MessagePage {
  messages: Message[];
  nextCursor: string | null;
}

export interface Session {
  id: string;
  device: string;
  lastActivity: string;
  current: boolean;
  location?: string;
}

export interface NotificationPreferences {
  inApp: boolean;
}

export interface SearchResult {
  chats: Chat[];
  users: FoundUser[];
}

export interface SendMessageInput {
  text: string;
  clientId: string;
}

export interface ProfileInput {
  displayName: string;
  photo?: File;
}

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'unavailable';

export type RealtimeEvent =
  | { type: 'message.created'; message: Message; chat?: Chat }
  | { type: 'session.ended'; sessionId: string; current: boolean };

export interface RealtimeHandlers {
  onEvent: (event: RealtimeEvent) => void;
  onReconnect: () => void;
  onStatus: (status: ConnectionStatus) => void;
}

export interface MessagingService {
  getCurrentUser(): Promise<User | null>;
  signOut(): Promise<void>;
  startGoogleOAuth(returnTo: string): Promise<void>;
  startOtp(email: string): Promise<void>;
  verifyOtp(email: string, code: string): Promise<void>;
  listChats(): Promise<Chat[]>;
  search(query: string): Promise<SearchResult>;
  getUser(username: string): Promise<UserProfile>;
  openDirectChat(userId: string): Promise<Chat>;
  listMessages(chatId: string, cursor?: string): Promise<MessagePage>;
  sendMessage(chatId: string, input: SendMessageInput): Promise<Message>;
  markChatRead(chatId: string, throughMessageId?: string): Promise<void>;
  updateProfile(input: ProfileInput): Promise<User>;
  getNotificationPreferences(): Promise<NotificationPreferences>;
  updateNotificationPreferences(preferences: NotificationPreferences): Promise<NotificationPreferences>;
  listSessions(): Promise<Session[]>;
  endSession(sessionId: string): Promise<void>;
  connect(handlers: RealtimeHandlers): () => void;
  simulateIncoming?(chatId: string): Promise<Message>;
}

export class ApiError extends Error {
  constructor(message: string, public readonly code?: string, public readonly status?: number) {
    super(message);
    this.name = 'ApiError';
  }
}
