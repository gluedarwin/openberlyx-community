import { RefreshCw, SearchX, UserPlus, UsersRound } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { Button, ButtonLink } from '../components/Button'
import { EmptyState } from '../components/EmptyState'
import { TextField } from '../components/Field'
import { MemberCard } from '../components/MemberCard'
import { PillBar, PillButton } from '../components/Pill'
import { PageHeader } from '../components/SectionHeader'
import { Skeleton } from '../components/Skeleton'
import { ApiError, api, type Member } from '../lib/api'
import { Link } from '../lib/router'
import { useApp } from '../lib/store'
import { useLive } from '../lib/useLive'

type Filter = 'all' | 'online'

export function MembersPage() {
  const { user, ready } = useApp()
  const [members, setMembers] = useState<Member[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async () => {
    try {
      const r = await api<{ members: Member[] }>('/api/members')
      setMembers(r.members)
      setError('')
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not load members.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])
  useLive(() => void load(), 20_000)

  const onlineCount = useMemo(() => members.filter((m) => m.online).length, [members])
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return members.filter((m) => {
      if (filter === 'online' && !m.online) return false
      if (!needle) return true
      return [m.name, m.headline, m.location, ...m.interests].join(' ').toLowerCase().includes(needle)
    })
  }, [members, q, filter])

  return (
    <div className="px-4 pt-5 pb-16 sm:px-8 lg:px-11 xl:pl-[46px]">
      <PageHeader
        icon={<UsersRound size={25} strokeWidth={1.8} />}
        title="Members"
        lead="Meet the people of OpenBerlyx Community. Every profile here belongs to a real account."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" icon={<RefreshCw size={16} aria-hidden />} loading={refreshing} onClick={() => { setRefreshing(true); void load() }}>
              Refresh
            </Button>
            {user ? (
              <ButtonLink to="/discover" variant="primary">
                People like you
              </ButtonLink>
            ) : (
              <ButtonLink to="/register" variant="primary" icon={<UserPlus size={16} aria-hidden />}>
                Create account
              </ButtonLink>
            )}
          </div>
        }
      />

      {ready && !user && (
        <section className="card mt-6 flex flex-wrap items-center justify-between gap-3 p-5" aria-label="Join the community">
          <p className="text-[15px] leading-snug text-ink-2">
            Create a free account to post, join spaces, follow projects and send messages.{' '}
            <Link to="/login" className="rounded font-bold text-primary hover:underline">
              Already a member? Sign in
            </Link>
          </p>
          <ButtonLink to="/register" size="sm" variant="primary">
            Join the community
          </ButtonLink>
        </section>
      )}

      <div className="mt-7 flex flex-wrap items-end gap-3">
        <div className="min-w-[220px] flex-1">
          <TextField
            label="Search members"
            hideLabel
            type="search"
            placeholder="Search by name, place, headline or interest"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>
      <div className="mt-3">
        <PillBar label="Member filters">
          <PillButton active={filter === 'all'} onClick={() => setFilter('all')}>
            All members ({members.length})
          </PillButton>
          <PillButton active={filter === 'online'} onClick={() => setFilter('online')}>
            Online now ({onlineCount})
          </PillButton>
        </PillBar>
      </div>

      {loading ? (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Loading members">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="card flex flex-col items-center space-y-3 p-5" aria-hidden>
              <Skeleton round className="h-[88px] w-[88px]" />
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3.5 w-44" />
              <Skeleton className="h-6 w-40 rounded-full!" />
              <Skeleton className="mt-3 h-8 w-full" />
            </div>
          ))}
        </div>
      ) : error && !members.length ? (
        <div className="mt-6 max-w-xl space-y-3">
          <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-[14px] font-semibold text-danger">
            {error}
          </p>
          <Button variant="outline" icon={<RefreshCw size={16} aria-hidden />} onClick={() => void load()}>
            Try again
          </Button>
        </div>
      ) : filtered.length ? (
        <>
          <p className="mt-5 text-[14px] font-semibold text-ink-2" aria-live="polite">
            {filtered.length} {filtered.length === 1 ? 'member' : 'members'}{' '}
            <span className="font-medium text-ink-3">· updates automatically</span>
          </p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((m) => (
              <MemberCard key={m.id} member={m} />
            ))}
          </div>
        </>
      ) : (
        <div className="mt-8 max-w-xl">
          <EmptyState
            icon={<SearchX size={26} />}
            title={members.length ? (filter === 'online' ? 'Nobody is online right now' : 'No members match that search') : 'No members yet'}
            body={
              members.length
                ? filter === 'online'
                  ? 'Show all members, or check back in a little while.'
                  : 'Try a different word, or clear the search to see every member.'
                : 'Create the first account. Members appear here as soon as they sign up.'
            }
            action={
              members.length ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setQ('')
                    setFilter('all')
                  }}
                >
                  Clear filters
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
