import { Trash2 } from 'lucide-react'

import type { Post } from '../lib/api'
import { timeAgo } from '../lib/format'
import { Link } from '../lib/router'
import { Avatar } from './Avatar'

export function PostCard({ post, onDelete }: { post: Post; onDelete?: (id: string) => void }) {
  return (
    <article className="card p-5 animate-fade-up">
      <header className="flex items-start gap-3">
        <Link to={`/members/${encodeURIComponent(post.author.id)}`} className="rounded-full" aria-label={post.author.name} tabIndex={-1}>
          <Avatar name={post.author.name} size={42} online={post.author.online} />
        </Link>
        <div className="min-w-0 flex-1 text-[14px] leading-tight">
          <Link to={`/members/${encodeURIComponent(post.author.id)}`} className="rounded font-bold text-ink hover:underline">
            {post.author.name}
          </Link>
          {post.author.headline && <span className="ml-2 text-[13px] font-medium text-ink-3">{post.author.headline}</span>}
          <p className="mt-1 text-ink-3">
            <time dateTime={post.createdAt}>{timeAgo(post.createdAt)}</time>
            {post.space && (
              <>
                {' · in '}
                <Link to={`/spaces/${encodeURIComponent(post.space.id)}`} className="rounded font-semibold text-ink-2 hover:underline">
                  {post.space.name}
                </Link>
              </>
            )}
          </p>
        </div>
        {post.canDelete && onDelete && (
          <button
            type="button"
            className="icon-btn on-light -mt-1 -mr-2 flex-none text-ink-3 hover:text-danger"
            aria-label="Delete post"
            title="Delete post"
            onClick={() => onDelete(post.id)}
          >
            <Trash2 size={17} aria-hidden />
          </button>
        )}
      </header>
      <p className="mt-3 text-[15.5px] leading-[1.55] break-words whitespace-pre-wrap text-ink">{post.body}</p>
    </article>
  )
}
