import { cx } from '../lib/cx'

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || '?'

/** A round photo, or initials when there is no photo. */
export function Avatar({ src, name, size = 40, className }: { src?: string; name: string; size?: number; className?: string }) {
  return (
    <span className={cx('relative inline-block flex-none', className)} style={{ width: size, height: size }}>
      {src ? (
        <img src={src} alt="" width={size} height={size} loading="lazy" decoding="async" className="h-full w-full rounded-full object-cover" />
      ) : (
        <span
          className="grid h-full w-full place-items-center rounded-full bg-primary font-bold text-primary-ink"
          style={{ fontSize: Math.max(11, size * 0.36) }}
          aria-hidden
        >
          {initials(name)}
        </span>
      )}
    </span>
  )
}
