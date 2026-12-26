import { Archive, Clock, Download, FolderGit2, GitFork, RefreshCw, SearchX, Star, Users } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { Avatar } from '../components/Avatar'
import { Button, ButtonLink } from '../components/Button'
import { EmptyState } from '../components/EmptyState'
import { SelectField, TextField } from '../components/Field'
import { Notice } from '../components/Notice'
import { PageHeader } from '../components/SectionHeader'
import { Skeleton } from '../components/Skeleton'
import { ApiError, api, type GithubProfile, type Repo } from '../lib/api'
import { compactNumber, timeAgo } from '../lib/format'
import { Link } from '../lib/router'

const LANG_COLORS: Record<string, string> = {
  TypeScript: '#3178c6',
  JavaScript: '#f1e05a',
  Python: '#3572A5',
  Go: '#00ADD8',
  Rust: '#dea584',
  HTML: '#e34c26',
  CSS: '#563d7c',
  Shell: '#89e051',
  C: '#8b949e',
  'C++': '#f34b7d',
  'C#': '#178600',
  Java: '#b07219',
  Ruby: '#701516',
  PHP: '#4F5D95',
  Vue: '#41b883',
  Svelte: '#ff3e00',
  Kotlin: '#A97BFF',
  Swift: '#F05138',
  Lua: '#000080',
  PowerShell: '#012456',
}

export const langColor = (language: string | null) => (language && LANG_COLORS[language]) || '#8fa1a7'

type SortKey = 'updated' | 'stars' | 'name'

export function ProjectsPage() {
  const [profile, setProfile] = useState<GithubProfile | null>(null)
  const [repos, setRepos] = useState<Repo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<SortKey>('updated')
  const [reload, setReload] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const freshRef = useRef(false)
  const hasDataRef = useRef(false)

  const refresh = () => {
    freshRef.current = true
    setRefreshing(true)
    setReload((n) => n + 1)
  }

  useEffect(() => {
    let alive = true
    const fresh = freshRef.current
    freshRef.current = false
    if (!hasDataRef.current) setLoading(true)
    setError('')
    const suffix = fresh ? '?fresh=1' : ''
    Promise.all([
      api<{ profile: GithubProfile }>(`/api/github/profile${suffix}`),
      api<{ repos: Repo[] }>(`/api/github/repos${suffix}`),
    ])
      .then(([p, r]) => {
        if (!alive) return
        hasDataRef.current = true
        setProfile(p.profile)
        setRepos(r.repos)
      })
      .catch((e) => {
        if (alive) setError(e instanceof ApiError ? e.message : 'Could not load projects from GitHub.')
      })
      .finally(() => {
        if (!alive) return
        setLoading(false)
        setRefreshing(false)
      })
    return () => {
      alive = false
    }
  }, [reload])

  // Live updates: poll while the tab is visible, and reload when it regains focus.
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState !== 'visible') return
      setReload((n) => n + 1)
    }
    const id = window.setInterval(tick, 20_000)
    window.addEventListener('focus', tick)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('focus', tick)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const xs = repos.filter(
      (r) =>
        !needle ||
        [r.name, r.description, r.language || '', ...r.topics].join(' ').toLowerCase().includes(needle),
    )
    if (sort === 'stars') return [...xs].sort((a, b) => b.stars - a.stars)
    if (sort === 'name') return [...xs].sort((a, b) => a.name.localeCompare(b.name))
    return [...xs].sort(
      (a, b) => new Date(b.pushedAt || b.updatedAt).getTime() - new Date(a.pushedAt || a.updatedAt).getTime(),
    )
  }, [repos, q, sort])

  return (
    <div className="px-4 pt-5 pb-16 sm:px-8 lg:px-11 xl:pl-[46px]">
      <PageHeader
        icon={<FolderGit2 size={25} strokeWidth={1.8} />}
        title="Projects"
        lead={
          profile
            ? `Open source work by ${profile.name} (@${profile.login}). Download the source, grab a release, or open an issue.`
            : 'Open source projects, releases and issues. Download the source, grab a release, or open an issue.'
        }
        actions={
          <Button variant="outline" icon={<RefreshCw size={16} aria-hidden />} loading={refreshing || loading} onClick={refresh}>
            Refresh
          </Button>
        }
      />

      {profile && (
        <section className="card mt-7 flex flex-col gap-4 p-5 sm:flex-row sm:items-center animate-fade-up" aria-label="GitHub profile">
          <Avatar src={profile.avatarUrl} name={profile.name} size={64} />
          <div className="min-w-0 flex-1">
            <h2 className="text-[18px] font-extrabold text-ink">
              {profile.name} <span className="font-semibold text-ink-3">@{profile.login}</span>
            </h2>
            <p className="mt-1 text-[14.5px] leading-snug text-ink-2">{profile.bio || 'Projects and releases, mirrored from GitHub.'}</p>
          </div>
          <dl className="flex flex-none gap-6 text-center">
            <div>
              <dt className="text-[12px] font-bold tracking-[0.05em] text-ink-3 uppercase">Repos</dt>
              <dd className="text-[19px] font-extrabold text-ink">{profile.publicRepos}</dd>
            </div>
            <div>
              <dt className="text-[12px] font-bold tracking-[0.05em] text-ink-3 uppercase">Followers</dt>
              <dd className="flex items-center justify-center gap-1 text-[19px] font-extrabold text-ink">
                <Users size={15} aria-hidden className="text-ink-3" />
                {compactNumber(profile.followers)}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] font-bold tracking-[0.05em] text-ink-3 uppercase">Following</dt>
              <dd className="text-[19px] font-extrabold text-ink">{profile.following}</dd>
            </div>
          </dl>
        </section>
      )}

      <div className="mt-7 flex flex-wrap items-end gap-3">
        <div className="min-w-[220px] flex-1">
          <TextField
            label="Search projects"
            hideLabel
            type="search"
            placeholder="Search projects, topics or language"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div className="w-[180px]">
          <SelectField
            label="Sort projects"
            hideLabel
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            options={[
              { value: 'updated', label: 'Recently updated' },
              { value: 'stars', label: 'Most stars' },
              { value: 'name', label: 'Name A–Z' },
            ]}
          />
        </div>
      </div>

      {loading ? (
        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Loading projects">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="card space-y-3 p-5" aria-hidden>
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-4/5" />
              <div className="flex gap-2 pt-2">
                <Skeleton className="h-6 w-16 rounded-full!" />
                <Skeleton className="h-6 w-20 rounded-full!" />
              </div>
              <Skeleton className="mt-3 h-8 w-full" />
            </div>
          ))}
        </div>
      ) : error && !repos.length ? (
        <div className="mt-6 max-w-xl space-y-3">
          <Notice kind="error">{error}</Notice>
          <Button variant="outline" icon={<RefreshCw size={16} aria-hidden />} onClick={refresh}>
            Try again
          </Button>
        </div>
      ) : filtered.length ? (
        <>
          <p className="mt-5 text-[14px] font-semibold text-ink-2" aria-live="polite">
            {filtered.length} {filtered.length === 1 ? 'project' : 'projects'} <span className="font-medium text-ink-3">· updates automatically</span>
          </p>
          <ul className="mt-3 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((r) => (
              <li key={r.id} className="card flex flex-col p-5 animate-fade-up">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="min-w-0 text-[17px] leading-snug font-bold break-words text-ink">
                    <Link to={`/projects/${encodeURIComponent(r.name)}`} className="rounded hover:underline">
                      {r.name}
                    </Link>
                  </h2>
                  {r.archived && (
                    <span className="chip chip-soft flex-none">
                      <Archive size={13} aria-hidden /> Archived
                    </span>
                  )}
                </div>
                <p className="mt-2 line-clamp-3 text-[14.5px] leading-snug text-ink-2">{r.description || 'No description.'}</p>
                {r.topics.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {r.topics.slice(0, 4).map((t) => (
                      <li key={t}>
                        <span className="chip chip-soft text-[12px]">{t}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] font-semibold text-ink-2">
                  {r.language && (
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: langColor(r.language) }} aria-hidden />
                      {r.language}
                    </span>
                  )}
                  <span className="flex items-center gap-1" title={`${r.stars} stars`}>
                    <Star size={14} aria-hidden /> {compactNumber(r.stars)}
                  </span>
                  <span className="flex items-center gap-1" title={`${r.forks} forks`}>
                    <GitFork size={14} aria-hidden /> {compactNumber(r.forks)}
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock size={14} aria-hidden /> {timeAgo(r.pushedAt || r.updatedAt)}
                  </span>
                </div>
                <div className="mt-auto flex flex-wrap gap-2 pt-5">
                  <ButtonLink to={`/projects/${encodeURIComponent(r.name)}`} size="sm" variant="primary">
                    View project
                  </ButtonLink>
                  <a
                    href={`/api/github/repos/${encodeURIComponent(r.name)}/download/source?format=zip`}
                    className="btn btn-outline btn-sm"
                    download
                  >
                    <Download size={15} aria-hidden /> Source .zip
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="mt-8 max-w-xl">
          <EmptyState
            icon={<SearchX size={26} />}
            title={repos.length ? 'No projects match that search' : 'No projects found'}
            body={
              repos.length
                ? 'Try a different word, or clear the search to see every project.'
                : 'This GitHub account has no public projects yet.'
            }
            action={
              repos.length ? (
                <Button variant="outline" onClick={() => setQ('')}>
                  Clear search
                </Button>
              ) : undefined
            }
          />
        </div>
      )}
    </div>
  )
}
