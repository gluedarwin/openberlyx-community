import { SendHorizontal } from 'lucide-react'
import { useState } from 'react'

import { ApiError, api, type Post, type Space } from '../lib/api'
import { Link, useRouter } from '../lib/router'
import { useApp } from '../lib/store'
import { Button } from './Button'
import { Notice } from './Notice'

const MAX = 2000

/** Writes a post to the community feed, or to one space when `spaces` is given. */
export function PostComposer({
  spaces,
  fixedSpaceId,
  onPosted,
  placeholder = 'Share something with the community…',
}: {
  spaces?: Space[]
  fixedSpaceId?: string
  onPosted?: (post: Post) => void
  placeholder?: string
}) {
  const { user, toast } = useApp()
  const { loc } = useRouter()
  const [body, setBody] = useState('')
  const [spaceId, setSpaceId] = useState(fixedSpaceId ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const tooLong = body.length > MAX

  if (!user) {
    return (
      <div className="card flex flex-wrap items-center justify-between gap-3 p-5">
        <p className="text-[15px] text-ink-2">Sign in to write posts and join the conversation.</p>
        <Link to={`/login?next=${encodeURIComponent(loc.path)}`} className="btn btn-primary btn-sm">
          Sign in to post
        </Link>
      </div>
    )
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    const text = body.trim()
    if (!text) {
      setError('Write something before you post.')
      return
    }
    if (tooLong) {
      setError('Keep the post under 2,000 characters.')
      return
    }
    setBusy(true)
    try {
      const targetSpace = fixedSpaceId ?? spaceId
      const r = await api<{ post: Post }>('/api/posts', {
        method: 'POST',
        body: { body: text, spaceId: targetSpace || undefined },
      })
      setBody('')
      toast('Posted.')
      onPosted?.(r.post)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not post. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-3 p-5" aria-label="Write a post">
      {error && <Notice kind="error">{error}</Notice>}
      <label htmlFor="post-composer-body" className="sr-only">
        Your post
      </label>
      <textarea
        id="post-composer-body"
        className="textarea"
        rows={3}
        value={body}
        maxLength={MAX + 200}
        placeholder={placeholder}
        onChange={(e) => setBody(e.target.value)}
        aria-invalid={tooLong || undefined}
      />
      <div className="flex flex-wrap items-center gap-3">
        {spaces && spaces.length > 0 && !fixedSpaceId && (
          <label className="flex items-center gap-2 text-[14px] font-semibold text-ink-2">
            <span>Post in</span>
            <select className="select h-9! w-auto min-w-[160px]" value={spaceId} onChange={(e) => setSpaceId(e.target.value)} aria-label="Space">
              <option value="">The community feed</option>
              {spaces.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <span className={tooLong ? 'text-[13px] font-semibold text-danger' : 'text-[13px] text-ink-3'}>
          {body.length}/{MAX}
        </span>
        <Button type="submit" loading={busy} icon={<SendHorizontal size={16} aria-hidden />} className="ml-auto">
          Post
        </Button>
      </div>
    </form>
  )
}
