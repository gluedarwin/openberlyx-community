import { useEffect, useRef } from 'react'

import { BRAND } from './data'
import { match, RouterProvider, useRouter } from './lib/router'
import { AppProvider } from './lib/store'
import { AccountPage } from './pages/Account'
import { DiscoverPage } from './pages/Discover'
import { LatestPage } from './pages/Latest'
import { LoginPage } from './pages/Login'
import { MemberPage } from './pages/Member'
import { MembersPage } from './pages/Members'
import { MessagesPage } from './pages/Messages'
import { NotFound } from './pages/NotFound'
import { ProjectPage } from './pages/Project'
import { ProjectsPage } from './pages/Projects'
import { RegisterPage } from './pages/Register'
import { SpaceDetailPage, SpacesPage } from './pages/Spaces'
import { AppShell } from './shell/AppShell'

function resolve(path: string): { title: string; node: React.ReactNode } {
  let p: Record<string, string> | null
  if (path === '/' || path === '/members') return { title: 'Members', node: <MembersPage /> }
  if ((p = match('/members/:id', path))) return { title: 'Member', node: <MemberPage id={p.id!} /> }
  if (path === '/latest') return { title: 'The Latest', node: <LatestPage /> }
  if (path === '/discover') return { title: 'People like you', node: <DiscoverPage /> }
  if (path === '/spaces') return { title: 'Spaces', node: <SpacesPage /> }
  if ((p = match('/spaces/:id', path))) return { title: 'Space', node: <SpaceDetailPage id={p.id!} /> }
  if (path === '/messages') return { title: 'Messages', node: <MessagesPage /> }
  if ((p = match('/messages/:id', path))) return { title: 'Messages', node: <MessagesPage id={p.id!} /> }
  if (path === '/projects') return { title: 'Projects', node: <ProjectsPage /> }
  if ((p = match('/projects/:name', path))) return { title: p.name!, node: <ProjectPage name={p.name!} /> }
  if (path === '/login') return { title: 'Sign in', node: <LoginPage /> }
  if (path === '/register') return { title: 'Create account', node: <RegisterPage /> }
  if (path === '/account') return { title: 'Account', node: <AccountPage /> }
  return { title: 'Not found', node: <NotFound /> }
}

function Routes() {
  const { loc } = useRouter()
  const { title, node } = resolve(loc.path)
  useEffect(() => {
    document.title = `${title} · ${BRAND.name}`
  }, [title])
  // Move focus to the new page's heading on navigation (not on first load).
  const lastPath = useRef(loc.path)
  useEffect(() => {
    if (lastPath.current === loc.path) return
    lastPath.current = loc.path
    requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-page-title]')?.focus({ preventScroll: true }))
  }, [loc.path])
  return <AppShell>{node}</AppShell>
}

export function App() {
  return (
    <RouterProvider>
      <AppProvider>
        <Routes />
      </AppProvider>
    </RouterProvider>
  )
}
