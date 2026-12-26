// OpenBerlyx Community server.
// A small, self-hosted Node server: it serves the built React app and the API,
// stores accounts in a JSON file, and talks to the GitHub REST API for the
// projects page. No Cloudflare, no iframes, no GitHub pop-ups.

import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { readFile, stat as statFile } from 'node:fs/promises'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { mountSocial } from './social.js'

const __dirname = dirname(fileURLToPath(import.meta.url))

// ---------- .env ----------
function loadEnv() {
  const p = resolve(__dirname, '../.env')
  if (!existsSync(p)) return
  for (const line of readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/)
    if (!m) continue
    let v = m[2]
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1)
    if (process.env[m[1]] === undefined) process.env[m[1]] = v
  }
}
loadEnv()

// ---------- config ----------
const PORT = Number(process.env.PORT || 3000)
const GH_USER = process.env.GITHUB_USER || 'gluedarwin'
const SERVER_TOKEN = (process.env.GITHUB_TOKEN || '').trim()
const COOKIE_SECURE = process.env.COOKIE_SECURE === '1' || process.env.COOKIE_SECURE === 'true'
const SESSION_TTL = 30 * 24 * 60 * 60 * 1000 // 30 days
const COOKIE = 'ob_session'
const CLIENT_DIR = resolve(__dirname, '../dist/client')

// ---------- tiny JSON database ----------
const DATA_DIR = process.env.DATA_DIR ? resolve(process.env.DATA_DIR) : resolve(__dirname, '../data')
mkdirSync(DATA_DIR, { recursive: true })
const DB_PATH = join(DATA_DIR, 'db.json')

function emptyDb() {
  return { users: [], sessions: [], posts: [], spaces: [], memberships: [], messages: [] }
}
function loadDb() {
  try {
    const parsed = JSON.parse(readFileSync(DB_PATH, 'utf8'))
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      posts: Array.isArray(parsed.posts) ? parsed.posts : [],
      spaces: Array.isArray(parsed.spaces) ? parsed.spaces : [],
      memberships: Array.isArray(parsed.memberships) ? parsed.memberships : [],
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
    }
  } catch {
    return emptyDb()
  }
}
let db = loadDb()
function persist() {
  const tmp = `${DB_PATH}.${process.pid}.tmp`
  writeFileSync(tmp, JSON.stringify(db, null, 2))
  renameSync(tmp, DB_PATH)
}

// ---------- crypto helpers ----------
const sha256 = (s) => createHash('sha256').update(s).digest('hex')

let keyCache = null
function getKey() {
  if (keyCache) return keyCache
  if (process.env.APP_SECRET) {
    keyCache = createHash('sha256').update(process.env.APP_SECRET).digest()
  } else {
    const p = join(DATA_DIR, 'secret.key')
    if (!existsSync(p)) writeFileSync(p, randomBytes(32).toString('hex'), { mode: 0o600 })
    keyCache = Buffer.from(readFileSync(p, 'utf8').trim(), 'hex')
  }
  return keyCache
}
function encrypt(plain) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', getKey(), iv)
  const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return Buffer.concat([iv, tag, ct]).toString('base64')
}
function decrypt(enc) {
  try {
    const raw = Buffer.from(enc, 'base64')
    const iv = raw.subarray(0, 12)
    const tag = raw.subarray(12, 28)
    const ct = raw.subarray(28)
    const d = createDecipheriv('aes-256-gcm', getKey(), iv)
    d.setAuthTag(tag)
    return Buffer.concat([d.update(ct), d.final()]).toString('utf8')
  } catch {
    return null
  }
}
function hashPassword(password, salt) {
  return scryptSync(password, salt, 64).toString('hex')
}
function checkPassword(user, password) {
  const expected = Buffer.from(user.passwordHash, 'hex')
  const actual = scryptSync(password, user.salt, 64)
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

// ---------- sessions ----------
function currentUser(c) {
  const token = getCookie(c, COOKIE)
  if (!token) return null
  const hash = sha256(token)
  const session = db.sessions.find((s) => s.hash === hash)
  if (!session || session.expiresAt < Date.now()) return null
  const user = db.users.find((u) => u.id === session.userId) || null
  // Track presence in memory so other members see who is online.
  if (user) user.lastSeenAt = Date.now()
  return user
}
function startSession(c, user) {
  const token = randomBytes(32).toString('hex')
  const now = Date.now()
  db.sessions = db.sessions.filter((s) => s.expiresAt > now)
  db.sessions.push({ hash: sha256(token), userId: user.id, createdAt: now, expiresAt: now + SESSION_TTL })
  persist()
  setCookie(c, COOKIE, token, {
    httpOnly: true,
    sameSite: 'Lax',
    path: '/',
    maxAge: SESSION_TTL / 1000,
    secure: COOKIE_SECURE,
  })
}
function endSession(c) {
  const token = getCookie(c, COOKIE)
  if (token) {
    const hash = sha256(token)
    db.sessions = db.sessions.filter((s) => s.hash !== hash)
    persist()
  }
  deleteCookie(c, COOKIE, { path: '/' })
}
function publicUser(u) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    bio: u.bio || '',
    headline: u.headline || '',
    location: u.location || '',
    interests: Array.isArray(u.interests) ? u.interests : [],
    createdAt: u.createdAt,
    githubLogin: u.githubLogin || null,
    hasGithubToken: Boolean(u.githubToken),
    hasServerToken: Boolean(SERVER_TOKEN),
  }
}

// ---------- simple rate limit ----------
const limitHits = new Map()
function allow(key, limit, windowMs) {
  const now = Date.now()
  const arr = (limitHits.get(key) || []).filter((t) => now - t < windowMs)
  if (arr.length >= limit) {
    limitHits.set(key, arr)
    return false
  }
  arr.push(now)
  limitHits.set(key, arr)
  return true
}
function clientKey(c) {
  return (c.req.header('x-forwarded-for') || '').split(',')[0].trim() || c.req.header('x-real-ip') || 'local'
}

// ---------- GitHub API ----------
const GH = 'https://api.github.com'
const REPO_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/
const REF_RE = /^[A-Za-z0-9._/-]{1,120}$/

async function github(path, { token, accept, method = 'GET', body, redirect = 'follow', etag } = {}) {
  const headers = {
    Accept: accept || 'application/vnd.github+json',
    'User-Agent': 'openberlyx-community',
    'X-GitHub-Api-Version': '2022-11-28',
  }
  const t = token === undefined ? SERVER_TOKEN : token
  if (t) headers.Authorization = `Bearer ${t}`
  if (etag) headers['If-None-Match'] = etag
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  return fetch(`${GH}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    redirect,
  })
}
async function githubJson(path, opts) {
  const res = await github(path, opts)
  const text = await res.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = null
  }
  if (!res.ok) {
    const err = new Error((data && data.message) || `GitHub returned ${res.status}`)
    err.status = res.status
    err.rateRemaining = res.headers.get('x-ratelimit-remaining')
    throw err
  }
  return data
}
function friendlyGithubError(err) {
  const msg = err && err.message ? err.message : 'GitHub request failed.'
  if (err && err.status === 401) return 'GitHub rejected the token. Check the token in your account settings.'
  if (err && err.status === 403) {
    if (err.rateRemaining === '0') return 'GitHub rate limit reached. Try again later, or add a GitHub token in your account settings.'
    return `GitHub refused the request: ${msg}`
  }
  if (err && err.status === 404) return 'GitHub could not find that repository or resource.'
  if (err && err.status === 422) return msg
  return msg
}

// Short-lived cache with GitHub ETag support. Expired entries are revalidated
// with If-None-Match: a 304 answer refreshes the entry and does not count
// against the GitHub rate limit. `force` skips the TTL and asks GitHub now.
const cache = new Map()
async function cachedGithub(key, ttl, path, opts = {}, { force = false, text = false } = {}) {
  const hit = cache.get(key)
  if (hit && hit.pending) return hit.pending
  if (!force && hit && hit.has && hit.expires > Date.now()) return hit.data
  const prevEtag = hit && hit.etag ? hit.etag : null
  const stale = hit && hit.has ? { data: hit.data, etag: hit.etag || null } : null
  const pending = (async () => {
    try {
      const res = await github(path, prevEtag ? { ...opts, etag: prevEtag } : opts)
      if (res.status === 304 && stale) {
        cache.set(key, { ...stale, has: true, expires: Date.now() + ttl })
        return stale.data
      }
      if (text) {
        if (res.status === 404) {
          cache.set(key, { data: null, has: true, etag: null, expires: Date.now() + ttl })
          return null
        }
        if (!res.ok) {
          const err = new Error(`GitHub returned ${res.status}`)
          err.status = res.status
          err.rateRemaining = res.headers.get('x-ratelimit-remaining')
          throw err
        }
        const value = await res.text()
        cache.set(key, { data: value, has: true, etag: res.headers.get('etag') || null, expires: Date.now() + ttl })
        return value
      }
      const bodyText = await res.text()
      let data = null
      try {
        data = bodyText ? JSON.parse(bodyText) : null
      } catch {
        data = null
      }
      if (!res.ok) {
        const err = new Error((data && data.message) || `GitHub returned ${res.status}`)
        err.status = res.status
        err.rateRemaining = res.headers.get('x-ratelimit-remaining')
        throw err
      }
      cache.set(key, { data, has: true, etag: res.headers.get('etag') || null, expires: Date.now() + ttl })
      return data
    } catch (err) {
      // Keep the last good value for a moment so a short network error does not
      // empty the page; the next poll will try again.
      if (stale) cache.set(key, { ...stale, has: true, expires: Date.now() + 2000 })
      else cache.delete(key)
      throw err
    }
  })()
  cache.set(key, { ...(stale || {}), pending })
  return pending
}

const isFresh = (c) => c.req.query('fresh') === '1'

const mapRepo = (r) => ({
  id: r.id,
  name: r.name,
  fullName: r.full_name,
  description: r.description || '',
  homepage: r.homepage || null,
  language: r.language || null,
  stars: r.stargazers_count || 0,
  forks: r.forks_count || 0,
  openIssues: r.open_issues_count || 0,
  watchers: r.subscribers_count ?? r.watchers_count ?? 0,
  updatedAt: r.updated_at,
  pushedAt: r.pushed_at,
  createdAt: r.created_at,
  defaultBranch: r.default_branch || 'main',
  topics: Array.isArray(r.topics) ? r.topics : [],
  archived: Boolean(r.archived),
  fork: Boolean(r.fork),
  license: (r.license && (r.license.spdx_id || r.license.name)) || null,
  size: r.size || 0,
})
const mapAsset = (a) => ({
  id: a.id,
  name: a.name,
  size: a.size || 0,
  downloadCount: a.download_count || 0,
  contentType: a.content_type || 'application/octet-stream',
})
const mapRelease = (r) => ({
  id: r.id,
  tag: r.tag_name,
  name: r.name || r.tag_name,
  body: r.body || '',
  createdAt: r.created_at,
  publishedAt: r.published_at,
  prerelease: Boolean(r.prerelease),
  assets: Array.isArray(r.assets) ? r.assets.map(mapAsset) : [],
})
const mapIssue = (i) => ({
  number: i.number,
  title: i.title,
  state: i.state,
  author: (i.user && i.user.login) || 'unknown',
  createdAt: i.created_at,
  updatedAt: i.updated_at,
  comments: i.comments || 0,
  labels: (Array.isArray(i.labels) ? i.labels : []).map((l) =>
    typeof l === 'string' ? { name: l, color: '888888' } : { name: l.name, color: l.color || '888888' },
  ),
  body: i.body || '',
})

function repoParam(c) {
  const repo = c.req.param('repo')
  if (!repo || !REPO_RE.test(repo)) return null
  return repo
}
function githubFail(c, err) {
  const status = err && (err.status === 404 || err.status === 403 || err.status === 401) ? 502 : 502
  return c.json({ error: friendlyGithubError(err) }, status)
}

// ---------- app ----------
const app = new Hono()

// API answers are live GitHub data; do not let browsers cache them.
app.use('/api/*', async (c, next) => {
  await next()
  if (!c.req.path.includes('/download/') && !c.req.path.endsWith('/download')) c.header('Cache-Control', 'no-store')
})

app.get('/api/health', (c) => c.json({ ok: true, githubUser: GH_USER }))

// ---- auth ----
app.post('/api/auth/register', async (c) => {
  if (!allow(`register:${clientKey(c)}`, 10, 60 * 60 * 1000)) return c.json({ error: 'Too many attempts. Try again later.' }, 429)
  const data = await c.req.json().catch(() => null)
  const name = typeof data?.name === 'string' ? data.name.trim() : ''
  const email = typeof data?.email === 'string' ? data.email.trim().toLowerCase() : ''
  const password = typeof data?.password === 'string' ? data.password : ''
  if (name.length < 1 || name.length > 60) return c.json({ error: 'Enter a name between 1 and 60 characters.' }, 400)
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return c.json({ error: 'Enter a valid email address.' }, 400)
  if (password.length < 8 || password.length > 200) return c.json({ error: 'Use a password of at least 8 characters.' }, 400)
  if (db.users.some((u) => u.email === email)) return c.json({ error: 'An account with this email already exists.' }, 409)
  const salt = randomBytes(16).toString('hex')
  const user = {
    id: `u_${randomBytes(6).toString('hex')}`,
    name,
    email,
    bio: '',
    headline: '',
    location: '',
    interests: [],
    salt,
    passwordHash: hashPassword(password, salt),
    createdAt: new Date().toISOString(),
    lastSeenAt: Date.now(),
    githubToken: null,
    githubLogin: null,
  }
  db.users.push(user)
  persist()
  startSession(c, user)
  return c.json({ user: publicUser(user) }, 201)
})

app.post('/api/auth/login', async (c) => {
  if (!allow(`login:${clientKey(c)}`, 20, 15 * 60 * 1000)) return c.json({ error: 'Too many attempts. Try again later.' }, 429)
  const data = await c.req.json().catch(() => null)
  const email = typeof data?.email === 'string' ? data.email.trim().toLowerCase() : ''
  const password = typeof data?.password === 'string' ? data.password : ''
  const user = db.users.find((u) => u.email === email)
  if (!user || !password || !checkPassword(user, password)) return c.json({ error: 'Email or password is not correct.' }, 401)
  startSession(c, user)
  return c.json({ user: publicUser(user) })
})

app.post('/api/auth/logout', (c) => {
  endSession(c)
  return c.json({ ok: true })
})

app.get('/api/auth/me', (c) => {
  const user = currentUser(c)
  return c.json({ user: user ? publicUser(user) : null })
})

// ---- account ----
app.patch('/api/account', async (c) => {
  const user = currentUser(c)
  if (!user) return c.json({ error: 'Sign in first.' }, 401)
  const data = await c.req.json().catch(() => null)
  if (data && typeof data.name === 'string') {
    const name = data.name.trim()
    if (name.length < 1 || name.length > 60) return c.json({ error: 'Enter a name between 1 and 60 characters.' }, 400)
    user.name = name
  }
  if (data && typeof data.bio === 'string') {
    if (data.bio.length > 600) return c.json({ error: 'Keep the bio under 600 characters.' }, 400)
    user.bio = data.bio.trim()
  }
  if (data && typeof data.headline === 'string') {
    const headline = data.headline.trim()
    if (headline.length > 100) return c.json({ error: 'Keep the headline under 100 characters.' }, 400)
    user.headline = headline
  }
  if (data && typeof data.location === 'string') {
    const location = data.location.trim()
    if (location.length > 80) return c.json({ error: 'Keep the location under 80 characters.' }, 400)
    user.location = location
  }
  if (data && Array.isArray(data.interests)) {
    const seen = new Set()
    const interests = []
    for (const raw of data.interests) {
      if (typeof raw !== 'string') continue
      const value = raw.trim().replace(/\s+/g, ' ').slice(0, 30)
      const key = value.toLowerCase()
      if (!value || seen.has(key)) continue
      seen.add(key)
      interests.push(value)
    }
    if (interests.length > 8) return c.json({ error: 'Pick up to 8 interests.' }, 400)
    user.interests = interests
  }
  persist()
  return c.json({ user: publicUser(user) })
})

app.post('/api/account/password', async (c) => {
  const user = currentUser(c)
  if (!user) return c.json({ error: 'Sign in first.' }, 401)
  const data = await c.req.json().catch(() => null)
  const currentPassword = typeof data?.currentPassword === 'string' ? data.currentPassword : ''
  const newPassword = typeof data?.newPassword === 'string' ? data.newPassword : ''
  if (!checkPassword(user, currentPassword)) return c.json({ error: 'Current password is not correct.' }, 400)
  if (newPassword.length < 8 || newPassword.length > 200) return c.json({ error: 'Use a new password of at least 8 characters.' }, 400)
  const salt = randomBytes(16).toString('hex')
  user.salt = salt
  user.passwordHash = hashPassword(newPassword, salt)
  // Sign out other sessions, keep this one.
  const token = getCookie(c, COOKIE)
  const keep = token ? sha256(token) : ''
  db.sessions = db.sessions.filter((s) => s.userId !== user.id || s.hash === keep)
  persist()
  return c.json({ ok: true })
})

app.put('/api/account/github-token', async (c) => {
  const user = currentUser(c)
  if (!user) return c.json({ error: 'Sign in first.' }, 401)
  const data = await c.req.json().catch(() => null)
  const token = typeof data?.token === 'string' ? data.token.trim() : ''
  if (!token) {
    user.githubToken = null
    user.githubLogin = null
    persist()
    return c.json({ user: publicUser(user) })
  }
  if (token.length > 500) return c.json({ error: 'That does not look like a GitHub token.' }, 400)
  try {
    const res = await fetch(`${GH}/user`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'openberlyx-community' },
    })
    if (!res.ok) return c.json({ error: 'GitHub did not accept this token. Check that it is valid and not expired.' }, 400)
    const info = await res.json()
    user.githubToken = encrypt(token)
    user.githubLogin = info.login || null
    persist()
    return c.json({ user: publicUser(user) })
  } catch {
    return c.json({ error: 'Could not reach GitHub to check the token. Try again.' }, 502)
  }
})

// ---- GitHub: profile + repos ----
app.get('/api/github/profile', async (c) => {
  try {
    const data = await cachedGithub(`profile:${GH_USER}`, 15 * 1000, `/users/${encodeURIComponent(GH_USER)}`, {}, { force: isFresh(c) })
    return c.json({
      profile: {
        login: data.login,
        name: data.name || data.login,
        bio: data.bio || '',
        avatarUrl: data.avatar_url,
        followers: data.followers || 0,
        following: data.following || 0,
        publicRepos: data.public_repos || 0,
        createdAt: data.created_at,
      },
    })
  } catch (err) {
    return githubFail(c, err)
  }
})

app.get('/api/github/repos', async (c) => {
  try {
    const data = await cachedGithub(
      `repos:${GH_USER}`,
      10 * 1000,
      `/users/${encodeURIComponent(GH_USER)}/repos?per_page=100&sort=updated`,
      {},
      { force: isFresh(c) },
    )
    return c.json({ repos: (Array.isArray(data) ? data : []).map(mapRepo) })
  } catch (err) {
    return githubFail(c, err)
  }
})

app.get('/api/github/repos/:repo', async (c) => {
  const repo = repoParam(c)
  if (!repo) return c.json({ error: 'Invalid repository name.' }, 400)
  try {
    const data = await cachedGithub(
      `repo:${repo}`,
      10 * 1000,
      `/repos/${encodeURIComponent(GH_USER)}/${encodeURIComponent(repo)}`,
      {},
      { force: isFresh(c) },
    )
    return c.json({ repo: mapRepo(data) })
  } catch (err) {
    return githubFail(c, err)
  }
})

app.get('/api/github/repos/:repo/readme', async (c) => {
  const repo = repoParam(c)
  if (!repo) return c.json({ error: 'Invalid repository name.' }, 400)
  try {
    const html = await cachedGithub(
      `readme:${repo}`,
      30 * 1000,
      `/repos/${encodeURIComponent(GH_USER)}/${encodeURIComponent(repo)}/readme`,
      { accept: 'application/vnd.github.html+json' },
      { force: isFresh(c), text: true },
    )
    return c.json({ html })
  } catch (err) {
    return githubFail(c, err)
  }
})

app.get('/api/github/repos/:repo/releases', async (c) => {
  const repo = repoParam(c)
  if (!repo) return c.json({ error: 'Invalid repository name.' }, 400)
  try {
    const data = await cachedGithub(
      `releases:${repo}`,
      10 * 1000,
      `/repos/${encodeURIComponent(GH_USER)}/${encodeURIComponent(repo)}/releases?per_page=20`,
      {},
      { force: isFresh(c) },
    )
    return c.json({ releases: (Array.isArray(data) ? data : []).map(mapRelease) })
  } catch (err) {
    return githubFail(c, err)
  }
})

app.get('/api/github/repos/:repo/issues', async (c) => {
  const repo = repoParam(c)
  if (!repo) return c.json({ error: 'Invalid repository name.' }, 400)
  const state = c.req.query('state') === 'closed' ? 'closed' : 'open'
  try {
    const data = await cachedGithub(
      `issues:${repo}:${state}`,
      5 * 1000,
      `/repos/${encodeURIComponent(GH_USER)}/${encodeURIComponent(repo)}/issues?state=${state}&per_page=30&sort=updated`,
      {},
      { force: isFresh(c) },
    )
    const issues = (Array.isArray(data) ? data : []).filter((i) => !i.pull_request).map(mapIssue)
    return c.json({ issues })
  } catch (err) {
    return githubFail(c, err)
  }
})

app.post('/api/github/repos/:repo/issues', async (c) => {
  const repo = repoParam(c)
  if (!repo) return c.json({ error: 'Invalid repository name.' }, 400)
  const user = currentUser(c)
  if (!user) return c.json({ error: 'Sign in to create an issue.' }, 401)
  if (!allow(`issue:${user.id}`, 5, 10 * 60 * 1000)) return c.json({ error: 'You are creating issues too quickly. Try again in a few minutes.' }, 429)
  const data = await c.req.json().catch(() => null)
  const title = typeof data?.title === 'string' ? data.title.trim() : ''
  const text = typeof data?.body === 'string' ? data.body.trim() : ''
  if (title.length < 3 || title.length > 200) return c.json({ error: 'The title must be 3 to 200 characters.' }, 400)
  if (text.length > 10000) return c.json({ error: 'Keep the issue body under 10,000 characters.' }, 400)
  const userToken = user.githubToken ? decrypt(user.githubToken) : null
  const token = userToken || SERVER_TOKEN
  if (!token) {
    return c.json(
      { error: 'No GitHub token is available. Add your GitHub token in Account settings, or ask the site owner to set GITHUB_TOKEN.' },
      400,
    )
  }
  const finalBody = `${text}${text ? '\n\n' : ''}---\n_Submitted by ${user.name} via OpenBerlyx Community_`
  try {
    const created = await githubJson(`/repos/${encodeURIComponent(GH_USER)}/${encodeURIComponent(repo)}/issues`, {
      method: 'POST',
      token,
      body: { title, body: finalBody },
    })
    cache.delete(`issues:${repo}:open`)
    return c.json({ issue: mapIssue(created) }, 201)
  } catch (err) {
    return c.json({ error: friendlyGithubError(err) }, 400)
  }
})

// ---- GitHub: downloads (proxied so the browser never leaves the site) ----
app.get('/api/github/repos/:repo/download/source', async (c) => {
  const repo = repoParam(c)
  if (!repo) return c.json({ error: 'Invalid repository name.' }, 400)
  const format = c.req.query('format') === 'tar.gz' ? 'tar.gz' : 'zip'
  let ref = (c.req.query('ref') || '').trim()
  try {
    if (!ref) {
      const info = await cachedGithub(`repo:${repo}`, 10 * 1000, `/repos/${encodeURIComponent(GH_USER)}/${encodeURIComponent(repo)}`)
      ref = info.default_branch || 'main'
    }
    if (!REF_RE.test(ref)) return c.json({ error: 'Invalid download reference.' }, 400)
    const kind = format === 'tar.gz' ? 'tarball' : 'zipball'
    const upstream = await github(
      `/repos/${encodeURIComponent(GH_USER)}/${encodeURIComponent(repo)}/${kind}/${encodeURIComponent(ref)}`,
      { accept: '*/*', redirect: 'follow' },
    )
    if (!upstream.ok || !upstream.body) {
      return c.json({ error: `GitHub could not prepare the download (status ${upstream.status}).` }, 502)
    }
    const safeRef = ref.replace(/[\\/]/g, '-').replace(/[^A-Za-z0-9._-]/g, '_')
    const filename = `${repo}-${safeRef}.${format}`
    const headers = new Headers()
    headers.set('Content-Type', upstream.headers.get('content-type') || (format === 'tar.gz' ? 'application/gzip' : 'application/zip'))
    headers.set('Content-Disposition', `attachment; filename="${filename}"`)
    const len = upstream.headers.get('content-length')
    if (len) headers.set('Content-Length', len)
    return new Response(upstream.body, { status: 200, headers })
  } catch (err) {
    return c.json({ error: friendlyGithubError(err) }, 502)
  }
})

app.get('/api/github/repos/:repo/releases/assets/:id/download', async (c) => {
  const repo = repoParam(c)
  if (!repo) return c.json({ error: 'Invalid repository name.' }, 400)
  const id = c.req.param('id')
  if (!/^\d{1,20}$/.test(id)) return c.json({ error: 'Invalid asset.' }, 400)
  try {
    let name = `${repo}-asset-${id}`
    try {
      const meta = await githubJson(`/repos/${encodeURIComponent(GH_USER)}/${encodeURIComponent(repo)}/releases/assets/${id}`)
      if (meta && meta.name) name = meta.name
    } catch {
      /* fall back to a generic name */
    }
    const upstream = await github(
      `/repos/${encodeURIComponent(GH_USER)}/${encodeURIComponent(repo)}/releases/assets/${id}`,
      { accept: 'application/octet-stream', redirect: 'follow' },
    )
    if (!upstream.ok || !upstream.body) {
      return c.json({ error: `GitHub could not prepare the download (status ${upstream.status}).` }, 502)
    }
    const safeName = String(name).replace(/["\r\n]/g, '').replace(/[\\/]/g, '-')
    const headers = new Headers()
    headers.set('Content-Type', upstream.headers.get('content-type') || 'application/octet-stream')
    headers.set('Content-Disposition', `attachment; filename="${safeName}"`)
    const len = upstream.headers.get('content-length')
    if (len) headers.set('Content-Length', len)
    return new Response(upstream.body, { status: 200, headers })
  } catch (err) {
    return c.json({ error: friendlyGithubError(err) }, 502)
  }
})

// ---- social: members, posts, spaces, messages ----
mountSocial(app, { db, persist, currentUser, publicUser, allow, clientKey })

// ---- API 404 ----
app.all('/api/*', (c) => c.json({ error: 'Not found.' }, 404))

// ---------- static client (SPA) ----------
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json',
}

app.get('*', async (c) => {
  let urlPath
  try {
    urlPath = decodeURIComponent(c.req.path)
  } catch {
    return c.text('Not found', 404)
  }
  if (urlPath.includes('..') || urlPath.includes('\0')) return c.text('Not found', 404)
  const requested = resolve(CLIENT_DIR, `.${urlPath}`)
  if (requested !== CLIENT_DIR && !requested.startsWith(CLIENT_DIR + '\\') && !requested.startsWith(CLIENT_DIR + '/')) {
    return c.text('Not found', 404)
  }
  let filePath = requested
  let data
  try {
    const info = await statFile(filePath)
    if (!info.isFile()) throw new Error('not a file')
    data = await readFile(filePath)
  } catch {
    if (extname(urlPath)) return c.text('Not found', 404)
    filePath = join(CLIENT_DIR, 'index.html')
    try {
      data = await readFile(filePath)
    } catch {
      return c.text('The app has not been built yet. Run "npm run build" first.', 500)
    }
  }
  const ext = extname(filePath).toLowerCase()
  return new Response(data, {
    status: 200,
    headers: {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
    },
  })
})

serve({ fetch: app.fetch, port: PORT, hostname: '0.0.0.0' }, (info) => {
  console.log(`OpenBerlyx Community is running at http://localhost:${info.port}`)
  console.log(`GitHub account: ${GH_USER}`)
  console.log(`Data folder: ${DATA_DIR}`)
})
