import type { ReactNode } from 'react'

import { cx } from '../lib/cx'

export function Notice({ kind = 'error', children }: { kind?: 'error' | 'success' | 'info'; children: ReactNode }) {
  const tone =
    kind === 'error'
      ? 'bg-danger-soft text-danger'
      : kind === 'success'
        ? 'bg-success-soft text-success'
        : 'bg-accent-soft text-ink-2'
  return (
    <p
      role={kind === 'error' ? 'alert' : 'status'}
      className={cx('rounded-md px-3 py-2 text-[14px] leading-snug font-semibold', tone)}
    >
      {children}
    </p>
  )
}
