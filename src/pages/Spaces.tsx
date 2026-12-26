import { ArrowLeft, CalendarDays, LogOut, Plus, RefreshCw, UsersRound, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { Avatar } from '../components/Avatar'
import { Button, ButtonLink } from '../components/Button'
import { EmptyState } from '../components/EmptyState'
import { TextArea, TextField } from '../components/Field'
import { Notice } from '../components/Notice'
import { PostCard } from '../components/PostCard'
import { PostComposer } from '../components/PostComposer'
import { PageHeader } from '../components/SectionHeader'
import { Skeleton } from '../components/Skeleton'
import { ApiError, api, type Member, type Post, type Space } from '../lib/api'
import { timeAgo } from '../lib/format'
import { Link, useRouter } from '../lib/router'
import { useApp } from '../lib/store'
import { useLive } from '../lib/useLive'

const errText = (e: unknown, fallback: string) => (e instanceof ApiError ? e.message : fallback)

function SpaceActions({
  space,
  busy,
  onToggle,
}: {
  space: Space
  busy: boolean
  onToggle: (space: Space) => void
}) {
  if (space.joined) {
    return (
      <Button variant="secondary" size="sm" loading={busy} icon={<LogOut size={15} aria-hidden />} onClick={() => onToggle(space)}>
        Leave
      </Button>
    )
  }
  return (
    <Button variant="primary" size="sm" loading={busy} icon={<Plus size={15} aria-hidden />} onClick={() => onToggle(space)}>
      Join
    </Button>
  )
}

export function SpacesPage() {
  const { user, ready, toast } = useApp()
  const { navigate } = useRouter()
  const [spaces, setSpaces] = useState<Space[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [formError, setFormError] = useState('')
  const [creating, setCreating] = useState(false)
  const [busyId, setBusyId] = useState('')

  const load = useCallback(async () => {
    try {
      const r = await api<{ spaces: Space[] }>('/api/spaces')
      setSpaces(r.spaces)
      setError('')
    } catch (e) {
      setError(errText(e, 'Could not load spaces.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])
  useLive(() => void load(), 20_000)

  const toggle = async (space: Space) => {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent('/spaces')}`)
      return
    }
    setBusyId(space.id)
    try {
      await api(`/api/spaces/${encodeURIComponent(space.id)}/${space.joined ? 'leave' : 'join'}`, { method: 'POST' })
      toast(space.joined ? `Left ${space.name}.` : `Joined ${space.name}.`)
      void load()
    } catch (e) {
      toast(errText(e, 'Could not update your membership.'))
    } finally {
      setBusyId('')
    }
  }

  const create = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError('')
    if (name.trim().length < 3) {
      setFormError('Use a space name of at least 3 characters.')
      return
    }
    setCreating(true)
    try {
      const r = await api<{ space: Space }>('/api/spaces', { method: 'POST', body: { name: name.trim(), description: description.trim() } })
      toast(`Created ${r.space.name}.`)
      setShowForm(false)
      setName('')
      setDescription('')
      navigate(`/spaces/${encodeURIComponent(r.space.id)}`)
    } catch (err) {
      setFormError(errText(err, 'Could not create the space.'))
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="px-4 pt-5 pb-16 sm:px-8 lg:px-11 xl:pl-[46px]">
      <PageHeader
        icon={<CalendarDays size={25} strokeWidth={1.8} />}
        title="Spaces"
        lead="Groups for topics you care about. Join a space to post in it. Members can create new spaces."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" icon={<RefreshCw size={16} aria-hidden />} onClick={() => void load()}>
              Refresh
            </Button>
            {user ? (
              <Button variant={showForm ? 'secondary' : 'primary'} icon={showForm ? <X size={16} aria-hidden /> : <Plus size={16} aria-hidden />} onClick={() => setShowForm((v) => !v)}>
                {showForm ? 'Cancel' : 'Create space'}
              </Button>
            ) : (
              ready && (
                <ButtonLink to="/login?next=%2Fspaces" variant="primary">
                  Sign in to create a space
                </ButtonLink>
              )
            )}
          </div>
        }
      />

      {showForm && user && (
        <form onSubmit={create} noValidate className="card mt-6 max-w-xl space-y-4 p-5 animate-fade-up" aria-label="Create a space">
          {formError && <Notice kind="error">{formError}</Notice>}
          <TextField
            label="Space name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            placeholder="For example: Build in public"
            hint="3 to 40 characters. The name must be unique."
          />
          <TextArea
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={300}
            rows={3}
            placeholder="What is this space about?"
            hint={`${description.length}/300`}
          />
          <Button type="submit" loading={creating} icon={<Plus size={16} aria-hidden />}>
            Create space
          </Button>
        </form>
      )}

      {loading ? (
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Loading spaces">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="card space-y-3 p-5" aria-hidden>
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-3/4" />
              <Skeleton className="h-8 w-28" />
            </div>
          ))}
        </div>
      ) : error && !spaces.length ? (
        <div className="mt-6 max-w-xl space-y-3">
          <Notice kind="error">{error}</Notice>
          <Button variant="outline" icon={<RefreshCw size={16} aria-hidden />} onClick={() => void load()}>
            Try again
          </Button>
        </div>
      ) : spaces.length ? (
        <ul className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {spaces.map((s) => (
            <li key={s.id} className="card flex flex-col p-5 animate-fade-up">
              <div className="flex items-start justify-between gap-2">
                <h2 className="min-w-0 text-[17px] leading-snug font-bold break-words text-ink">
                  <Link to={`/spaces/${encodeURIComponent(s.id)}`} className="rounded hover:underline">
                    {s.name}
                  </Link>
                </h2>
                {s.joined && <span className="chip chip-soft flex-none text-[12px]">Joined</span>}
              </div>
              <p className="mt-2 line-clamp-3 text-[14.5px] leading-snug text-ink-2">{s.description || 'No description.'}</p>
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] font-semibold text-ink-2">
                <span className="flex items-center gap-1">
                  <UsersRound size={14} aria-hidden /> {s.memberCount} {s.memberCount === 1 ? 'member' : 'members'}
                </span>
                <span>
                  {s.postCount} {s.postCount === 1 ? 'post' : 'posts'}
                </span>
                <span className="font-medium text-ink-3">Active {timeAgo(s.lastActivityAt)}</span>
              </div>
              <div className="mt-auto flex flex-wrap gap-2 pt-5">
                <ButtonLink to={`/spaces/${encodeURIComponent(s.id)}`} size="sm" variant="outline">
                  Open space
                </ButtonLink>
                <SpaceActions space={s} busy={busyId === s.id} onToggle={toggle} />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-8 max-w-xl">
          <EmptyState
            icon={<CalendarDays size={26} />}
            title="No spaces yet"
            body={
              user
                ? 'Create the first space for a topic you care about. Other members can join it and post there.'
                : 'Spaces are groups for topics. Sign in or create an account to create the first one.'
            }
            action={
              user ? (
                <Button icon={<Plus size={16} aria-hidden />} onClick={() => setShowForm(true)}>
                  Create space
                </Button>
              ) : (
                <ButtonLink to="/register">Create account</ButtonLink>
              )
            }
          />
        </div>
      )}
    </div>
  )
}

type SpaceData = { space: Space; members: Member[]; posts: Post[] }

export function SpaceDetailPage({ id }: { id: string }) {
  const { user, toast } = useApp()
  const { navigate } = useRouter()
  const [data, setData] = useState<SpaceData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const r = await api<SpaceData>(`/api/spaces/${encodeURIComponent(id)}`)
      setData(r)
      setError('')
    } catch (e) {
      setError(errText(e, 'Could not load this space.'))
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    setLoading(true)
    setData(null)
    void load()
  }, [load])
  useLive(() => void load(), 12_000, Boolean(data))

  const toggle = async () => {
    if (!data) return
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(`/spaces/${id}`)}`)
      return
    }
    setBusy(true)
    try {
      await api(`/api/spaces/${encodeURIComponent(id)}/${data.space.joined ? 'leave' : 'join'}`, { method: 'POST' })
      toast(data.space.joined ? `Left ${data.space.name}.` : `Joined ${data.space.name}.`)
      void load()
    } catch (e) {
      toast(errText(e, 'Could not update your membership.'))
    } finally {
      setBusy(false)
    }
  }

  const deletePost = async (postId: string) => {
    try {
      await api(`/api/posts/${encodeURIComponent(postId)}`, { method: 'DELETE' })
      toast('Post deleted.')
      void load()
    } catch (e) {
      toast(errText(e, 'Could not delete the post.'))
    }
  }

  if (loading) {
    return (
      <div className="max-w-[900px] px-4 pt-5 pb-16 sm:px-8 lg:px-11 xl:pl-[46px]" aria-busy="true" aria-label="Loading space">
        <div className="card space-y-3 p-6">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="px-4 pt-5 pb-16 sm:px-8">
        <div className="max-w-xl">
          <EmptyState
            icon={<CalendarDays size={26} />}
            title="Space not found"
            body={error || 'That space does not exist.'}
            action={<ButtonLink to="/spaces">Back to spaces</ButtonLink>}
          />
        </div>
      </div>
    )
  }

  const { space, members, posts } = data

  return (
    <div className="max-w-[900px] px-4 pt-5 pb-16 sm:px-8 lg:px-11 xl:pl-[46px]">
      <Link to="/spaces" className="inline-flex items-center gap-1.5 rounded text-[14px] font-bold text-ink-2 hover:underline">
        <ArrowLeft size={16} aria-hidden /> All spaces
      </Link>

      <section className="card mt-4 p-5 sm:p-6 animate-fade-up" aria-label="Space">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-[200px] flex-1">
            <h1 tabIndex={-1} data-page-title className="text-[23px] leading-tight font-extrabold text-ink outline-none">
              {space.name}
            </h1>
            {space.description && <p className="mt-2 text-[15px] leading-snug text-ink-2">{space.description}</p>}
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] font-semibold text-ink-3">
              <span className="flex items-center gap-1">
                <UsersRound size={14} aria-hidden /> {space.memberCount} {space.memberCount === 1 ? 'member' : 'members'}
              </span>
              <span>
                {space.postCount} {space.postCount === 1 ? 'post' : 'posts'}
              </span>
              {space.createdBy && (
                <span>
                  Started by{' '}
                  <Link to={`/members/${encodeURIComponent(space.createdBy.id)}`} className="rounded font-bold text-ink-2 hover:underline">
                    {space.createdBy.name}
                  </Link>
                </span>
              )}
            </p>
          </div>
          <SpaceActions space={space} busy={busy} onToggle={() => void toggle()} />
        </div>

        {members.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <span className="text-[13px] font-bold tracking-[0.04em] text-ink-3 uppercase">Members</span>
            <ul className="flex flex-wrap items-center gap-1.5">
              {members.slice(0, 24).map((m) => (
                <li key={m.id}>
                  <Link to={`/members/${encodeURIComponent(m.id)}`} title={m.name} aria-label={m.name} className="block rounded-full">
                    <Avatar name={m.name} size={32} online={m.online} />
                  </Link>
                </li>
              ))}
              {members.length > 24 && <li className="text-[13px] font-semibold text-ink-3">+{members.length - 24} more</li>}
            </ul>
          </div>
        )}
      </section>

      <div className="mt-6">
        <PostComposer
          fixedSpaceId={space.id}
          placeholder={`Write a post in ${space.name}…`}
          onPosted={() => void load()}
        />
      </div>

      {posts.length ? (
        <div className="mt-5 space-y-4">
          {posts.map((p) => (
            <PostCard key={p.id} post={p} onDelete={deletePost} />
          ))}
        </div>
      ) : (
        <div className="mt-8">
          <EmptyState
            icon={<CalendarDays size={26} />}
            title="No posts in this space yet"
            body={
              user
                ? 'Write the first post above. Posting in a space also joins you to it.'
                : 'Sign in to write the first post in this space.'
            }
          />
        </div>
      )}
    </div>
  )
}
