import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthPage } from '@/features/auth/AuthPage'
import { AuthGate } from '@/features/auth/auth'
import { ChatsPage } from '@/features/chats/ChatsPage'
import { ProfilePage } from '@/features/profile/ProfilePage'
import { SettingsPage } from '@/features/notifications/SettingsPage'
import { SessionsPage } from '@/features/sessions/SessionsPage'
import { AppShell } from './AppShell'

export function Router() {
  return (
    <Routes>
      <Route path="/sign-in" element={<AuthPage key="signin" mode="signin" />} />
      <Route path="/register" element={<AuthPage key="register" mode="register" />} />
      <Route element={<AuthGate />}>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/chats" replace />} />
          <Route path="chats/:chatId?" element={<ChatsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="sessions" element={<SessionsPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/chats" replace />} />
    </Routes>
  )
}
