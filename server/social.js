// Social features: members, posts, spaces and direct messages.
// Every record here comes from a real account stored in data/db.json.
// There is no seed data: members, posts, spaces and messages start empty.

import { randomBytes } from 'node:crypto'

const ONLINE_MS = 5 * 60 * 1000 // a member counts as online for 5 minutes after their last request
const newId = (prefix) => `${prefix}_${randomBytes(6).toString('hex')}`
const nowIso = () => new Date().toISOString()

export function mountSocial(app, ctx) {
  const { db, persist, currentUser, allow } = ctx

  // ---------- helpers ----------
  const isOnline = (u) => Boolean(u && u.lastSeenAt) && Date.now() - u.lastSeenAt < ONLINE_MS
  const interestsOf = (u) => (Array.isArray(u && u.interests) ? u.interests : [])
  const findUser = (id) => db.users.find((u) => u.id === id) || null
  const findSpace = (id) => db.spaces.find((s) => s.id === id) || null

  function memberCard(u, viewer) {
    return {
      id: u.id,
      name: u.name,
      headline: u.headline || '',
      bio: u.bio || '',
      location: u.location || '',
      interests: interestsOf(u),
      online: isOnline(u),
      createdAt: u.createdAt,
      githubLogin: u.githubLogin || null,
      isSelf: Boolean(viewer && viewer.id === u.id),
    }
  }

  function postCard(p, viewer) {
    const a = findUser(p.authorId)
    const s = p.spaceId ? findSpace(p.spaceId) : null
    return {
      id: p.id,
      body: p.body,
      createdAt: p.createdAt,
      author: a
        ? { id: a.id, name: a.name, headline: a.headline || '', online: isOnline(a) }
        : { id: p.authorId, name: 'Former member', headline: '', online: false },
      space: s ? { id: s.id, name: s.name } : null,
      canDelete: Boolean(viewer && viewer.id === p.authorId),
    }
  }

  function spaceCard(s, viewer) {
    const members = db.memberships.filter((m) => m.spaceId === s.id)
    const posts = db.posts.filter((p) => p.spaceId === s.id)
    const creator = findUser(s.createdBy)
    let lastAt = s.createdAt
    for (const p of posts) if (p.createdAt > lastAt) lastAt = p.createdAt
    return {
      id: s.id,
      name: s.name,
      description: s.description || '',
      createdAt: s.createdAt,
      createdBy: creator ? { id: creator.id, name: creator.name } : null,
      memberCount: members.length,
      postCount: posts.length,
      joined: Boolean(viewer && members.some((m) => m.userId === viewer.id)),
      lastActivityAt: lastAt,
    }
  }

  // ---------- presence ----------
  app.post('/api/presence', (c) => {
    const user = currentUser(c)
    if (!user) return c.json({ ok: false })
    user.lastSeenAt = Date.now()
    persist()
    return c.json({ ok: true })
  })

  // ---------- members ----------
  app.get('/api/members', (c) => {
    const viewer = currentUser(c)
    const q = (c.req.query('q') || '').trim().toLowerCase()
    const onlineOnly = c.req.query('filter') === 'online'
    const postCounts = new Map()
    for (const p of db.posts) postCounts.set(p.authorId, (postCounts.get(p.authorId) || 0) + 1)
    const spaceCounts = new Map()
    for (const m of db.memberships) spaceCounts.set(m.userId, (spaceCounts.get(m.userId) || 0) + 1)

    const members = db.users
      .map((u) => ({
        ...memberCard(u, viewer),
        postCount: postCounts.get(u.id) || 0,
        spaceCount: spaceCounts.get(u.id) || 0,
      }))
      .filter((m) => {
        if (onlineOnly && !m.online) return false
        if (!q) return true
        return [m.name, m.headline, m.location, ...m.interests].join(' ').toLowerCase().includes(q)
      })
      .sort((a, b) => Number(b.online) - Number(a.online) || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

    return c.json({ members, total: db.users.length })
  })

  // People like you: real members ranked by shared interests. Guests see the newest members.
  app.get('/api/members/discover', (c) => {
    const viewer = currentUser(c)
    const mine = new Set(interestsOf(viewer).map((i) => i.toLowerCase()))
    const suggestions = db.users
      .filter((u) => (!viewer || u.id !== viewer.id))
      .map((u) => {
        const shared = interestsOf(u).filter((i) => mine.has(i.toLowerCase()))
        return { ...memberCard(u, viewer), shared }
      })
      .filter((m) => (viewer && mine.size > 0 ? m.shared.length > 0 : true))
      .sort(
        (a, b) =>
          b.shared.length - a.shared.length ||
          Number(b.online) - Number(a.online) ||
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      )
      .slice(0, 60)

    return c.json({ suggestions, hasInterests: mine.size > 0 })
  })

  app.get('/api/members/:id', (c) => {
    const viewer = currentUser(c)
    const u = findUser(c.req.param('id'))
    if (!u) return c.json({ error: 'That member does not exist.' }, 404)
    const posts = db.posts
      .filter((p) => p.authorId === u.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((p) => postCard(p, viewer))
    const spaces = db.memberships
      .filter((m) => m.userId === u.id)
      .map((m) => findSpace(m.spaceId))
      .filter(Boolean)
      .map((s) => spaceCard(s, viewer))
    return c.json({
      member: { ...memberCard(u, viewer), postCount: posts.length, spaceCount: spaces.length },
      posts,
      spaces,
    })
  })

  // ---------- posts ----------
  app.get('/api/posts', (c) => {
    const viewer = currentUser(c)
    const spaceId = c.req.query('spaceId') || ''
    const authorId = c.req.query('authorId') || ''
    const posts = db.posts
      .filter((p) => (!spaceId || p.spaceId === spaceId) && (!authorId || p.authorId === authorId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 100)
      .map((p) => postCard(p, viewer))
    return c.json({ posts })
  })

  app.post('/api/posts', async (c) => {
    const user = currentUser(c)
    if (!user) return c.json({ error: 'Sign in to post.' }, 401)
    if (!allow(`post:${user.id}`, 20, 10 * 60 * 1000)) return c.json({ error: 'You are posting too quickly. Try again in a few minutes.' }, 429)
    const data = await c.req.json().catch(() => null)
    const body = typeof data?.body === 'string' ? data.body.trim() : ''
    const spaceId = typeof data?.spaceId === 'string' && data.spaceId ? data.spaceId : null
    if (body.length < 1) return c.json({ error: 'Write something before you post.' }, 400)
    if (body.length > 2000) return c.json({ error: 'Keep the post under 2,000 characters.' }, 400)
    if (spaceId) {
      const space = findSpace(spaceId)
      if (!space) return c.json({ error: 'That space does not exist.' }, 404)
      // Posting in a space joins it.
      if (!db.memberships.some((m) => m.spaceId === spaceId && m.userId === user.id)) {
        db.memberships.push({ userId: user.id, spaceId, joinedAt: nowIso() })
      }
    }
    const post = { id: newId('p'), authorId: user.id, spaceId, body, createdAt: nowIso() }
    db.posts.push(post)
    persist()
    return c.json({ post: postCard(post, user) }, 201)
  })

  app.delete('/api/posts/:id', (c) => {
    const user = currentUser(c)
    if (!user) return c.json({ error: 'Sign in first.' }, 401)
    const post = db.posts.find((p) => p.id === c.req.param('id'))
    if (!post) return c.json({ error: 'That post does not exist.' }, 404)
    if (post.authorId !== user.id) return c.json({ error: 'You can only delete your own posts.' }, 403)
    db.posts = db.posts.filter((p) => p.id !== post.id)
    persist()
    return c.json({ ok: true })
  })

  // ---------- spaces ----------
  app.get('/api/spaces', (c) => {
    const viewer = currentUser(c)
    const spaces = db.spaces
      .map((s) => spaceCard(s, viewer))
      .sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt) || b.createdAt.localeCompare(a.createdAt))
    return c.json({ spaces })
  })

  app.post('/api/spaces', async (c) => {
    const user = currentUser(c)
    if (!user) return c.json({ error: 'Sign in to create a space.' }, 401)
    if (!allow(`space:${user.id}`, 5, 10 * 60 * 1000)) return c.json({ error: 'You are creating spaces too quickly. Try again in a few minutes.' }, 429)
    const data = await c.req.json().catch(() => null)
    const name = typeof data?.name === 'string' ? data.name.trim().replace(/\s+/g, ' ') : ''
    const description = typeof data?.description === 'string' ? data.description.trim() : ''
    if (name.length < 3 || name.length > 40) return c.json({ error: 'Use a space name of 3 to 40 characters.' }, 400)
    if (description.length > 300) return c.json({ error: 'Keep the description under 300 characters.' }, 400)
    if (db.spaces.some((s) => s.name.toLowerCase() === name.toLowerCase())) return c.json({ error: 'A space with this name already exists.' }, 409)
    const space = { id: newId('s'), name, description, createdBy: user.id, createdAt: nowIso() }
    db.spaces.push(space)
    db.memberships.push({ userId: user.id, spaceId: space.id, joinedAt: nowIso() })
    persist()
    return c.json({ space: spaceCard(space, user) }, 201)
  })

  app.get('/api/spaces/:id', (c) => {
    const viewer = currentUser(c)
    const space = findSpace(c.req.param('id'))
    if (!space) return c.json({ error: 'That space does not exist.' }, 404)
    const members = db.memberships
      .filter((m) => m.spaceId === space.id)
      .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt))
      .map((m) => findUser(m.userId))
      .filter(Boolean)
      .map((u) => memberCard(u, viewer))
    const posts = db.posts
      .filter((p) => p.spaceId === space.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((p) => postCard(p, viewer))
    return c.json({ space: spaceCard(space, viewer), members, posts })
  })

  app.post('/api/spaces/:id/join', (c) => {
    const user = currentUser(c)
    if (!user) return c.json({ error: 'Sign in to join a space.' }, 401)
    const space = findSpace(c.req.param('id'))
    if (!space) return c.json({ error: 'That space does not exist.' }, 404)
    if (!db.memberships.some((m) => m.spaceId === space.id && m.userId === user.id)) {
      db.memberships.push({ userId: user.id, spaceId: space.id, joinedAt: nowIso() })
      persist()
    }
    return c.json({ space: spaceCard(space, user) })
  })

  app.post('/api/spaces/:id/leave', (c) => {
    const user = currentUser(c)
    if (!user) return c.json({ error: 'Sign in first.' }, 401)
    const space = findSpace(c.req.param('id'))
    if (!space) return c.json({ error: 'That space does not exist.' }, 404)
    const before = db.memberships.length
    db.memberships = db.memberships.filter((m) => !(m.spaceId === space.id && m.userId === user.id))
    if (db.memberships.length !== before) persist()
    return c.json({ space: spaceCard(space, user) })
  })

  // ---------- direct messages ----------
  const unreadCount = (userId) => db.messages.filter((m) => m.toId === userId && m.fromId !== userId && !m.readAt).length

  app.get('/api/messages/unread', (c) => {
    const user = currentUser(c)
    return c.json({ count: user ? unreadCount(user.id) : 0 })
  })

  app.get('/api/messages', (c) => {
    const user = currentUser(c)
    if (!user) return c.json({ error: 'Sign in to see your messages.' }, 401)
    const byOther = new Map()
    for (const m of db.messages) {
      if (m.fromId !== user.id && m.toId !== user.id) continue
      const otherId = m.fromId === user.id ? m.toId : m.fromId
      if (!byOther.has(otherId)) byOther.set(otherId, [])
      byOther.get(otherId).push(m)
    }
    const conversations = [...byOther.entries()]
      .map(([otherId, msgs]) => {
        const other = findUser(otherId)
        if (!other) return null
        msgs.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        const last = msgs[msgs.length - 1]
        const unread = msgs.filter((m) => m.toId === user.id && !m.readAt).length
        return {
          user: memberCard(other, user),
          last: last ? { body: last.body, createdAt: last.createdAt, mine: last.fromId === user.id } : null,
          unread,
        }
      })
      .filter(Boolean)
      .sort((a, b) => (b.last?.createdAt || '').localeCompare(a.last?.createdAt || ''))

    const people = db.users
      .filter((u) => u.id !== user.id)
      .map((u) => memberCard(u, user))
      .sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name))

    return c.json({ conversations, people })
  })

  app.get('/api/messages/:userId', (c) => {
    const user = currentUser(c)
    if (!user) return c.json({ error: 'Sign in to see your messages.' }, 401)
    const other = findUser(c.req.param('userId'))
    if (!other) return c.json({ error: 'That member does not exist.' }, 404)
    if (other.id === user.id) return c.json({ error: 'You cannot message yourself.' }, 400)
    let changed = false
    const thread = db.messages
      .filter((m) => (m.fromId === user.id && m.toId === other.id) || (m.fromId === other.id && m.toId === user.id))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    for (const m of thread) {
      if (m.toId === user.id && !m.readAt) {
        m.readAt = nowIso()
        changed = true
      }
    }
    if (changed) persist()
    return c.json({
      user: memberCard(other, user),
      messages: thread.slice(-200).map((m) => ({ id: m.id, body: m.body, createdAt: m.createdAt, mine: m.fromId === user.id })),
    })
  })

  app.post('/api/messages', async (c) => {
    const user = currentUser(c)
    if (!user) return c.json({ error: 'Sign in to send messages.' }, 401)
    if (!allow(`msg:${user.id}`, 40, 5 * 60 * 1000)) return c.json({ error: 'You are sending messages too quickly. Slow down a little.' }, 429)
    const data = await c.req.json().catch(() => null)
    const toUserId = typeof data?.toUserId === 'string' ? data.toUserId : ''
    const body = typeof data?.body === 'string' ? data.body.trim() : ''
    const other = findUser(toUserId)
    if (!other) return c.json({ error: 'That member does not exist.' }, 404)
    if (other.id === user.id) return c.json({ error: 'You cannot message yourself.' }, 400)
    if (body.length < 1) return c.json({ error: 'Write a message first.' }, 400)
    if (body.length > 1000) return c.json({ error: 'Keep the message under 1,000 characters.' }, 400)
    const msg = { id: newId('m'), fromId: user.id, toId: other.id, body, createdAt: nowIso(), readAt: null }
    db.messages.push(msg)
    persist()
    return c.json({ message: { id: msg.id, body: msg.body, createdAt: msg.createdAt, mine: true } }, 201)
  })
}
