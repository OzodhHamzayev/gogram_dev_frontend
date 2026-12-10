# Mini Telegram

Mini Telegram is a standalone messaging frontend built with React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, and i18next. The default demo runs entirely in the browser.

## Local setup

Use Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. Run the same commands from the project directory if you downloaded the source archive.

## Try the demo
aaaa
Use the seeded account on the sign-in screen, or choose the demo sign-in shortcut.

| Field | Value |
| --- | --- |
| Email | `demo@minitelegram.app` |
| Password | `demo1234` |

1. Sign in and select a conversation. On mobile, use the back button to return to the list.
2. Type a message and press Enter to send or Shift+Enter to insert a line break. The other person sends a simulated reply. Choose **Load older messages** at the top of the history when available.
3. Use search to find an existing chat or start a direct chat with a person.
4. Open your profile to update your name or preview and save a photo. Open Settings for light or dark mode, in-app notifications, and Uzbek, English, or Russian. Uzbek is the default.
5. Open Active Sessions from Settings to see devices and try ending a simulated session after confirming.
6. Open the notification bell and choose **Simulate a demo message** to try an incoming message in another conversation.

Google sign-in and welcome email delivery require the backend. Demo registration and sessions are simulations. Demo registrations, messages, profile edits, and ended sessions are kept in memory and reset on reload. Language, theme, and the seeded account’s in-app notification preference are stored in the browser. A tab-scoped marker lets the seeded account stay signed in when the page refreshes. Passwords and session tokens stay out of Web Storage. Use localhost or HTTPS for demo registration. You can toggle the browser’s offline mode to exercise connection errors and recovery.

## Project structure

| Path | Responsibility |
| --- | --- |
| `src/app/` | Application routes, providers, theme, and authenticated workspace |
| `src/features/auth/` | Registration, sign-in and sign-out, and route protection |
| `src/features/chats/`, `src/features/messages/`, `src/features/search/` | Chat list, message history and composer, and chat and people search |
| `src/features/profile/`, `src/features/notifications/`, `src/features/sessions/` | Profile editor, notification settings and incoming notifications, and active sessions |
| `src/shared/` | Reusable UI, translations, and typed demo and API services |

TanStack Query manages server state in both modes. The UI calls the same service contract regardless of the mode.

## Configuration

Copy `.env.example` to `.env.local` when you need to change the defaults. Restart the dev server after editing it.

| Variable | Purpose |
| --- | --- |
| `VITE_APP_MODE` | `demo` (default) or `api` |
| `VITE_API_BASE_URL` | REST base URL in API mode, such as `http://localhost:3000/api` |
| `VITE_WS_URL` | Absolute WebSocket endpoint in API mode, such as `ws://localhost:3000/ws` |

Vite embeds these values into the client build. Put public configuration in these variables and keep credentials and OAuth secrets on the server.

## Proposed backend contract

API mode needs a backend implementing the contract below. Use `VITE_APP_MODE=api` and set the REST and WebSocket URLs before starting Vite or creating a production build. The API adapter is implemented in `src/shared/api/`.

### REST

Paths are relative to `VITE_API_BASE_URL`. Request and response bodies are JSON except where the table specifies form data. A response of `204` has no body.

| Method and path | Request | Success response |
| --- | --- | --- |
| `GET /auth/me` | — | `User`. Return `401` when signed out. |
| `POST /auth/login` | `{ email, password }` | `{ user: User, welcomeEmailSent: boolean }` |
| `POST /auth/register` | `{ displayName, email, password }` | `{ user: User, welcomeEmailSent: boolean }` |
| `POST /auth/logout` | — | `204` |
| `POST /auth/google/start` | `{ returnTo }` with a same-origin app path | `{ authorizationUrl: string }` for top-level browser navigation. Return `404` or `501` when Google is unavailable. |
| `GET /chats` | — | `Chat[]` |
| `GET /search?q=<query>` | Encoded search text | `{ chats: Chat[], users: User[] }` |
| `POST /chats/direct` | `{ userId }` | `Chat` for the existing or newly created direct chat |
| `GET /chats/:chatId/messages?limit=12&cursor=<cursor>` | Omit the opaque cursor for the latest page | `{ messages: Message[], nextCursor: string \| null }`, with each page in chronological order |
| `POST /chats/:chatId/messages` | `{ text, clientId }` | `Message`. Return the original message when the same sender retries the same client ID in that chat. |
| `POST /chats/:chatId/read` | `{ throughMessageId?: string }`. If supplied, mark messages read through that ID. If omitted, mark the conversation read. | `204` |
| `PATCH /profile` | `multipart/form-data` with `displayName` and optional `photo` file | Updated `User` |
| `GET /preferences/notifications` | — | `{ inApp: boolean }` |
| `PUT /preferences/notifications` | `{ inApp: boolean }` | `{ inApp: boolean }` |
| `GET /sessions` | — | `Session[]` |
| `DELETE /sessions/:sessionId` | — | `204` |

The frontend explicitly checks that `welcomeEmailSent` is true before displaying email confirmation. The backend owns actual email delivery, password validation and account creation, OAuth redirects and callback, cookie issuance and expiration, authorization, and revocation of device sessions. It should validate the OAuth return path and state, redirect back to the app after the Google callback, and refuse termination of the current session via the device endpoint.

Send failures with an HTTP error status and optional JSON `{ code?: string, message?: string }`. Use `INVALID_CREDENTIALS` for an incorrect email or password and `EMAIL_IN_USE` when an email is already registered. The client sends cookies using `credentials: 'include'`. Use an HttpOnly session cookie and configure cookie attributes, allowed origins, and anti-CSRF validation for your deployment. If serving the API cross-origin, allow the app origin explicitly and enable credentialed CORS.

The data shapes below use string IDs and ISO 8601 timestamps.

```ts
type User = {
  id: string
  displayName: string
  email?: string
  avatarUrl?: string
  online?: boolean
}

type Message = {
  id: string
  chatId: string
  senderId: string
  text: string
  createdAt: string
  clientId?: string
}

type Chat = {
  id: string
  person: User
  lastMessage: Message | null
  unreadCount: number
}

type Session = {
  id: string
  device: string
  lastActivity: string
  current: boolean
  location?: string
}
```

### WebSocket

The browser connects to `VITE_WS_URL`. In production use `wss:` and configure the backend to authenticate the connection with its session cookie and validate the upgrade request’s origin. The frontend receives these JSON events.

```ts
type RealtimeEvent =
  | { type: 'message.created'; message: Message; chat?: Chat }
  | { type: 'session.ended'; sessionId: string; current: boolean }
```

For `session.ended`, set `current` relative to the session associated with the receiving socket. The client deduplicates incoming messages by ID, updates the chat list and unread counts, and refreshes the active conversation and chat list after reconnecting. Reconnect delays increase from one to at most 30 seconds. REST remains the transport for sending messages and loading history.

## Checks and production build

```sh
npm run lint
npm run typecheck
npm run build
npm run preview
```

`npm run build` writes static assets to `dist/`. Serve that directory over HTTPS in production. Configure the web host to serve `index.html` for application routes such as `/chats/chat-laylo`, `/profile`, and `/sessions` so direct links and refreshes work. `npm run preview` previews the compiled build locally.
