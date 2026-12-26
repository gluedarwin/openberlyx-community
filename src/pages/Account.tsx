import { Check, KeyRound, Link2, LogOut, Monitor, Moon, Palette, Sun, UserRound, X } from 'lucide-react'
import { useEffect, useState } from 'react'

import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { TextArea, TextField } from '../components/Field'
import { Notice } from '../components/Notice'
import { PageHeader } from '../components/SectionHeader'
import { ApiError, api, type User } from '../lib/api'
import { cx } from '../lib/cx'
import { formatDate } from '../lib/format'
import { Link, useRouter } from '../lib/router'
import { useApp, type ThemeMode } from '../lib/store'

const errText = (e: unknown, fallback: string) => (e instanceof ApiError ? e.message : fallback)

function Panel({ title, className, children }: { title: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={cx('card p-5 sm:p-6', className)} aria-label={title}>
      <h2 className="text-[13px] font-extrabold tracking-[0.06em] text-ink-2 uppercase">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  )
}

const THEMES: { id: ThemeMode; label: string; hint: string; icon: React.ReactNode }[] = [
  { id: 'system', label: 'System', hint: 'Follows your OS light or dark setting. This is the default.', icon: <Monitor size={15} aria-hidden /> },
  { id: 'light', label: 'Light', hint: 'Always use the light colours.', icon: <Sun size={15} aria-hidden /> },
  { id: 'dark', label: 'Dark', hint: 'Always use the dark colours.', icon: <Moon size={15} aria-hidden /> },
]

export function AccountPage() {
  const { user, ready, setUser, logout, theme, setTheme, toast } = useApp()
  const { navigate } = useRouter()

  const [name, setName] = useState(user?.name ?? '')
  const [bio, setBio] = useState(user?.bio ?? '')
  const [headline, setHeadline] = useState(user?.headline ?? '')
  const [location, setLocation] = useState(user?.location ?? '')
  const [interests, setInterests] = useState((user?.interests ?? []).join(', '))
  const [profileBusy, setProfileBusy] = useState(false)
  const [profileErr, setProfileErr] = useState('')
  const [profileOk, setProfileOk] = useState('')

  const [current, setCurrent] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [pwBusy, setPwBusy] = useState(false)
  const [pwErr, setPwErr] = useState('')
  const [pwOk, setPwOk] = useState('')

  const [token, setToken] = useState('')
  const [ghBusy, setGhBusy] = useState(false)
  const [ghErr, setGhErr] = useState('')
  const [ghOk, setGhOk] = useState('')

  useEffect(() => {
    if (user) {
      setName(user.name)
      setBio(user.bio)
      setHeadline(user.headline)
      setLocation(user.location)
      setInterests(user.interests.join(', '))
    }
  }, [user])

  useEffect(() => {
    if (ready && !user) navigate('/login?next=%2Faccount', { replace: true })
  }, [ready, user, navigate])

  if (!ready || !user) {
    return (
      <div className="grid min-h-[60dvh] place-items-center px-4 py-12 text-[15px] text-ink-2">
        {ready ? 'Taking you to sign in…' : 'Loading your account…'}
      </div>
    )
  }

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setProfileErr('')
    setProfileOk('')
    if (!name.trim()) {
      setProfileErr('Enter the name you want to use.')
      return
    }
    setProfileBusy(true)
    try {
      const r = await api<{ user: User }>(`/api/account`, {
        method: 'PATCH',
        body: {
          name: name.trim(),
          bio: bio.trim(),
          headline: headline.trim(),
          location: location.trim(),
          interests: interests
            .split(',')
            .map((i) => i.trim())
            .filter(Boolean),
        },
      })
      setUser(r.user)
      setProfileOk('Profile saved.')
      toast('Profile saved.')
    } catch (err) {
      setProfileErr(errText(err, 'Could not save your profile.'))
    } finally {
      setProfileBusy(false)
    }
  }

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPwErr('')
    setPwOk('')
    if (!current) {
      setPwErr('Enter your current password.')
      return
    }
    if (newPassword.length < 8) {
      setPwErr('Use a new password of at least 8 characters.')
      return
    }
    if (newPassword !== confirm) {
      setPwErr('The new passwords do not match.')
      return
    }
    setPwBusy(true)
    try {
      await api('/api/account/password', { method: 'POST', body: { currentPassword: current, newPassword } })
      setCurrent('')
      setNewPassword('')
      setConfirm('')
      setPwOk('Password updated. Other devices are signed out.')
      toast('Password updated.')
    } catch (err) {
      setPwErr(errText(err, 'Could not update your password.'))
    } finally {
      setPwBusy(false)
    }
  }

  const saveToken = async (e: React.FormEvent) => {
    e.preventDefault()
    setGhErr('')
    setGhOk('')
    const t = token.trim()
    if (!t) {
      setGhErr('Paste a GitHub token first.')
      return
    }
    setGhBusy(true)
    try {
      const r = await api<{ user: User }>('/api/account/github-token', { method: 'PUT', body: { token: t } })
      setUser(r.user)
      setToken('')
      setGhOk(`Connected as @${r.user.githubLogin ?? 'GitHub user'}.`)
      toast('GitHub token saved.')
    } catch (err) {
      setGhErr(errText(err, 'Could not save the GitHub token.'))
    } finally {
      setGhBusy(false)
    }
  }

  const removeToken = async () => {
    setGhErr('')
    setGhOk('')
    setGhBusy(true)
    try {
      const r = await api<{ user: User }>('/api/account/github-token', { method: 'PUT', body: { token: '' } })
      setUser(r.user)
      setGhOk('GitHub token removed.')
      toast('GitHub token removed.')
    } catch (err) {
      setGhErr(errText(err, 'Could not remove the GitHub token.'))
    } finally {
      setGhBusy(false)
    }
  }

  const signOut = async () => {
    await logout()
    toast('Signed out.')
    navigate('/', { replace: true })
  }

  return (
    <div className="max-w-[1100px] px-4 pt-5 pb-16 sm:px-8 lg:px-11 xl:pl-[46px]">
      <PageHeader
        icon={<UserRound size={25} strokeWidth={1.8} />}
        title="Account"
        lead="Manage your profile, GitHub connection, password and theme."
      />

      <div className="mt-7 flex flex-wrap items-center gap-4 rounded-xl border border-line bg-canvas p-5">
        <Avatar name={user.name} size={64} />
        <div className="min-w-0 flex-1">
          <h2 className="text-[18px] font-extrabold text-ink">{user.name}</h2>
          <p className="text-[14px] text-ink-2">{user.email}</p>
          <p className="text-[13px] text-ink-3">Member since {formatDate(user.createdAt)}</p>
          <Link to={`/members/${encodeURIComponent(user.id)}`} className="mt-1 inline-block rounded text-[13.5px] font-bold text-primary hover:underline">
            View your public profile
          </Link>
        </div>
        {user.githubLogin && (
          <span className="chip">
            <Link2 size={14} aria-hidden /> GitHub: @{user.githubLogin}
          </span>
        )}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Panel title="Your profile" className="lg:col-span-2">
          <form noValidate onSubmit={saveProfile} className="grid gap-4 sm:grid-cols-2" aria-label="Your profile">
            {profileErr && (
              <div className="sm:col-span-2">
                <Notice kind="error">{profileErr}</Notice>
              </div>
            )}
            {profileOk && (
              <div className="sm:col-span-2">
                <Notice kind="success">{profileOk}</Notice>
              </div>
            )}
            <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" />
            <div>
              <span className="field-label">Email</span>
              <p className="flex h-[42px] items-center truncate text-[15px] text-ink-2">{user.email}</p>
              <p className="field-hint">This is the address you sign in with.</p>
            </div>
            <TextField
              label="Headline"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              maxLength={100}
              placeholder="For example: Backend developer in Oslo"
              hint="A short line under your name on your profile."
            />
            <TextField
              label="Location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              maxLength={80}
              autoComplete="address-level2"
              placeholder="For example: Oslo, Norway"
            />
            <div className="sm:col-span-2">
              <TextField
                label="Interests"
                value={interests}
                onChange={(e) => setInterests(e.target.value)}
                placeholder="For example: open source, TypeScript, self-hosting"
                hint="Separate up to 8 interests with commas. They power the People like you page."
              />
            </div>
            <div className="sm:col-span-2">
              <TextArea
                label="Bio"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                maxLength={600}
                rows={3}
                placeholder="A short note about you."
                hint={`${bio.length}/600`}
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" loading={profileBusy} icon={<Check size={16} aria-hidden />}>
                Save profile
              </Button>
            </div>
          </form>
        </Panel>

        <Panel title="GitHub connection">
          <div className="space-y-3">
            {ghErr && <Notice kind="error">{ghErr}</Notice>}
            {ghOk && <Notice kind="success">{ghOk}</Notice>}
            {user.hasGithubToken ? (
              <>
                <Notice kind="success">Connected{user.githubLogin ? ` as @${user.githubLogin}` : ''}.</Notice>
                <p className="text-[14px] leading-snug text-ink-2">
                  Issues you open will be created with your GitHub account. Your token is stored encrypted on this server.
                </p>
                <Button variant="outline" loading={ghBusy} icon={<X size={16} aria-hidden />} onClick={removeToken}>
                  Remove token
                </Button>
              </>
            ) : (
              <form noValidate onSubmit={saveToken} className="space-y-3" aria-label="GitHub token">
                <p className="text-[14px] leading-snug text-ink-2">
                  Connect a GitHub personal access token to open issues as your GitHub user. The token needs permission to open issues on
                  gluedarwin&apos;s repositories. It is stored encrypted on this server and you can remove it at any time.
                </p>
                {user.hasServerToken ? (
                  <Notice kind="info">This site has a shared GitHub token. You can open issues without adding your own token.</Notice>
                ) : (
                  <Notice kind="info">No shared token is set on this server, so add your own token to open issues.</Notice>
                )}
                <TextField
                  label="GitHub token"
                  type="password"
                  autoComplete="off"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="ghp_… or github_pat_…"
                  hint="Stored encrypted. Used only to create issues."
                />
                <Button type="submit" loading={ghBusy} icon={<Link2 size={16} aria-hidden />}>
                  Save token
                </Button>
              </form>
            )}
          </div>
        </Panel>

        <Panel title="Password">
          <form noValidate onSubmit={savePassword} className="space-y-3" aria-label="Change password">
            {pwErr && <Notice kind="error">{pwErr}</Notice>}
            {pwOk && <Notice kind="success">{pwOk}</Notice>}
            <TextField
              label="Current password"
              type="password"
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField
                label="New password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                hint="At least 8 characters."
              />
              <TextField
                label="Confirm new password"
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </div>
            <Button type="submit" loading={pwBusy} icon={<KeyRound size={16} aria-hidden />}>
              Update password
            </Button>
          </form>
        </Panel>

        <Panel title="Appearance">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Theme">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                className="pill"
                aria-pressed={theme === t.id}
                data-active={theme === t.id || undefined}
                onClick={() => setTheme(t.id)}
              >
                {t.icon} {t.label}
              </button>
            ))}
          </div>
          <p className="mt-3 flex items-start gap-1.5 text-[14px] leading-snug text-ink-2">
            <Palette size={16} aria-hidden className="mt-0.5 flex-none text-ink-3" />
            {THEMES.find((t) => t.id === theme)?.hint}
          </p>
          <p className="mt-2 text-[13px] text-ink-3">
            By default the site follows your operating system. When Windows switches to dark mode, the site switches too.
          </p>
        </Panel>

        <Panel title="Session" className="lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[14px] text-ink-2">Sign out of this browser. Your saved data stays on the server.</p>
            <Button variant="outline" icon={<LogOut size={16} aria-hidden />} onClick={signOut}>
              Sign out
            </Button>
          </div>
        </Panel>
      </div>
    </div>
  )
}
