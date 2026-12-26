import { LogIn, Moon, Monitor, Sun, UserRound } from 'lucide-react'

import { Avatar } from '../components/Avatar'
import { IconButton } from '../components/IconButton'
import { BRAND } from '../data'
import { cx } from '../lib/cx'
import { Link, useRouter } from '../lib/router'
import { useApp, type ThemeMode } from '../lib/store'

const NEXT_THEME: Record<ThemeMode, ThemeMode> = { system: 'light', light: 'dark', dark: 'system' }
const THEME_LABEL: Record<ThemeMode, string> = { system: 'System', light: 'Light', dark: 'Dark' }

export function Header() {
  const { loc } = useRouter()
  const { user, theme, setTheme } = useApp()
  const ThemeIcon = theme === 'system' ? Monitor : theme === 'light' ? Sun : Moon

  const navCls = (active: boolean) =>
    cx(
      'rounded-md px-2.5 py-2 text-[14.5px] font-bold transition-colors hover:bg-white/15 sm:px-3',
      active ? 'bg-white/20' : 'opacity-90',
    )

  return (
    <header className="on-frame flex min-h-[62px] flex-wrap items-center gap-x-2 gap-y-1 px-3 py-2 text-frame-ink sm:px-5 lg:px-7">
      <Link
        to="/"
        className="mr-auto inline-flex min-w-0 items-center rounded-md font-display text-[23px] leading-none font-extrabold tracking-[0.04em] uppercase sm:text-[30px] lg:text-[34px]"
      >
        {BRAND.name}
      </Link>
      <nav aria-label="Main" className="flex items-center gap-0.5 sm:gap-1.5">
        <Link to="/projects" className={navCls(loc.path === '/projects' || loc.path.startsWith('/projects/'))}>
          Projects
        </Link>
        {user ? (
          <Link to="/account" className={navCls(loc.path === '/account')}>
            Account
          </Link>
        ) : (
          <Link to="/login" className={navCls(loc.path === '/login')}>
            Sign in
          </Link>
        )}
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
