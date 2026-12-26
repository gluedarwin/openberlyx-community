import { ArrowLeft, MessagesSquare, SearchX, SendHorizontal } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { EmptyState } from '../components/EmptyState'
import { Notice } from '../components/Notice'
import { Skeleton } from '../components/Skeleton'
import { ApiError, api, type Conversation, type Member, type Message } from '../lib/api'
import { cx } from '../lib/cx'
import { timeAgo } from '../lib/format'
import { Link, useRouter } from '../lib/router'
import { useApp } from '../lib/store'
import { useLive } from '../lib/useLive'

const MAX = 1000

const clock = (iso: string) => {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const today = new Date().toDateString() === d.toDateString()
  return today ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

export function MessagesPage({ id }: { id?: string }) {
  const { user, ready } = useApp()
  const { navigate, loc } = useRouter()
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [people, setPeople] = useState<Member[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')

  useEffect(() => {
    if (ready && !user) navigate(`/login?next=${encodeURIComponent(loc.path)}`, { replace: true })
  }, [ready, user, navigate, loc.path])

  const load = useCallback(async () => {
    if (!user) return
    try {
      const r = await api<{ conversations: Conversation[]; people: Member[] }>('/api/messages')
      setConversations(r.conversations)
      setPeople(r.people)
      setError('')
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not load your messages.')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    void load()
  }, [load])
  useLive(() => void load(), 10_000, Boolean(user))

  const needle = q.trim().toLowerCase()
  const filteredConversations = useMemo(
    () => conversations.filter((c) => !needle || c.user.name.toLowerCase().includes(needle)),
    [conversations, needle],
  )
  const otherPeople = useMemo(() => {
    const inThread = new Set(conversations.map((c) => c.user.id))
    return people.filter((p) => !inThread.has(p.id) && (!needle || [p.name, p.headline, ...p.interests].join(' ').toLowerCase().includes(needle)))
  }, [people, conversations, needle])

  if (!ready || !user) {
    return (
      <div className="grid min-h-[60dvh] place-items-center px-4 py-12 text-[15px] text-ink-2">
        {ready ? 'Taking you to sign in…' : 'Loading your messages…'}
      </div>
    )
  }

  return (
    <div className="flex h-[calc(100dvh-132px)] min-h-[520px] sm:h-[calc(100dvh-140px)]">
      <section
        className={cx('flex w-full flex-col border-r border-line md:w-[330px] md:flex-none', id && 'max-md:hidden')}
        aria-label="Conversations"
      >
        <div className="px-4 pt-5 pb-3 sm:px-5 sm:pt-6">
          <h1 tabIndex={-1} data-page-title className="flex items-center gap-2.5 text-[22px] font-semibold text-ink outline-none">
            <MessagesSquare size={24} strokeWidth={1.8} aria-hidden /> Messages
          </h1>
          <div className="mt-4">
            <label htmlFor="msg-search" className="sr-only">
              Search people
            </label>
            <input
              id="msg-search"
              type="search"
              className="input"
              placeholder="Search people"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-2 pb-4">
          {loading ? (
            <div className="space-y-3 px-3 py-2" aria-busy="true" aria-label="Loading conversations">
              {Array.from({ length: 3 }, (_, i) => (
                <div key={i} className="flex items-center gap-3" aria-hidden>
                  <Skeleton round className="h-11 w-11" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-3 w-40" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="px-3 py-4">
              <Notice kind="error">{error}</Notice>
            </div>
          ) : (
            <>
              {filteredConversations.length > 0 && (
                <ul aria-label="Conversations">
                  {filteredConversations.map(({ user: other, last, unread }) => (
                    <li key={other.id}>
                      <Link
                        to={`/messages/${encodeURIComponent(other.id)}`}
                        aria-current={other.id === id ? 'page' : undefined}
                        className="flex items-center gap-3 rounded-lg px-3 py-3 hover:bg-canvas aria-[current=page]:bg-select"
                      >
                        <Avatar name={other.name} size={44} online={other.online} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-2">
                            <span className={cx('truncate text-[15px] text-ink', unread ? 'font-extrabold' : 'font-semibold')}>{other.name}</span>
                            {last && <span className="flex-none text-[12px] text-ink-2">{clock(last.createdAt)}</span>}
                          </span>
                          <span className={cx('mt-0.5 block truncate text-[13.5px]', unread ? 'font-semibold text-ink' : 'text-ink-2')}>
                            {last ? `${last.mine ? 'You: ' : ''}${last.body}` : 'No messages yet'}
                          </span>
                        </span>
                        {unread > 0 && <span className="h-2.5 w-2.5 flex-none rounded-full bg-coral" role="img" aria-label={`${unread} unread`} />}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {otherPeople.length > 0 && (
                <>
                  <h2 className="mt-4 px-3 text-[12px] font-extrabold tracking-[0.06em] text-ink-3 uppercase">Start a new chat</h2>
                  <ul aria-label="Members">
                    {otherPeople.slice(0, 30).map((p) => (
                      <li key={p.id}>
                        <Link
                          to={`/messages/${encodeURIComponent(p.id)}`}
                          aria-current={p.id === id ? 'page' : undefined}
                          className="flex items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-canvas aria-[current=page]:bg-select"
                        >
                          <Avatar name={p.name} size={36} online={p.online} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[14.5px] font-semibold text-ink">{p.name}</span>
                            {p.headline && <span className="block truncate text-[13px] text-ink-3">{p.headline}</span>}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {!filteredConversations.length && !otherPeople.length && (
                <div className="px-3 py-6 text-[14px] text-ink-3">
                  {needle ? 'No member matches that search.' : 'No other members yet. When someone joins, you can message them here.'}
                </div>
              )}
            </>
          )}
        </div>
      </section>

      <section className={cx('min-w-0 flex-1 flex-col', id ? 'flex' : 'hidden md:flex')} aria-label="Conversation">
        {id ? (
          <Thread key={id} otherId={id} onActivity={() => void load()} />
        ) : (
          <div className="grid flex-1 place-items-center p-8">
            <div className="w-full max-w-md">
              <EmptyState
                icon={<MessagesSquare size={26} />}
                title="Pick a conversation"
                body="Choose a member on the left to read your messages, or start a new chat with someone."
              />
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

type ThreadData = { user: Member; messages: Message[] }

function Thread({ otherId, onActivity }: { otherId: string; onActivity: () => void }) {
  const [data, setData] = useState<ThreadData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  const scroller = useRef<HTMLDivElement>(null)
  const lastCount = useRef(0)

  const load = useCallback(async () => {
    try {
      const r = await api<ThreadData>(`/api/messages/${encodeURIComponent(otherId)}`)
      setData(r)
      setError('')
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not load this conversation.')
    } finally {
      setLoading(false)
    }
  }, [otherId])

  useEffect(() => {
    setLoading(true)
    setData(null)
    lastCount.current = 0
    void load()
  }, [load])
  useLive(() => void load(), 5_000, Boolean(data))

  const count = data?.messages.length ?? 0
  useEffect(() => {
    if (count > lastCount.current) {
      scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: lastCount.current === 0 ? 'auto' : 'smooth' })
    }
    lastCount.current = count
  }, [count])

  const send = async (e?: React.FormEvent) => {
    e?.preventDefault()
    setSendError('')
    const body = draft.trim()
    if (!body) {
      setSendError('Write a message first.')
      return
    }
    if (body.length > MAX) {
      setSendError('Keep the message under 1,000 characters.')
      return
    }
    setSending(true)
    try {
      await api('/api/messages', { method: 'POST', body: { toUserId: otherId, body } })
      setDraft('')
      await load()
      onActivity()
    } catch (err) {
      setSendError(err instanceof ApiError ? err.message : 'Could not send the message. Try again.')
    } finally {
      setSending(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4 p-6" aria-busy="true" aria-label="Loading conversation">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="h-12 w-1/2" />
      </div>
    )
  }

  if (!data) {
    return (
      <div className="grid flex-1 place-items-center p-8">
        <div className="w-full max-w-md">
          <EmptyState
            icon={<SearchX size={26} />}
            title="Conversation not found"
            body={error || 'That member does not exist.'}
            action={
              <Link to="/messages" className="btn btn-outline">
                Back to messages
              </Link>
            }
          />
        </div>
      </div>
    )
  }

  const { user: other, messages } = data

  return (
    <>
      <header className="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-6">
        <Link to="/messages" className="icon-btn on-light md:hidden" aria-label="Back to conversations">
          <ArrowLeft size={22} />
        </Link>
        <Avatar name={other.name} size={42} online={other.online} />
        <div className="min-w-0 flex-1">
          <Link to={`/members/${encodeURIComponent(other.id)}`} className="block truncate rounded text-[16px] font-bold text-ink hover:underline">
            {other.name}
          </Link>
          <p className="text-[13px] text-ink-3">{other.online ? 'Online now' : 'Offline'}</p>
        </div>
      </header>

      <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto px-4 py-5 sm:px-6" aria-live="polite" aria-label="Messages">
        {messages.length === 0 && (
          <p className="mx-auto max-w-sm rounded-lg bg-canvas px-4 py-3 text-center text-[14px] text-ink-2">
            No messages yet. Say hello to {other.name}.
          </p>
        )}
        {messages.map((m) => (
          <div key={m.id} className={cx('flex', m.mine ? 'justify-end' : 'justify-start')}>
            <div
              className={cx(
                'max-w-[80%] rounded-2xl px-4 py-2.5 text-[15px] leading-snug break-words whitespace-pre-wrap',
                m.mine ? 'rounded-br-md bg-select text-select-ink' : 'rounded-bl-md bg-pill text-ink',
              )}
            >
              <p>{m.body}</p>
              <p className={cx('mt-1 text-[11.5px] font-semibold', m.mine ? 'text-select-ink/70' : 'text-ink-3')} title={new Date(m.createdAt).toLocaleString()}>
                {clock(m.createdAt)}
                {m.mine ? ' · Sent' : ''}
              </p>
            </div>
          </div>
        ))}
        {messages.length > 0 && (
          <p className="pt-1 text-center text-[12px] text-ink-3">Last message {timeAgo(messages[messages.length - 1]!.createdAt)}</p>
        )}
      </div>

      <form onSubmit={send} className="border-t border-line px-4 py-3 sm:px-6" aria-label="Send a message">
        {sendError && (
          <div className="mb-2">
            <Notice kind="error">{sendError}</Notice>
          </div>
        )}
        <div className="flex items-end gap-2">
          <label htmlFor="msg-draft" className="sr-only">
            Message
          </label>
          <textarea
            id="msg-draft"
            className="textarea min-h-[46px]! flex-1"
            rows={1}
            value={draft}
            placeholder={`Message ${other.name}…`}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                void send()
              }
            }}
            aria-invalid={draft.length > MAX || undefined}
          />
          <Button type="submit" loading={sending} icon={<SendHorizontal size={16} aria-hidden />}>
            Send
          </Button>
        </div>
        <p className={cx('mt-1.5 text-[12.5px]', draft.length > MAX ? 'font-semibold text-danger' : 'text-ink-3')}>
          {draft.length}/{MAX} · Enter sends, Shift+Enter adds a new line
        </p>
      </form>
    </>
  )
}
