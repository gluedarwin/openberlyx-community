import { UserPlus } from 'lucide-react'
import { useEffect, useState } from 'react'

import { Button } from '../components/Button'
import { TextField } from '../components/Field'
import { Notice } from '../components/Notice'
import { ApiError } from '../lib/api'
import { Link, useRouter } from '../lib/router'
import { useApp } from '../lib/store'
import { safeNext } from './Login'

type Errors = Partial<Record<'name' | 'email' | 'password' | 'confirm', string>>

export function RegisterPage() {
  const { register, user, toast } = useApp()
  const { navigate, loc } = useRouter()
  const next = safeNext(loc.search.get('next'))
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (user) navigate(next, { replace: true })
  }, [user, next, navigate])

  const validate = (): Errors => ({
    name: name.trim() ? undefined : 'Enter the name you want to use.',
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? undefined : 'Enter a valid email address.',
    password: password.length >= 8 ? undefined : 'Use a password of at least 8 characters.',
    confirm: confirm === password ? undefined : 'The passwords do not match.',
  })

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    const errs = validate()
    setErrors(errs)
    if (Object.values(errs).some(Boolean)) return
    setBusy(true)
    try {
      await register({ name: name.trim(), email: email.trim(), password })
      toast('Account created. Welcome in!')
      navigate(next, { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create the account. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-[70dvh] place-items-center px-4 py-12">
      <div className="w-full max-w-[440px] animate-fade-up">
        <div className="card-raised p-6 sm:p-8">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-select text-select-ink">
            <UserPlus size={24} aria-hidden />
          </span>
          <h1 tabIndex={-1} data-page-title className="mt-4 text-[26px] font-extrabold text-ink outline-none">
            Create an account
          </h1>
          <p className="mt-1.5 text-[15px] text-ink-2">Join OpenBerlyx Community to meet people, share posts and follow the projects.</p>
          <form noValidate onSubmit={submit} className="mt-6 space-y-4" aria-label="Create account">
            {error && <Notice kind="error">{error}</Notice>}
            <TextField
              label="Name"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              error={errors.name}
              placeholder="The name you want to be called"
              maxLength={60}
            />
            <TextField
              label="Email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
              placeholder="you@example.com"
            />
            <TextField
              label="Password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
              hint="At least 8 characters."
              placeholder="Choose a password"
            />
            <TextField
              label="Confirm password"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              error={errors.confirm}
              placeholder="Type the password again"
            />
            <Button type="submit" loading={busy} className="w-full" icon={<UserPlus size={17} aria-hidden />}>
              Create account
            </Button>
          </form>
          <p className="mt-5 text-center text-[14.5px] text-ink-2">
            Already have an account?{' '}
            <Link to={`/login${next !== '/account' ? `?next=${encodeURIComponent(next)}` : ''}`} className="rounded font-bold text-primary underline-offset-2 hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
