import {
  ArrowLeft,
  BookOpen,
  CircleDot,
  Clock,
  Download,
  Eye,
  GitBranch,
  GitFork,
  MessageSquarePlus,
  Package,
  RefreshCw,
  Scale,
  Send,
  Star,
  Tag,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { Button, ButtonLink } from '../components/Button'
import { EmptyState } from '../components/EmptyState'
import { TextArea, TextField } from '../components/Field'
import { Notice } from '../components/Notice'
import { PillBar, PillButton } from '../components/Pill'
import { Skeleton } from '../components/Skeleton'
import { ApiError, api, type Issue, type Release, type Repo } from '../lib/api'
import { formatBytes, formatDate, timeAgo } from '../lib/format'
import { Link } from '../lib/router'
import { useApp } from '../lib/store'
import { langColor } from './Projects'

type Tab = 'overview' | 'releases' | 'issues'

const errText = (e: unknown, fallback: string) => (e instanceof ApiError ? e.message : fallback)

function Row({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="flex items-center gap-1.5 text-ink-3">
        {icon} {label}
      </dt>
      <dd className="text-right font-bold text-ink">{value}</dd>
    </div>
  )
}

export function ProjectPage({ name }: { name: string }) {
  const { user, toast } = useApp()
  const base = `/api/github/repos/${encodeURIComponent(name)}`

  const [repo, setRepo] = useState<Repo | null>(null)
  const [readme, setReadme] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const loadedFor = useRef('')
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [tab, setTab] = useState<Tab>('overview')

  const [releases, setReleases] = useState<Release[] | null>(null)
  const [relLoading, setRelLoading] = useState(false)
  const [relError, setRelError] = useState('')
  const [relReload, setRelReload] = useState(0)

  const [issueState, setIssueState] = useState<'open' | 'closed'>('open')
  const [issues, setIssues] = useState<Issue[]>([])
  const [issuesLoading, setIssuesLoading] = useState(false)
  const [issuesError, setIssuesError] = useState('')
  const [issuesReload, setIssuesReload] = useState(0)

  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [issueBody, setIssueBody] = useState('')
  const [formError, setFormError] = useState('')
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    let alive = true
    if (loadedFor.current !== name) {
      setLoading(true)
      setRepo(null)
      setReadme(null)
    }
    setError('')
    Promise.all([api<{ repo: Repo }>(base), api<{ html: string | null }>(`${base}/readme`)])
      .then(([r, rm]) => {
        if (!alive) return
        loadedFor.current = name
        setRepo(r.repo)
        setReadme(rm.html)
      })
      .catch((e) => {
        if (alive) setError(errText(e, 'Could not load this project.'))
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [base, name, reload])

  useEffect(() => {
    if (tab !== 'releases') return
    let alive = true
    setRelLoading(true)
    setRelError('')
    api<{ releases: Release[] }>(`${base}/releases`)
      .then((r) => {
        if (alive) setReleases(r.releases)
      })
      .catch((e) => {
        if (alive) setRelError(errText(e, 'Could not load releases.'))
      })
      .finally(() => {
        if (alive) setRelLoading(false)
      })
    return () => {
      alive = false
    }
  }, [tab, base, relReload])

  useEffect(() => {
    if (tab !== 'issues') return
    let alive = true
    setIssuesLoading(true)
    setIssuesError('')
    api<{ issues: Issue[] }>(`${base}/issues?state=${issueState}`)
      .then((r) => {
        if (alive) setIssues(r.issues)
      })
      .catch((e) => {
        if (alive) setIssuesError(errText(e, 'Could not load issues.'))
      })
      .finally(() => {
        if (alive) setIssuesLoading(false)
      })
    return () => {
      alive = false
    }
  }, [tab, base, issueState, issuesReload])

  // Live updates: poll the active section while the tab is visible.
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState !== 'visible') return
      if (tab === 'overview') setReload((n) => n + 1)
      else if (tab === 'releases') setRelReload((n) => n + 1)
      else setIssuesReload((n) => n + 1)
    }
    const id = window.setInterval(tick, tab === 'issues' ? 15_000 : 30_000)
    window.addEventListener('focus', tick)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('focus', tick)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [tab])

  const createIssue = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError('')
    if (title.trim().length < 3) {
      setFormError('The title must be at least 3 characters.')
      return
    }
    setCreating(true)
    try {
      await api(`${base}/issues`, { method: 'POST', body: { title: title.trim(), body: issueBody.trim() } })
      toast(`Issue created on ${name}.`)
      setTitle('')
      setIssueBody('')
      setShowForm(false)
      if (issueState !== 'open') {
        setIssues([])
        setIssueState('open')
      } else setIssuesReload((n) => n + 1)
    } catch (err) {
      setFormError(errText(err, 'Could not create the issue.'))
    } finally {
      setCreating(false)
    }
  }

  if (loading) {
    return (
      <div className="px-4 pt-6 pb-16 sm:px-8 lg:px-11 xl:pl-[46px]" aria-busy="true" aria-label="Loading project">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-5 h-8 w-64" />
        <Skeleton className="mt-3 h-4 w-full max-w-xl" />
        <Skeleton className="mt-2 h-4 w-2/3 max-w-md" />
        <div className="mt-8 flex gap-2">
          <Skeleton className="h-8 w-28 rounded-md!" />
          <Skeleton className="h-8 w-24 rounded-md!" />
          <Skeleton className="h-8 w-24 rounded-md!" />
        </div>
        <div className="card mt-6 h-64 p-6">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="mt-4 h-4 w-full" />
          <Skeleton className="mt-2 h-4 w-5/6" />
          <Skeleton className="mt-2 h-4 w-3/4" />
        </div>
      </div>
    )
  }

  if (!repo) {
    return (
      <div className="px-4 pt-6 pb-16 sm:px-8 lg:px-11 xl:pl-[46px]">
        <Link to="/projects" className="inline-flex items-center gap-1.5 rounded text-[14px] font-bold text-ink-2 hover:text-ink">
          <ArrowLeft size={16} aria-hidden /> All projects
        </Link>
        <div className="mt-6 max-w-xl space-y-3">
          <Notice kind="error">{error || 'Project not found.'}</Notice>
          <div className="flex gap-2">
            <Button variant="outline" icon={<RefreshCw size={16} aria-hidden />} onClick={() => setReload((n) => n + 1)}>
              Try again
            </Button>
            <ButtonLink to="/projects" variant="secondary">
              Back to projects
            </ButtonLink>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="px-4 pt-5 pb-16 sm:px-8 lg:px-11 xl:pl-[46px]">
      <Link to="/projects" className="inline-flex items-center gap-1.5 rounded text-[14px] font-bold text-ink-2 hover:text-ink">
        <ArrowLeft size={16} aria-hidden /> All projects
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 tabIndex={-1} data-page-title className="text-[26px] leading-tight font-extrabold break-words text-ink outline-none sm:text-[30px]">
            {repo.name}
          </h1>
          <p className="mt-1.5 max-w-2xl text-[15.5px] leading-snug text-ink-2">{repo.description || 'No description.'}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13.5px] font-semibold text-ink-2">
            {repo.language && (
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: langColor(repo.language) }} aria-hidden />
                {repo.language}
              </span>
            )}
            <span className="flex items-center gap-1">
              <Star size={14} aria-hidden /> {repo.stars}
            </span>
            <span className="flex items-center gap-1">
              <GitFork size={14} aria-hidden /> {repo.forks}
            </span>
            <span className="flex items-center gap-1">
              <CircleDot size={14} aria-hidden /> {repo.openIssues} open
            </span>
            <span className="flex items-center gap-1">
              <Clock size={14} aria-hidden /> Updated {timeAgo(repo.updatedAt)}
            </span>
            {repo.archived && <span className="chip chip-soft">Archived</span>}
            {repo.fork && <span className="chip chip-soft">Fork</span>}
          </div>
          {repo.topics.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {repo.topics.map((t) => (
                <li key={t}>
                  <span className="chip chip-soft text-[12px]">{t}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`${base}/download/source?format=zip`} className="btn btn-primary" download>
            <Download size={17} aria-hidden /> Source .zip
          </a>
          <a href={`${base}/download/source?format=tar.gz`} className="btn btn-outline" download>
            <Download size={17} aria-hidden /> Source .tar.gz
          </a>
        </div>
      </div>

      <div className="mt-7">
        <PillBar label="Project sections">
          <PillButton active={tab === 'overview'} onClick={() => setTab('overview')}>
            <BookOpen size={15} aria-hidden /> Overview
          </PillButton>
          <PillButton active={tab === 'releases'} onClick={() => setTab('releases')}>
            <Package size={15} aria-hidden /> Releases
          </PillButton>
          <PillButton active={tab === 'issues'} onClick={() => setTab('issues')}>
            <CircleDot size={15} aria-hidden /> Issues
          </PillButton>
        </PillBar>
      </div>

      {tab === 'overview' && (
        <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
          <section className="card min-w-0 p-5 sm:p-7" aria-label="README">
            {readme ? (
              <div className="markdown-body" dangerouslySetInnerHTML={{ __html: readme }} />
            ) : (
              <EmptyState icon={<BookOpen size={26} />} title="No README" body="This project has no README file yet." />
            )}
          </section>
          <aside className="space-y-5">
            <section className="card p-5" aria-label="About">
              <h2 className="text-[13px] font-extrabold tracking-[0.06em] text-ink-2 uppercase">About</h2>
              <dl className="mt-3 space-y-2.5 text-[14px]">
                <Row icon={<GitBranch size={15} aria-hidden />} label="Branch" value={repo.defaultBranch} />
                <Row icon={<Scale size={15} aria-hidden />} label="License" value={repo.license || 'None'} />
                <Row icon={<Star size={15} aria-hidden />} label="Stars" value={repo.stars} />
                <Row icon={<GitFork size={15} aria-hidden />} label="Forks" value={repo.forks} />
                <Row icon={<Eye size={15} aria-hidden />} label="Watchers" value={repo.watchers} />
                <Row icon={<CircleDot size={15} aria-hidden />} label="Open issues" value={repo.openIssues} />
                <Row icon={<Clock size={15} aria-hidden />} label="Created" value={formatDate(repo.createdAt)} />
                <Row icon={<Clock size={15} aria-hidden />} label="Updated" value={formatDate(repo.updatedAt)} />
                <Row icon={<Download size={15} aria-hidden />} label="Size" value={formatBytes(repo.size * 1024)} />
              </dl>
              {repo.homepage && (
                <p className="mt-4 border-t border-line pt-3 text-[13.5px] break-all text-ink-2">
                  <span className="font-bold text-ink">Homepage:</span> {repo.homepage}
                </p>
              )}
            </section>
            <section className="card p-5" aria-label="Downloads">
              <h2 className="text-[13px] font-extrabold tracking-[0.06em] text-ink-2 uppercase">Downloads</h2>
              <div className="mt-3 flex flex-col gap-2">
                <a href={`${base}/download/source?format=zip`} className="btn btn-outline w-full" download>
                  <Download size={16} aria-hidden /> Source code (.zip)
                </a>
                <a href={`${base}/download/source?format=tar.gz`} className="btn btn-outline w-full" download>
                  <Download size={16} aria-hidden /> Source code (.tar.gz)
                </a>
              </div>
              <p className="mt-3 text-[12.5px] leading-snug text-ink-3">Downloads are sent through this site, so you do not leave OpenBerlyx Community.</p>
            </section>
          </aside>
        </div>
      )}

      {tab === 'releases' && (
        <div className="mt-6 max-w-4xl space-y-4">
          {relLoading && !releases ? (
            Array.from({ length: 2 }, (_, i) => (
              <div key={i} className="card space-y-3 p-5" aria-hidden>
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-3.5 w-56" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-4/5" />
              </div>
            ))
          ) : relError && !releases?.length ? (
            <div className="space-y-3">
              <Notice kind="error">{relError}</Notice>
              <Button variant="outline" icon={<RefreshCw size={16} aria-hidden />} onClick={() => setRelReload((n) => n + 1)}>
                Try again
              </Button>
            </div>
          ) : releases && releases.length ? (
            releases.map((rel) => (
              <article key={rel.id} className="card p-5 animate-fade-up">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-[18px] font-extrabold break-words text-ink">{rel.name}</h2>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13.5px] font-semibold text-ink-3">
                      <span className="inline-flex items-center gap-1">
                        <Tag size={13} aria-hidden /> {rel.tag}
                      </span>
                      <span aria-hidden>·</span>
                      <span>{formatDate(rel.publishedAt || rel.createdAt)}</span>
                    </p>
                  </div>
                  {rel.prerelease && <span className="chip chip-soft">Pre-release</span>}
                </div>
                {rel.body && <div className="mt-3 text-[14.5px] leading-relaxed whitespace-pre-wrap text-ink-2">{rel.body}</div>}
                {rel.assets.length > 0 && (
                  <ul className="mt-4 space-y-2">
                    {rel.assets.map((a) => (
                      <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-canvas px-3 py-2">
                        <div className="min-w-0">
                          <p className="truncate text-[14px] font-bold text-ink">{a.name}</p>
                          <p className="text-[12.5px] text-ink-3">
                            {formatBytes(a.size)} · {a.downloadCount} {a.downloadCount === 1 ? 'download' : 'downloads'}
                          </p>
                        </div>
                        <a href={`${base}/releases/assets/${a.id}/download`} className="btn btn-primary btn-sm" download>
                          <Download size={15} aria-hidden /> Download
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                  <a href={`${base}/download/source?format=zip&ref=${encodeURIComponent(rel.tag)}`} className="btn btn-outline btn-sm" download>
                    <Download size={15} aria-hidden /> Source .zip
                  </a>
                  <a href={`${base}/download/source?format=tar.gz&ref=${encodeURIComponent(rel.tag)}`} className="btn btn-outline btn-sm" download>
                    <Download size={15} aria-hidden /> Source .tar.gz
                  </a>
                </div>
              </article>
            ))
          ) : (
            <EmptyState
              icon={<Package size={26} />}
              title="No releases yet"
              body="This project has not published a release. You can still download the source code."
              action={
                <a href={`${base}/download/source?format=zip`} className="btn" download>
                  <Download size={16} aria-hidden /> Download source .zip
                </a>
              }
            />
          )}
        </div>
      )}

      {tab === 'issues' && (
        <div className="mt-6 max-w-4xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <PillBar label="Issue state">
              <PillButton
                active={issueState === 'open'}
                onClick={() => {
                  if (issueState !== 'open') setIssues([])
                  setIssueState('open')
                }}
              >
                <CircleDot size={15} aria-hidden /> Open
              </PillButton>
              <PillButton
                active={issueState === 'closed'}
                onClick={() => {
                  if (issueState !== 'closed') setIssues([])
                  setIssueState('closed')
                }}
              >
                Closed
              </PillButton>
            </PillBar>
            {user ? (
              <Button
                variant={showForm ? 'secondary' : 'primary'}
                icon={showForm ? <X size={16} aria-hidden /> : <MessageSquarePlus size={16} aria-hidden />}
                onClick={() => {
                  setShowForm((v) => !v)
                  setFormError('')
                }}
              >
                {showForm ? 'Cancel' : 'New issue'}
              </Button>
            ) : (
              <ButtonLink to={`/login?next=${encodeURIComponent(`/projects/${name}`)}`} variant="outline">
                Sign in to open an issue
              </ButtonLink>
            )}
          </div>

          {user && showForm && (
            <form onSubmit={createIssue} className="card mt-4 space-y-4 p-5 animate-fade-up" aria-label="New issue">
              <h2 className="text-[17px] font-bold text-ink">Open a new issue</h2>
              {!user.hasGithubToken && !user.hasServerToken && (
                <Notice kind="info">
                  This site has no shared GitHub token. Add your own token in Account settings to create issues.
                </Notice>
              )}
              {formError && <Notice kind="error">{formError}</Notice>}
              <TextField
                label="Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={200}
                placeholder="Short summary of the problem"
              />
              <TextArea
                label="Description"
                value={issueBody}
                onChange={(e) => setIssueBody(e.target.value)}
                rows={5}
                maxLength={10000}
                placeholder="What happened? What did you expect?"
                hint={`${issueBody.length}/10000`}
              />
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setShowForm(false)}>
                  Cancel
                </Button>
                <Button type="submit" loading={creating} icon={<Send size={16} aria-hidden />}>
                  Create issue
                </Button>
              </div>
            </form>
          )}

          <div className="mt-5 space-y-3">
            {issuesLoading && !issues.length ? (
              Array.from({ length: 3 }, (_, i) => (
                <div key={i} className="card space-y-2 p-4" aria-hidden>
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              ))
            ) : issuesError && !issues.length ? (
              <div className="space-y-3">
                <Notice kind="error">{issuesError}</Notice>
                <Button variant="outline" icon={<RefreshCw size={16} aria-hidden />} onClick={() => setIssuesReload((n) => n + 1)}>
                  Try again
                </Button>
              </div>
            ) : issues.length ? (
              issues.map((issue) => (
                <article key={issue.number} className="card p-4 animate-fade-up">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="min-w-0 text-[16px] leading-snug font-bold break-words text-ink">
                      <span className="font-semibold text-ink-3">#{issue.number}</span> {issue.title}
                    </h3>
                    <span className="chip chip-soft flex-none">{issue.state === 'open' ? 'Open' : 'Closed'}</span>
                  </div>
                  <p className="mt-1.5 text-[13px] text-ink-3">
                    Opened by <b className="font-semibold text-ink-2">{issue.author}</b> · {timeAgo(issue.createdAt)} · {issue.comments}{' '}
                    {issue.comments === 1 ? 'comment' : 'comments'}
                  </p>
                  {issue.labels.length > 0 && (
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {issue.labels.map((l) => (
                        <li key={l.name}>
                          <span className="chip chip-soft text-[12px]">
                            <span className="h-2 w-2 rounded-full" style={{ background: `#${l.color}` }} aria-hidden />
                            {l.name}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              ))
            ) : (
              <EmptyState
                icon={<CircleDot size={26} />}
                title={issueState === 'open' ? 'No open issues' : 'No closed issues'}
                body={
                  issueState === 'open'
                    ? 'Nothing is open right now. Found a problem? Open a new issue and tell the maintainer.'
                    : 'This project has no closed issues yet.'
                }
              />
            )}
          </div>
        </div>
      )}
    </div>
  )
}
