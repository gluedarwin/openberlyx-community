import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'

import { api, type User } from './api'

export type ThemeMode = 'system' | 'light' | 'dark'
export type Toast = { id: number; text: string }

type Ctx = {
  user: User | null
  ready: boolean
  register: (v: { name: string; email: string; password: string }) => Promise<void>
  login: (v: { email: string; password: string }) => Promise<void>
  logout: () => Promise<void>
  setUser: (u: User | null) => void
  toasts: Toast[]
  toast: (text: string) => void
  dismissToast: (id: number) => void
  theme: ThemeMode
  setTheme: (t: ThemeMode) => void
}

const AppContext = createContext<Ctx | null>(null)

const THEME_KEY = 'theme'

function readTheme(): ThemeMode {
  try {
    const t = localStorage.getItem(THEME_KEY)
    if (t === 'light' || t === 'dark' || t === 'system') return t
  } catch {
    /* ignore */
  }
  return 'system'
}

function applyTheme(mode: ThemeMode) {
  const el = document.documentElement
  if (mode === 'system') el.removeAttribute('data-theme')
  else el.setAttribute('data-theme', mode)
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(false)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [theme, setThemeState] = useState<ThemeMode>(() => readTheme())
  const seq = useRef(0)

  useEffect(() => {
    let alive = true
    api<{ user: User | null }>('/api/auth/me')
      .then((r) => {
        if (alive) setUser(r.user)
      })
      .catch(() => {
        /* not signed in or server unreachable; keep going as guest */
      })
      .finally(() => {
        if (alive) setReady(true)
      })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    applyTheme(theme)
    try {
      localStorage.setItem(THEME_KEY, theme)
    } catch {
      /* ignore */
    }
    const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
      const media = m.getAttribute('media') || ''
      if ((dark && media.includes('prefers-color-scheme: dark')) || (!dark && !media.includes('prefers-color-scheme'))) {
        m.setAttribute('content', dark ? '#0d3b45' : '#38b4c4')
      }
    })
  }, [theme])

  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), [])
  const toast = useCallback(
    (text: string) => {
      const id = ++seq.current
      setToasts((t) => [...t.slice(-2), { id, text }])
      window.setTimeout(() => dismissToast(id), 4500)
    },
    [dismissToast],
  )

  const register = useCallback(async (v: { name: string; email: string; password: string }) => {
    const r = await api<{ user: User }>('/api/auth/register', { method: 'POST', body: v })
    setUser(r.user)
  }, [])

  const login = useCallback(async (v: { email: string; password: string }) => {
    const r = await api<{ user: User }>('/api/auth/login', { method: 'POST', body: v })
    setUser(r.user)
  }, [])

  const logout = useCallback(async () => {
    try {
      await api('/api/auth/logout', { method: 'POST' })
    } finally {
      setUser(null)
    }
  }, [])

  const setTheme = useCallback((t: ThemeMode) => setThemeState(t), [])

  const value = useMemo<Ctx>(
    () => ({ user, ready, register, login, logout, setUser, toasts, toast, dismissToast, theme, setTheme }),
    [user, ready, register, login, logout, toasts, toast, dismissToast, theme, setTheme],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp outside AppProvider')
  return ctx
}
