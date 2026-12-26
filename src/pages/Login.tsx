import { LogIn } from 'lucide-react'
import { useEffect, useState } from 'react'

import { Button } from '../components/Button'
import { TextField } from '../components/Field'
import { Notice } from '../components/Notice'
import { ApiError } from '../lib/api'
import { Link, useRouter } from '../lib/router'
import { useApp } from '../lib/store'

export function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '/account'
  return raw
}

export function LoginPage() {
  const { login, user, toast } = useApp()
  const { navigate, loc } = useRouter()
  const next = safeNext(loc.search.get('next'))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (user) navigate(next, { replace: true })
  }, [user, next, navigate])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!email.trim() || !password) {
      setError('Enter your email and password.')
      return
    }
    setBusy(true)
    try {
      await login({ email: email.trim(), password })
      toast('Signed in.')
      navigate(next, { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not sign in. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-[70dvh] place-items-center px-4 py-12">
      <div className="w-full max-w-[420px] animate-fade-up">
        <div className="card-raised p-6 sm:p-8">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-select text-select-ink">
            <LogIn size={24} aria-hidden />
          </span>
          <h1 tabIndex={-1} data-page-title className="mt-4 text-[26px] font-extrabold text-ink outline-none">
            Welcome back
          </h1>
          <p className="mt-1.5 text-[15px] text-ink-2">Sign in to your OpenBerlyx Community account.</p>
          <form noValidate onSubmit={submit} className="mt-6 space-y-4" aria-label="Sign in">
            {error && <Notice kind="error">{error}</Notice>}
            <TextField
              label="Email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
            <TextField
              label="Password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password"
            />
            <Button type="submit" loading={busy} className="w-full" icon={<LogIn size={17} aria-hidden />}>
              Sign in
            </Button>
          </form>
          <p className="mt-5 text-center text-[14.5px] text-ink-2">
            New here?{' '}
            <Link to={`/register${next !== '/account' ? `?next=${encodeURIComponent(next)}` : ''}`} className="rounded font-bold text-primary underline-offset-2 hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
