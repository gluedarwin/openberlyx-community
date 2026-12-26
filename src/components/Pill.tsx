import type { ReactNode } from 'react'

import type { Force } from './Button'

export function PillButton({ active, onClick, force, children }: { active?: boolean; onClick?: () => void; force?: Force; children: ReactNode }) {
  return (
    <button type="button" className="pill" aria-pressed={active} data-active={active || undefined} onClick={onClick} data-force={force}>
      {children}
    </button>
  )
}

/** A horizontal row of tabs or filters. */
export function PillBar({ label, children }: { label: string; children: ReactNode }) {
  return (
    <nav aria-label={label} className="-mx-4 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:px-0">
      <div className="flex w-max items-center gap-2 py-1">{children}</div>
    </nav>
  )
}
