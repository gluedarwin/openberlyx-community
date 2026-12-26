export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

type Options = { method?: string; body?: unknown; signal?: AbortSignal }

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, {
      method: options.method || 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      headers:
        options.body !== undefined
          ? { 'Content-Type': 'application/json', Accept: 'application/json' }
          : { Accept: 'application/json' },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    throw new ApiError('Could not reach the server. Check your connection and try again.', 0)
  }
  const text = await res.text()
  let data: unknown = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = null
  }
  if (!res.ok) {
    const message =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${res.status}).`
    throw new ApiError(message, res.status)
  }
  return data as T
}

export type User = {
  id: string
  name: string
  email: string
  bio: string
  headline: string
  location: string
  interests: string[]
  createdAt: string
  githubLogin: string | null
  hasGithubToken: boolean
  hasServerToken: boolean
}

export type Member = {
  id: string
  name: string
  headline: string
  bio: string
  location: string
  interests: string[]
  online: boolean
  createdAt: string
  githubLogin: string | null
  isSelf: boolean
  postCount?: number
  spaceCount?: number
}

export type PostAuthor = { id: string; name: string; headline: string; online: boolean }

export type Post = {
  id: string
  body: string
  createdAt: string
  author: PostAuthor
  space: { id: string; name: string } | null
  canDelete: boolean
}

export type Space = {
  id: string
  name: string
  description: string
  createdAt: string
  createdBy: { id: string; name: string } | null
  memberCount: number
  postCount: number
  joined: boolean
  lastActivityAt: string
}

export type Message = {
  id: string
  body: string
  createdAt: string
  mine: boolean
}

export type Conversation = {
  user: Member
  last: { body: string; createdAt: string; mine: boolean } | null
  unread: number
}

export type GithubProfile = {
  login: string
  name: string
  bio: string
  avatarUrl: string
  followers: number
  following: number
  publicRepos: number
  createdAt: string
}

export type Repo = {
  id: number
  name: string
  fullName: string
  description: string
  homepage: string | null
  language: string | null
  stars: number
  forks: number
  openIssues: number
  watchers: number
  updatedAt: string
  pushedAt: string
  createdAt: string
  defaultBranch: string
  topics: string[]
  archived: boolean
  fork: boolean
  license: string | null
  size: number
}

export type ReleaseAsset = {
  id: number
  name: string
  size: number
  downloadCount: number
  contentType: string
}

export type Release = {
  id: number
  tag: string
  name: string
  body: string
  createdAt: string
  publishedAt: string | null
  prerelease: boolean
  assets: ReleaseAsset[]
}

export type Issue = {
  number: number
  title: string
  state: 'open' | 'closed'
  author: string
  createdAt: string
  updatedAt: string
  comments: number
  labels: { name: string; color: string }[]
  body: string
}
