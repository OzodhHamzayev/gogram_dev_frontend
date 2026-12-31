import { ApiError } from './types';
import type {
  Chat,
  Message,
  MessagingService,
  RealtimeEvent,
  RealtimeHandlers,
  User,
} from './types';

function parseUrl(value: string, base?: string): URL | null {
  try {
    return new URL(value, base);
  } catch {
    return null;
  }
}

function apiUrl(path: string): URL {
  const base = import.meta.env.VITE_API_BASE_URL?.trim();
  const url = base ? parseUrl(base, window.location.origin) : null;
  if (url && ['https:', 'http:'].includes(url.protocol) && !url.search && !url.hash && !url.username && !url.password) {
    const [pathname, query] = path.split('?');
    url.pathname = `${url.pathname.replace(/\/+$/, '')}${pathname}`;
    url.search = query ?? '';
    return url;
  }
  throw new ApiError('The REST service is unavailable.', 'API_UNAVAILABLE');
}

function errorFields(value: unknown): { code?: string; message?: string } {
  if (typeof value !== 'object' || value === null) return {};
  const { code, message } = value as Record<string, unknown>;
  return {
    code: typeof code === 'string' ? code : undefined,
    message: typeof message === 'string' ? message : undefined,
  };
}

async function request<T>(path: string, method = 'GET', input?: object): Promise<T> {
  const url = apiUrl(path);
  const headers = new Headers({ Accept: 'application/json' });
  let body: BodyInit | undefined;
  if (input instanceof FormData) {
    body = input;
  } else if (input) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(input);
  }

  let response: Response;
  try {
    response = await fetch(url, { method, credentials: 'include', headers, body });
  } catch {
    throw new ApiError('Could not reach the server.', 'NETWORK_ERROR');
  }

  if (!response.ok) {
    const details = errorFields(await response.json().catch(() => null));
    const code = details.code || (response.status === 401 ? 'UNAUTHENTICATED' : undefined);
    throw new ApiError(details.message || `Request failed (${response.status}).`, code, response.status);
  }
  if (response.status === 204) return undefined as T;
  try {
    return await response.json() as T;
  } catch {
    throw new ApiError('The server returned an invalid response.', 'INVALID_RESPONSE', response.status);
  }
}

function threadPath(chatId: string): string {
  return `/chats/${encodeURIComponent(chatId)}`;
}

async function startGoogleOAuth(returnTo: string): Promise<void> {
  const returnUrl = parseUrl(returnTo, window.location.origin);
  const safeReturn = returnUrl?.origin === window.location.origin
    ? `${returnUrl.pathname}${returnUrl.search}${returnUrl.hash}`
    : '/';
  try {
    const result = await request<{ authorizationUrl?: string }>('/auth/google/start', 'POST', { returnTo: safeReturn });
    if (typeof result?.authorizationUrl === 'string' && result.authorizationUrl.length > 0) {
      const apiOrigin = apiUrl('/').origin;
      const authUrl = parseUrl(result.authorizationUrl, apiOrigin);
      if (authUrl && !authUrl.username && !authUrl.password && (authUrl.origin === apiOrigin || authUrl.origin === 'https://accounts.google.com')) {
        window.location.assign(authUrl.href);
        return;
      }
    }
  } catch (error) {
    if (!(error instanceof ApiError && [404, 501].includes(error.status ?? 0))) throw error;
  }
  throw new ApiError('Google sign-in is unavailable.', 'GOOGLE_UNAVAILABLE');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isMessage(value: unknown): value is Message {
  return isRecord(value)
    && ['id', 'chatId', 'senderId', 'text'].every((key) => typeof value[key] === 'string')
    && typeof value.createdAt === 'string' && Number.isFinite(Date.parse(value.createdAt))
    && (value.clientId === undefined || typeof value.clientId === 'string');
}

function isChat(value: unknown): value is Chat {
  return isRecord(value) && typeof value.id === 'string' && typeof value.unreadCount === 'number' && Number.isSafeInteger(value.unreadCount) && value.unreadCount >= 0
    && isRecord(value.person) && typeof value.person.id === 'string' && typeof value.person.displayName === 'string'
    && (value.lastMessage === null || isMessage(value.lastMessage));
}

function parseRealtimeEvent(payload: unknown): RealtimeEvent | undefined {
  if (typeof payload !== 'string') return undefined;
  let event: unknown;
  try {
    event = JSON.parse(payload);
  } catch {
    return undefined;
  }
  if (!isRecord(event)) return undefined;
  if (event.type === 'session.ended' && typeof event.sessionId === 'string' && typeof event.current === 'boolean') {
    return { type: event.type, sessionId: event.sessionId, current: event.current };
  }
  if (event.type === 'message.created' && isMessage(event.message)) {
    return {
      type: event.type,
      message: event.message,
      chat: isChat(event.chat) && event.chat.id === event.message.chatId ? event.chat : undefined,
    };
  }
  return undefined;
}

function connect(handlers: RealtimeHandlers): () => void {
  const configured = import.meta.env.VITE_WS_URL?.trim();
  const url = configured ? parseUrl(configured) : null;
  if (!url || !['ws:', 'wss:'].includes(url.protocol) || url.username || url.password || url.hash) {
    handlers.onStatus('unavailable');
    return () => undefined;
  }

  const socketUrl = url.href;
  let disposed = false;
  let refreshOnOpen = false;
  let reconnectTimer: number | undefined;
  let socket: WebSocket | undefined;
  let reconnectDelay = 1000;

  const scheduleReconnect = () => {
    if (disposed) return;
    handlers.onStatus('disconnected');
    refreshOnOpen = true;
    reconnectTimer = window.setTimeout(openSocket, reconnectDelay);
    reconnectDelay = Math.min(reconnectDelay * 2, 30_000);
  };

  function openSocket() {
    if (disposed) return;
    handlers.onStatus('connecting');
    try {
      socket = new WebSocket(socketUrl);
    } catch {
      scheduleReconnect();
      return;
    }
    socket.addEventListener('open', () => {
      if (disposed) return;
      handlers.onStatus('connected');
      reconnectDelay = 1000;
      if (refreshOnOpen) {
        refreshOnOpen = false;
        handlers.onReconnect();
      }
    });
    socket.addEventListener('message', (incoming: MessageEvent<unknown>) => {
      if (disposed) return;
      const event = parseRealtimeEvent(incoming.data);
      if (event) handlers.onEvent(event);
    });
    socket.addEventListener('close', scheduleReconnect);
  }

  openSocket();
  return () => {
    disposed = true;
    window.clearTimeout(reconnectTimer);
    if (socket && socket.readyState < WebSocket.CLOSING) socket.close();
  };
}

export const apiService: MessagingService = {
  async getCurrentUser() {
    try {
      return await request<User>('/auth/me');
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    }
  },
  signOut: () => request('/auth/logout', 'POST'),
  startGoogleOAuth,
  startOtp: (email) => request('/auth/otp/start', 'POST', { email }),
  verifyOtp: (email, code) => request('/auth/otp/verify', 'POST', { email, code }),
  listChats: () => request('/chats'),
  search: async (query) => {
    const found = await request<{ id: string; name: string; username: string }[]>(`/users?${new URLSearchParams({ search: query })}`);
    return { chats: [], users: found.map(({ id, name, username }) => ({ id, displayName: name || username, username })) };
  },
  getUser: async (username) => {
    const found = await request<{ id: string; name: string; username: string; bio: string }>(`/users/${encodeURIComponent(username)}`);
    return { id: found.id, displayName: found.name || found.username, username: found.username, bio: found.bio };
  },
  openDirectChat: (userId) => request('/chats/direct', 'POST', { userId }),
  listMessages: (chatId, cursor) => {
    const params = new URLSearchParams({ limit: '12' });
    if (cursor) params.set('cursor', cursor);
    return request(`${threadPath(chatId)}/messages?${params}`);
  },
  sendMessage: (chatId, input) => request(`${threadPath(chatId)}/messages`, 'POST', input),
  markChatRead: (chatId, throughMessageId) => request(`${threadPath(chatId)}/read`, 'POST', { throughMessageId }),
  updateProfile: ({ displayName, photo }) => {
    const form = new FormData();
    form.set('displayName', displayName);
    if (photo) form.set('photo', photo);
    return request('/profile', 'PATCH', form);
  },
  getNotificationPreferences: () => request('/preferences/notifications'),
  updateNotificationPreferences: (preferences) => request('/preferences/notifications', 'PUT', preferences),
  listSessions: () => request('/sessions'),
  endSession: (sessionId) => request(`/sessions/${encodeURIComponent(sessionId)}`, 'DELETE'),
  connect,
};
