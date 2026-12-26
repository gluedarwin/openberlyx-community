import type { ButtonHTMLAttributes, ReactNode } from 'react'

import { cx } from '../lib/cx'
import { Link } from '../lib/router'

export type Force = 'hover' | 'focus' | 'pressed'
type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success'
type Size = 'sm' | 'md' | 'lg'

const cls = (variant: Variant, size: Size, className?: string) =>
  cx('btn', `btn-${variant}`, size !== 'md' && `btn-${size}`, className)

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant
  size?: Size
  loading?: boolean
  icon?: ReactNode
  force?: Force
}

export function Button({ variant = 'primary', size = 'md', loading, icon, force, className, children, disabled, type = 'button', ...rest }: Props) {
  return (
    <button
      type={type}
      className={cls(variant, size, className)}
      data-force={force}
      data-loading={loading || undefined}
      aria-busy={loading || undefined}
      disabled={disabled}
      {...rest}
      onClick={loading ? (e) => e.preventDefault() : rest.onClick}
    >
      {loading ? <span className="spinner" aria-hidden /> : icon}
      {children}
    </button>
  )
}

export function ButtonLink({ to, variant = 'primary', size = 'md', icon, className, children, force }: { to: string; variant?: Variant; size?: Size; icon?: ReactNode; className?: string; children: ReactNode; force?: Force }) {
  return (
    <Link to={to} className={cls(variant, size, className)} data-force={force}>
      {icon}
      {children}
    </Link>
  )
}
