import { demoUser, makeSessions, makeThreads, people } from './demo-fixtures';
import { ApiError } from './types';
import type {
  Chat,
  Message,
  MessagingService,
  NotificationPreferences,
  RealtimeEvent,
  Session,
  UserProfile,
  User,
} from './types';

interface Thread {
  personId: string;
  messages: Message[];
  unreadIds: string[];
}

interface DemoAccount {
  user: User;
  threads: Map<string, Thread>;
  sessions: Session[];
  preferences: NotificationPreferences;
}

const sessionKey = 'mini-telegram.demo.signed-in';
const demoOtpCode = '123456';
const notificationsKey = 'mini-telegram.demo.in-app-notifications';
const accounts = new Map<string, DemoAccount>();
const listeners = new Set<(event: RealtimeEvent) => void>();
let signedInId: string | null | undefined;

function readStorage(type: 'sessionStorage' | 'localStorage', key: string): string | null {
  try {
    return window[type].getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(type: 'sessionStorage' | 'localStorage', key: string, value: string | null): void {
  try {
    if (value === null) window[type].removeItem(key);
    else window[type].setItem(key, value);
  } catch {
    // The in-memory demo remains usable with browser storage disabled.
  }
}

function seededAccount(): DemoAccount {
  let account = accounts.get(demoUser.id);
  if (account) return account;
  account = {
    user: { ...demoUser },
    threads: new Map(makeThreads().map((thread) => [`chat-${thread.personId}`, thread])),
    sessions: makeSessions(true),
    preferences: { inApp: readStorage('localStorage', notificationsKey) !== 'off' },
  };
  accounts.set(demoUser.id, account);
  return account;
}

function currentAccount(): DemoAccount | null {
  if (signedInId === undefined) {
    signedInId = readStorage('sessionStorage', sessionKey) === 'active' ? demoUser.id : null;
  }
  if (signedInId === demoUser.id) return seededAccount();
  return signedInId ? accounts.get(signedInId) ?? null : null;
}

function setSignedIn(id: string | null) {
  signedInId = id;
  writeStorage('sessionStorage', sessionKey, id === demoUser.id ? 'active' : null);
}

function requireAccount(): DemoAccount {
  const account = currentAccount();
  if (!account) throw new ApiError('Please sign in to continue.', 'UNAUTHENTICATED', 401);
  return account;
}

function assertOnline() {
  if (!navigator.onLine) throw new ApiError('The network is offline.', 'NETWORK_ERROR');
}

async function waitForDemo() {
  await new Promise<void>((resolve) => window.setTimeout(resolve, 140));
  assertOnline();
}

async function waitForAccount(): Promise<DemoAccount> {
  const account = requireAccount();
  await waitForDemo();
  if (currentAccount() !== account) throw new ApiError('Please sign in to continue.', 'UNAUTHENTICATED', 401);
  return account;
}

function hex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function makeId(): string {
  return hex(crypto.getRandomValues(new Uint8Array(16)));
}

function personById(personId: string): UserProfile {
  const person = people.find((candidate) => candidate.id === personId);
  if (!person) throw new ApiError('This person could not be found.', 'NOT_FOUND', 404);
  return person;
}

function threadById(account: DemoAccount, chatId: string): Thread {
  const thread = account.threads.get(chatId);
  if (!thread) throw new ApiError('This chat could not be found.', 'NOT_FOUND', 404);
  return thread;
}

function chatFromThread(chatId: string, thread: Thread): Chat {
  const latest = thread.messages.at(-1);
  return {
    id: chatId,
    person: { ...personById(thread.personId) },
    lastMessage: latest ? { ...latest } : null,
    unreadCount: thread.unreadIds.length,
  };
}

function chatsFor(account: DemoAccount): Chat[] {
  return Array.from(account.threads, ([chatId, thread]) => chatFromThread(chatId, thread)).sort((a, b) => {
    const first = a.lastMessage?.createdAt ?? '';
    const second = b.lastMessage?.createdAt ?? '';
    return second.localeCompare(first);
  });
}

function fire(event: RealtimeEvent) {
  if (navigator.onLine) listeners.forEach((listener) => listener(event));
}

function appendMessage(thread: Thread, chatId: string, senderId: string, text: string, clientId?: string): Message {
  const latest = thread.messages.at(-1);
  const timestamp = latest ? Math.max(Date.now(), Date.parse(latest.createdAt) + 1000) : Date.now();
  const message: Message = { id: makeId(), chatId, senderId, text, createdAt: new Date(timestamp).toISOString(), clientId };
  thread.messages.push(message);
  return message;
}

const replies: Record<string, string> = {
  laylo: 'Xabaringizni oldim. Rahmat, tez orada yozaman! 😊',
  aziz: 'Yaxshi, unda yana gaplashamiz!',
  madina: 'Rahmat! Xabaringizni ko‘rdim. ✨',
  jasur: 'Bo‘ldi, keyinroq yozaman.',
  nilufar: 'Rahmat, buni ko‘rib chiqaman!',
  sardor: 'Mayli, keyin yana bog‘lanaman.',
  kamila: 'Xabaringizni oldim. Rahmat! 😊',
  dilshod: 'Salom! Yozganingiz uchun rahmat.',
};

function incomingMessage(thread: Thread, chatId: string): Message {
  const text = replies[thread.personId] ?? 'Xabaringizni oldim!';
  const message = appendMessage(thread, chatId, thread.personId, text);
  thread.unreadIds.push(message.id);
  fire({ type: 'message.created', message: { ...message }, chat: chatFromThread(chatId, thread) });
  return { ...message };
}

export const demoService: MessagingService = {
  async getCurrentUser() {
    const account = currentAccount();
    return account ? { ...account.user } : null;
  },
  async signOut() {
    setSignedIn(null);
  },
  async startGoogleOAuth(returnTo) {
    // Simulates the Google redirect round trip by signing in to the seeded account.
    await waitForDemo();
    setSignedIn(seededAccount().user.id);
    window.location.assign(returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : '/');
  },
  async startOtp() {
    await waitForDemo();
  },
  async verifyOtp(_email, code) {
    await waitForDemo();
    if (code !== demoOtpCode) throw new ApiError('The code is invalid or expired.', 'INVALID_CODE', 401);
    setSignedIn(seededAccount().user.id);
  },
  async listChats() {
    return chatsFor(await waitForAccount());
  },
  async search(query) {
    const account = await waitForAccount();
    const term = query.trim().toLowerCase();
    if (!term) return { chats: [], users: [] };
    const chats = chatsFor(account).filter((chat) => (
      chat.person.displayName.toLowerCase().includes(term)
      || chat.lastMessage?.text.toLowerCase().includes(term)
    ));
    const users = people.filter((person) => person.displayName.toLowerCase().includes(term));
    return { chats, users: users.map((person) => ({ ...person })) };
  },
  async getUser(username) {
    await waitForAccount();
    return { ...personById(username) };
  },
  async openDirectChat(userId) {
    const account = await waitForAccount();
    personById(userId);
    const chatId = `chat-${userId}`;
    const thread = account.threads.get(chatId) ?? { personId: userId, messages: [], unreadIds: [] };
    account.threads.set(chatId, thread);
    return chatFromThread(chatId, thread);
  },
  async listMessages(chatId, cursor) {
    const { messages } = threadById(await waitForAccount(), chatId);
    const end = cursor ? messages.findIndex(({ id }) => id === cursor) : messages.length;
    if (end < 0) throw new ApiError('The history cursor is invalid.', 'INVALID_CURSOR', 400);
    const start = Math.max(0, end - (cursor ? 12 : 6));
    return { messages: messages.slice(start, end).map((message) => ({ ...message })), nextCursor: start > 0 ? messages[start].id : null };
  },
  async sendMessage(chatId, { text, clientId }) {
    const account = await waitForAccount();
    const thread = threadById(account, chatId);
    const trimmed = text.trim();
    if (!trimmed) throw new ApiError('Enter a message to send.', 'EMPTY_MESSAGE', 400);
    const sent = thread.messages.find((message) => message.clientId === clientId && message.senderId === account.user.id);
    if (sent) return { ...sent };
    const message = appendMessage(thread, chatId, account.user.id, trimmed, clientId);
    window.setTimeout(() => {
      if (currentAccount()?.user.id === account.user.id) incomingMessage(thread, chatId);
    }, 2200);
    return { ...message };
  },
  async markChatRead(chatId, throughMessageId) {
    assertOnline();
    const thread = threadById(requireAccount(), chatId);
    if (!throughMessageId) {
      thread.unreadIds = [];
      return;
    }
    const through = thread.messages.findIndex(({ id }) => id === throughMessageId);
    if (through < 0) return;
    const readIds = new Set(thread.messages.slice(0, through + 1).map(({ id }) => id));
    thread.unreadIds = thread.unreadIds.filter((id) => !readIds.has(id));
  },
  async updateProfile({ displayName, photo }) {
    const account = await waitForAccount();
    const previousAvatar = account.user.avatarUrl;
    const avatarUrl = photo ? URL.createObjectURL(photo) : previousAvatar;
    if (photo && previousAvatar?.startsWith('blob:')) URL.revokeObjectURL(previousAvatar);
    account.user = { ...account.user, displayName: displayName.trim(), avatarUrl };
    return { ...account.user };
  },
  async getNotificationPreferences() {
    return { ...requireAccount().preferences };
  },
  async updateNotificationPreferences(preferences) {
    const account = await waitForAccount();
    account.preferences = { ...preferences };
    if (account.user.id === demoUser.id) {
      writeStorage('localStorage', notificationsKey, preferences.inApp ? 'on' : 'off');
    }
    return { ...account.preferences };
  },
  async listSessions() {
    const account = await waitForAccount();
    return account.sessions.map((session) => ({ ...session }));
  },
  async endSession(sessionId) {
    const account = await waitForAccount();
    if (account.sessions.some((session) => session.id === sessionId && session.current)) {
      throw new ApiError('Use sign-out to end your current session.', 'CURRENT_SESSION', 400);
    }
    const remaining = account.sessions.filter((session) => session.id !== sessionId);
    if (remaining.length === account.sessions.length) return;
    account.sessions = remaining;
    fire({ type: 'session.ended', sessionId, current: false });
  },
  connect({ onEvent, onReconnect, onStatus }) {
    const connected = () => {
      onStatus('connected');
      onReconnect();
    };
    const disconnected = () => onStatus('disconnected');
    onStatus(navigator.onLine ? 'connected' : 'disconnected');
    listeners.add(onEvent);
    window.addEventListener('online', connected);
    window.addEventListener('offline', disconnected);
    return () => {
      listeners.delete(onEvent);
      window.removeEventListener('online', connected);
      window.removeEventListener('offline', disconnected);
    };
  },
  async simulateIncoming(chatId) {
    return incomingMessage(threadById(await waitForAccount(), chatId), chatId);
  },
};
