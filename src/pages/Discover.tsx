import { Compass, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { Button, ButtonLink } from '../components/Button'
import { EmptyState } from '../components/EmptyState'
import { MemberCard } from '../components/MemberCard'
import { Notice } from '../components/Notice'
import { PageHeader } from '../components/SectionHeader'
import { Skeleton } from '../components/Skeleton'
import { ApiError, api, type Member } from '../lib/api'
import { useApp } from '../lib/store'
import { useLive } from '../lib/useLive'

type Suggestion = Member & { shared: string[] }

export function DiscoverPage() {
  const { user, ready } = useApp()
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const [hasInterests, setHasInterests] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const r = await api<{ suggestions: Suggestion[]; hasInterests: boolean }>('/api/members/discover')
      setSuggestions(r.suggestions)
      setHasInterests(r.hasInterests)
      setError('')
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not load suggestions.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (user) void load()
  }, [user, load])
  useLive(() => void load(), 20_000, Boolean(user))

  return (
    <div className="px-4 pt-5 pb-16 sm:px-8 lg:px-11 xl:pl-[46px]">
      <PageHeader
        icon={<Compass size={25} strokeWidth={1.8} />}
        title="People like you"
        lead="Real members of OpenBerlyx Community who share your interests."
        actions={
          user ? (
            <Button variant="outline" icon={<RefreshCw size={16} aria-hidden />} onClick={() => void load()}>
              Refresh
            </Button>
          ) : undefined
        }
      />

      {ready && !user ? (
        <div className="mt-8 max-w-xl">
          <EmptyState
            icon={<Compass size={26} />}
            title="Sign in to see people like you"
            body="Suggestions use the interests on your profile. Create an account or sign in to get matches."
            action={<ButtonLink to="/login?next=%2Fdiscover">Sign in</ButtonLink>}
          />
        </div>
      ) : loading ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Loading suggestions">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="card flex flex-col items-center space-y-3 p-5" aria-hidden>
              <Skeleton round className="h-[88px] w-[88px]" />
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-6 w-40 rounded-full!" />
            </div>
          ))}
        </div>
      ) : error && !suggestions.length ? (
        <div className="mt-6 max-w-xl">
          <Notice kind="error">{error}</Notice>
        </div>
      ) : (
        <>
          {!hasInterests && (
            <div className="card mt-6 flex flex-wrap items-center justify-between gap-3 p-5">
              <p className="text-[15px] leading-snug text-ink-2">
                Add a few interests to your profile to get better matches. Until then, you see the newest members.
              </p>
              <ButtonLink to="/account" size="sm" variant="outline">
                Add interests
              </ButtonLink>
            </div>
          )}
          {hasInterests && !suggestions.length && (
            <div className="mt-6 max-w-xl">
              <Notice kind="info">No other member shares your interests yet. New members will show up here.</Notice>
            </div>
          )}
          {suggestions.length ? (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {suggestions.map((m) => (
                <MemberCard
                  key={m.id}
                  member={m}
                  shared={m.shared}
                  badge={m.shared.length ? `${m.shared.length} shared ${m.shared.length === 1 ? 'interest' : 'interests'}` : undefined}
                />
              ))}
            </div>
          ) : !hasInterests ? (
            <div className="mt-8 max-w-xl">
              <EmptyState
                icon={<Compass size={26} />}
                title="No other members yet"
                body="When more people join OpenBerlyx Community, they will show up here."
                action={<ButtonLink to="/members">See all members</ButtonLink>}
              />
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}
