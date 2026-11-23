import { useCallback, useEffect, useRef, useState } from 'react'
import { Bell, ChevronDown, Globe2, MessageCircle, Moon, Search, Settings, Sun, X } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, Outlet, useLocation, useMatch, useNavigate } from 'react-router-dom'
import { useViewer } from '@/features/auth/auth'
import { useLiveMessages } from '@/features/notifications/useLiveMessages'
import { Avatar } from '@/shared/ui/Avatar'
import { BrandMark } from '@/shared/ui/Brand'
import { languages } from '@/shared/i18n'
import { appMode, service } from '@/shared/api'
import type { Chat, User } from '@/shared/api'
import { keys } from '@/shared/api/queryKeys'
import { useTheme } from './theme'

export function AppShell() {
  const viewer = useViewer().data
  return viewer ? <Workspace key={viewer.id} viewer={viewer} /> : null
}

function Workspace({ viewer }: { viewer: User }) {
  const { t, i18n } = useTranslation()
  const { theme, setTheme } = useTheme()
  const navigate = useNavigate()
  const location = useLocation()
  const match = useMatch('/chats/:chatId')
  const activeChatId = match?.params.chatId
  const [panel, setPanel] = useState<'language' | 'notifications' | null>(null)
  const [online, setOnline] = useState(navigator.onLine)
  const tools = useRef<HTMLDivElement>(null)
  const toggleLanguage = useRef<HTMLButtonElement>(null)
  const toggleNotifications = useRef<HTMLButtonElement>(null)
  const client = useQueryClient()
  const live = useLiveMessages(viewer, activeChatId)
  const connectionIssue = !online ? 'connectionOffline'
    : live.status === 'unavailable' ? 'connectionUnavailable'
    : appMode === 'api' && live.status === 'disconnected' ? 'connectionLost'
    : null

  const focusSearch = useCallback(() => {
    if (location.pathname === '/chats' || (!window.matchMedia('(max-width: 767px)').matches && location.pathname.startsWith('/chats/'))) {
      document.getElementById('chat-search')?.focus()
    } else {
      navigate('/chats', { state: { focusSearch: true } })
    }
  }, [navigate, location.pathname])

  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        focusSearch()
      }
    }
    document.addEventListener('keydown', handle)
    return () => document.removeEventListener('keydown', handle)
  }, [focusSearch])

  useEffect(() => {
    if (!panel) return
    const outside = (event: PointerEvent) => {
      if (!tools.current?.contains(event.target as Node)) setPanel(null)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPanel(null)
        if (panel === 'language') toggleLanguage.current?.focus()
        else toggleNotifications.current?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [panel])

  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  function openNotification(chatId: string) {
    setPanel(null)
    live.dismissToast()
    navigate(`/chats/${encodeURIComponent(chatId)}`)
  }

  async function simulateMessage() {
    const chats = client.getQueryData<Chat[]>(keys.chats) ?? await service.listChats().catch(() => [])
    const chat = chats.find((entry) => entry.id !== activeChatId) ?? chats[0]
    if (chat) await service.simulateIncoming?.(chat.id)
  }

  return (
    <div className={`app-workspace${activeChatId ? ' app-workspace--conversation' : ''}`}>
      <header className="top-bar">
        <Link to="/chats" className="brand-link"><BrandMark /><span>Mini Telegram</span></Link>
        <div className="top-tools" ref={tools}>
          {appMode === 'demo' && <span className="demo-indicator"><i aria-hidden="true" />{t('demoMode')}</span>}
          <button className="icon-button theme-tool" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label={t(theme === 'dark' ? 'lightTheme' : 'darkTheme')} title={t(theme === 'dark' ? 'lightTheme' : 'darkTheme')}>
            {theme === 'dark' ? <Sun size={19} /> : <Moon size={18} />}
          </button>
          <div className="popover-anchor">
            <button ref={toggleLanguage} className="icon-button language-tool" aria-expanded={panel === 'language'} aria-controls={panel === 'language' ? 'language-popover' : undefined} aria-label={t('language')} onClick={() => setPanel(panel === 'language' ? null : 'language')}>
              <Globe2 size={17} strokeWidth={1.8} /><span>{i18n.language.toUpperCase()}</span><ChevronDown size={12} />
            </button>
            {panel === 'language' && <div className="toolbar-popover language-popover" id="language-popover" role="group" aria-label={t('language')}>
              {languages.map((language) => <button key={language.id} lang={language.id} aria-pressed={language.id === i18n.language} onClick={() => {
                void i18n.changeLanguage(language.id)
                setPanel(null)
                toggleLanguage.current?.focus()
              }}>{language.label}</button>)}
            </div>}
          </div>
          <div className="popover-anchor">
            <button ref={toggleNotifications} aria-expanded={panel === 'notifications'} aria-controls={panel === 'notifications' ? 'notification-popover' : undefined} className="icon-button bell-tool" aria-label={t('notifications')} title={t('notifications')} onClick={() => {
              setPanel(panel === 'notifications' ? null : 'notifications')
              live.seeAlerts()
            }}>
              <Bell size={19} strokeWidth={1.8} />
              {live.hasUnread && <i aria-hidden="true" />}
            </button>
            {panel === 'notifications' && <div className="toolbar-popover notification-popover" id="notification-popover">
              <h2>{t('notifications')}</h2>
              {live.alerts.length ? live.alerts.map((alert) => <button key={alert.id} className="alert-link" onClick={() => openNotification(alert.chatId)}>
                <strong>{alert.name || t('newMessage')}</strong><span>{alert.text}</span>
              </button>) : <p>{t('noNotifications')}</p>}
              {appMode === 'demo' && service.simulateIncoming && <button className="simulate-button" onClick={() => void simulateMessage().catch(() => {})}>{t('simulateMessage')}</button>}
            </div>}
          </div>
        </div>
      </header>
      {connectionIssue && <div className="connection-banner" role="status">{t(connectionIssue)}</div>}
      <div className="workspace-body">
        <nav className="app-rail" aria-label={t('navigation')}>
          <div className="rail-group">
            <NavLink to="/chats" className="icon-button rail-button" title={t('chats')} aria-label={t('chats')}><MessageCircle size={22} strokeWidth={1.9} /></NavLink>
            <button className="icon-button rail-button" title={t('search')} aria-label={t('search')} onClick={focusSearch}><Search size={22} strokeWidth={1.85} /></button>
          </div>
          <div className="rail-group rail-group--bottom">
            <NavLink to="/settings" className={`icon-button rail-button${location.pathname === '/sessions' ? ' active' : ''}`} title={t('settings')} aria-label={t('settings')}><Settings size={22} strokeWidth={1.8} /></NavLink>
            <NavLink to="/profile" className="icon-button rail-button rail-avatar" title={t('profile')} aria-label={t('profile')}><Avatar person={viewer} size={34} /></NavLink>
          </div>
        </nav>
        <div className="workspace-page"><Outlet /></div>
      </div>
      {live.toast && <aside className="toast" aria-live="polite">
        <span className="toast-icon" aria-hidden="true"><MessageCircle size={20} /></span>
        <button className="toast-body" onClick={() => openNotification(live.toast!.chatId)}><strong>{live.toast.name || t('newMessage')}</strong><span>{live.toast.text}</span></button>
        <button className="icon-button" aria-label={t('dismiss')} onClick={live.dismissToast}><X size={18} /></button>
      </aside>}
    </div>
  )
}
