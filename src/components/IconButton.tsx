import type { ButtonHTMLAttributes, ReactNode } from 'react'

import { cx } from '../lib/cx'
import type { Force } from './Button'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { label: string; light?: boolean; dot?: boolean; force?: Force; children: ReactNode }

/** A round icon-only button. `label` is required: it is the accessible name and the tooltip. */
export function IconButton({ label, light, dot, force, className, children, type = 'button', ...rest }: Props) {
  return (
    <button type={type} aria-label={label} title={label} className={cx('icon-btn', light && 'on-light', className)} data-force={force} {...rest}>
      {children}
      {dot && <span className="absolute top-2 right-2 h-2.5 w-2.5 rounded-full bg-coral ring-2 ring-frame" aria-hidden />}
    </button>
  )
}
