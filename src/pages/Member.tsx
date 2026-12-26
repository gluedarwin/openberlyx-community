import { ArrowLeft, CalendarDays, Link2, MapPin, MessageCircle, UserRound } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { Avatar } from '../components/Avatar'
import { ButtonLink } from '../components/Button'
import { EmptyState } from '../components/EmptyState'
import { PostCard } from '../components/PostCard'
import { Skeleton } from '../components/Skeleton'
import { ApiError, api, type Member, type Post, type Space } from '../lib/api'
import { formatDate } from '../lib/format'
import { Link } from '../lib/router'
import { useApp } from '../lib/store'
import { useLive } from '../lib/useLive'

type Data = { member: Member; posts: Post[]; spaces: Space[] }

export function MemberPage({ id }: { id: string }) {
  const { user, ready, toast } = useApp()
  const [data, setData] = useState<Data | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const r = await api<Data>(`/api/members/${encodeURIComponent(id)}`)
      setData(r)
      setError('')
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not load this member.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    setLoading(true)
    setData(null)
    void load()
  }, [load])
  useLive(() => void load(), 20_000, Boolean(data))

  const deletePost = async (postId: string) => {
    try {
      await api(`/api/posts/${encodeURIComponent(postId)}`, { method: 'DELETE' })
      toast('Post deleted.')
      void load()
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Could not delete the post.')
    }
  }

  if (loading) {
    return (
      <div className="max-w-[1000px] px-4 pt-5 pb-16 sm:px-8 lg:px-11 xl:pl-[46px]" aria-busy="true" aria-label="Loading profile">
        <div className="card space-y-4 p-6">
          <div className="flex items-center gap-4">
            <Skeleton round className="h-[88px] w-[88px]" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-64" />
            </div>
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="px-4 pt-5 pb-16 sm:px-8">
        <div className="max-w-xl">
          <EmptyState
            icon={<UserRound size={26} />}
            title="Member not found"
            body={error || 'That member does not exist. The account may have been removed.'}
            action={<ButtonLink to="/members">Back to members</ButtonLink>}
          />
        </div>
      </div>
    )
  }

  const { member, posts, spaces } = data
  const self = Boolean(user && user.id === member.id)

  return (
    <div className="max-w-[1000px] px-4 pt-5 pb-16 sm:px-8 lg:px-11 xl:pl-[46px]">
      <Link to="/members" className="inline-flex items-center gap-1.5 rounded text-[14px] font-bold text-ink-2 hover:underline">
        <ArrowLeft size={16} aria-hidden /> All members
      </Link>

      <section className="card mt-4 p-5 sm:p-6 animate-fade-up" aria-label="Profile">
        <div className="flex flex-wrap items-start gap-4">
          <Avatar name={member.name} size={88} online={member.online} />
          <div className="min-w-[200px] flex-1">
            <h1 tabIndex={-1} data-page-title className="text-[23px] leading-tight font-extrabold text-ink outline-none">
              {member.name}
            </h1>
            {member.headline && <p className="mt-1 text-[15px] font-semibold text-ink-2">{member.headline}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13.5px] text-ink-3">
              <span className="inline-flex items-center gap-1.5">
                <span className={member.online ? 'h-2.5 w-2.5 rounded-full bg-online' : 'h-2.5 w-2.5 rounded-full bg-line-strong'} aria-hidden />
                {member.online ? 'Online now' : 'Offline'}
              </span>
              {member.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin size={14} aria-hidden /> {member.location}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <CalendarDays size={14} aria-hidden /> Joined {formatDate(member.createdAt)}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {self ? (
              <ButtonLink to="/account" variant="outline">
                Edit profile
              </ButtonLink>
            ) : user ? (
              <ButtonLink to={`/messages/${encodeURIComponent(member.id)}`} icon={<MessageCircle size={16} aria-hidden />}>
                Message
              </ButtonLink>
            ) : (
              <ButtonLink to={`/login?next=${encodeURIComponent(`/messages/${member.id}`)}`} icon={<MessageCircle size={16} aria-hidden />}>
                Sign in to message
              </ButtonLink>
            )}
          </div>
        </div>

        {member.bio && <p className="mt-4 text-[15.5px] leading-relaxed whitespace-pre-wrap text-ink">{member.bio}</p>}

        {member.interests.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Interests">
            {member.interests.map((i) => (
              <li key={i}>
                <span className="chip chip-soft">{i}</span>
              </li>
            ))}
          </ul>
        )}

        <dl className="mt-5 flex flex-wrap gap-6 border-t border-line pt-4 text-[13.5px]">
          <div>
            <dt className="font-bold tracking-[0.04em] text-ink-3 uppercase">Posts</dt>
            <dd className="text-[18px] font-extrabold text-ink">{member.postCount ?? posts.length}</dd>
          </div>
          <div>
            <dt className="font-bold tracking-[0.04em] text-ink-3 uppercase">Spaces</dt>
            <dd className="text-[18px] font-extrabold text-ink">{member.spaceCount ?? spaces.length}</dd>
          </div>
          {member.githubLogin && (
            <div>
              <dt className="font-bold tracking-[0.04em] text-ink-3 uppercase">GitHub</dt>
              <dd className="flex items-center gap-1.5 text-[15px] font-bold text-ink">
                <Link2 size={15} aria-hidden /> @{member.githubLogin}
              </dd>
            </div>
          )}
        </dl>
      </section>

      {spaces.length > 0 && (
        <section className="mt-7" aria-label="Spaces">
          <h2 className="text-[15px] font-extrabold tracking-[0.04em] text-ink-2 uppercase">Spaces</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {spaces.map((s) => (
              <li key={s.id}>
                <Link to={`/spaces/${encodeURIComponent(s.id)}`} className="chip hover:border-ink-3">
                  {s.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-7" aria-label="Posts">
        <h2 className="text-[15px] font-extrabold tracking-[0.04em] text-ink-2 uppercase">Posts</h2>
        {posts.length ? (
          <div className="mt-3 space-y-4">
            {posts.map((p) => (
              <PostCard key={p.id} post={p} onDelete={self ? deletePost : undefined} />
            ))}
          </div>
        ) : (
          <div className="mt-3 max-w-xl">
            <EmptyState
              icon={<UserRound size={26} />}
              title="No posts yet"
              body={self ? 'Write your first post in the Latest feed or in a space.' : `${member.name} has not posted anything yet.`}
              action={
                self || !ready ? (
                  <ButtonLink to="/latest">Go to the Latest feed</ButtonLink>
                ) : (
                  <ButtonLink to={`/messages/${encodeURIComponent(member.id)}`} variant="outline">
                    Say hello
                  </ButtonLink>
                )
              }
            />
          </div>
        )}
      </section>
    </div>
  )
}
