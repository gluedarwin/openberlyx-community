import { LogIn, Moon, Monitor, Sun, UserRound } from 'lucide-react'
import { useEffect, useState } from 'react'

import { Avatar } from '../components/Avatar'
import { IconButton } from '../components/IconButton'
import { BRAND } from '../data'
import { api } from '../lib/api'
import { cx } from '../lib/cx'
import { Link, useRouter } from '../lib/router'
import { useApp, type ThemeMode } from '../lib/store'

const NEXT_THEME: Record<ThemeMode, ThemeMode> = { system: 'light', light: 'dark', dark: 'system' }
const THEME_LABEL: Record<ThemeMode, string> = { system: 'System', light: 'Light', dark: 'Dark' }

export function Header() {
  const { loc } = useRouter()
  const { user, theme, setTheme } = useApp()
  const [unread, setUnread] = useState(0)
  const ThemeIcon = theme === 'system' ? Monitor : theme === 'light' ? Sun : Moon
  const p = loc.path

  // Let other members see that you are online while you use the site.
  useEffect(() => {
    if (!user) return
    const ping = () => {
      if (document.visibilityState === 'visible') void api('/api/presence', { method: 'POST' }).catch(() => {})
    }
    ping()
    const id = window.setInterval(ping, 60_000)
    return () => window.clearInterval(id)
  }, [user])

  // Unread direct messages badge.
  useEffect(() => {
    if (!user) {
      setUnread(0)
      return
    }
    let alive = true
    const load = () => {
      if (document.visibilityState !== 'visible') return
      api<{ count: number }>('/api/messages/unread')
        .then((r) => {
          if (alive) setUnread(r.count)
        })
        .catch(() => {})
    }
    load()
    const id = window.setInterval(load, 15_000)
    window.addEventListener('focus', load)
    document.addEventListener('visibilitychange', load)
    return () => {
      alive = false
      window.clearInterval(id)
      window.removeEventListener('focus', load)
      document.removeEventListener('visibilitychange', load)
    }
  }, [user, p])

  const navCls = (active: boolean) =>
    cx(
      'relative rounded-md px-2.5 py-2 text-[14.5px] font-bold whitespace-nowrap transition-colors hover:bg-white/15 sm:px-3',
      active ? 'bg-white/20' : 'opacity-90',
    )

  const links = [
    { to: '/', label: 'Members', active: p === '/' || p === '/members' || p.startsWith('/members/') },
    { to: '/latest', label: 'Latest', active: p === '/latest' },
    { to: '/spaces', label: 'Spaces', active: p.startsWith('/spaces') },
    { to: '/discover', label: 'Discover', active: p === '/discover' },
    { to: '/messages', label: 'Messages', active: p.startsWith('/messages'), badge: unread },
    { to: '/projects', label: 'Projects', active: p.startsWith('/projects') },
  ]

  return (
    <header className="on-frame flex min-h-[62px] flex-wrap items-center gap-x-2 gap-y-1 px-3 py-2 text-frame-ink sm:px-5 lg:px-7">
      <Link
        to="/"
        className="mr-auto inline-flex min-w-0 items-center rounded-md font-display text-[23px] leading-none font-extrabold tracking-[0.04em] uppercase sm:text-[30px] lg:text-[34px]"
      >
        {BRAND.name}
      </Link>
      <nav aria-label="Main" className="flex max-w-full items-center gap-0.5 overflow-x-auto sm:gap-1.5 scrollbar-none">
        {links.map((l) => (
          <Link key={l.to} to={l.to} className={navCls(l.active)} aria-current={l.active ? 'page' : undefined}>
            {l.label}
            {l.badge ? (
              <span
                className="absolute -top-0.5 -right-0.5 grid min-w-[18px] place-items-center rounded-full bg-coral px-1 text-[11px] leading-[18px] font-extrabold text-white"
                aria-label={`${l.badge} unread`}
              >
                {l.badge > 9 ? '9+' : l.badge}
              </span>
            ) : null}
          </Link>
        ))}
      </nav>
      <IconButton
        label={`Theme: ${THEME_LABEL[theme]}. Switch theme`}
        title={`Theme: ${THEME_LABEL[theme]}`}
        onClick={() => setTheme(NEXT_THEME[theme])}
      >
        <ThemeIcon size={22} strokeWidth={1.9} />
      </IconButton>
      {user ? (
        <Link
          to="/account"
          className="hidden items-center gap-2 rounded-full bg-white/20 py-1 pr-3 pl-1 transition-colors hover:bg-white/30 sm:flex"
          aria-label={`Account: ${user.name}`}
        >
          <Avatar name={user.name} size={30} />
          <span className="max-w-[120px] truncate text-[14px] font-bold">{user.name}</span>
        </Link>
      ) : (
        <>
          <Link to="/register" className="btn btn-sm btn-primary hidden sm:inline-flex">
            Create account
          </Link>
          <Link to="/login" className="icon-btn sm:hidden" aria-label="Sign in" title="Sign in">
            <LogIn size={22} />
          </Link>
          <Link to="/register" className="icon-btn sm:hidden" aria-label="Create account" title="Create account">
            <UserRound size={22} />
          </Link>
        </>
      )}
    </header>
  )
}
