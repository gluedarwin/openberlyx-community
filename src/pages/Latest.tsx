import { Activity, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { Button } from '../components/Button'
import { EmptyState } from '../components/EmptyState'
import { Notice } from '../components/Notice'
import { PostCard } from '../components/PostCard'
import { PostComposer } from '../components/PostComposer'
import { PageHeader } from '../components/SectionHeader'
import { Skeleton } from '../components/Skeleton'
import { ApiError, api, type Post, type Space } from '../lib/api'
import { useApp } from '../lib/store'
import { useLive } from '../lib/useLive'

export function LatestPage() {
  const { user, ready, toast } = useApp()
  const [posts, setPosts] = useState<Post[]>([])
  const [spaces, setSpaces] = useState<Space[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async () => {
    try {
      const [p, s] = await Promise.all([
        api<{ posts: Post[] }>('/api/posts'),
        api<{ spaces: Space[] }>('/api/spaces'),
      ])
      setPosts(p.posts)
      setSpaces(s.spaces)
      setError('')
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not load posts.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])
  useLive(() => void load(), 12_000)

  const deletePost = async (id: string) => {
    try {
      await api(`/api/posts/${encodeURIComponent(id)}`, { method: 'DELETE' })
      toast('Post deleted.')
      void load()
    } catch (e) {
      toast(e instanceof ApiError ? e.message : 'Could not delete the post.')
    }
  }

  return (
    <div className="max-w-[900px] px-4 pt-5 pb-16 sm:px-8 lg:px-11 xl:pl-[46px]">
      <PageHeader
        icon={<Activity size={25} strokeWidth={1.8} />}
        title="The Latest"
        lead="New posts from every member and space. It updates by itself."
        actions={
          <Button variant="outline" icon={<RefreshCw size={16} aria-hidden />} loading={refreshing} onClick={() => { setRefreshing(true); void load() }}>
            Refresh
          </Button>
        }
      />

      <div className="mt-6">
        <PostComposer spaces={spaces} onPosted={() => void load()} />
      </div>

      {loading ? (
        <div className="mt-5 space-y-4" aria-busy="true" aria-label="Loading posts">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="card space-y-3 p-5" aria-hidden>
              <div className="flex items-center gap-3">
                <Skeleton round className="h-10 w-10" />
                <Skeleton className="h-4 w-36" />
              </div>
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-4/5" />
            </div>
          ))}
        </div>
      ) : error && !posts.length ? (
        <div className="mt-6 max-w-xl space-y-3">
          <Notice kind="error">{error}</Notice>
          <Button variant="outline" icon={<RefreshCw size={16} aria-hidden />} onClick={() => void load()}>
            Try again
          </Button>
        </div>
      ) : posts.length ? (
        <>
          <p className="mt-5 text-[14px] font-semibold text-ink-2" aria-live="polite">
            {posts.length} {posts.length === 1 ? 'post' : 'posts'} <span className="font-medium text-ink-3">· updates automatically</span>
          </p>
          <div className="mt-3 space-y-4">
            {posts.map((p) => (
              <PostCard key={p.id} post={p} onDelete={deletePost} />
            ))}
          </div>
        </>
      ) : (
        <div className="mt-8">
          <EmptyState
            icon={<Activity size={26} />}
            title="No posts yet"
            body={
              ready && user
                ? 'Write the first post above. Everyone in the community will see it here.'
                : 'Sign in to write the first post in the community feed.'
            }
          />
        </div>
      )}
    </div>
  )
}
