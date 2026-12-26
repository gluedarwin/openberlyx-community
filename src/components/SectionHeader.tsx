import type { ReactNode } from 'react'

export function PageHeader({ icon, title, lead, actions }: { icon: ReactNode; title: string; lead?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 tabIndex={-1} data-page-title className="flex items-center gap-3.5 text-[21px] font-semibold tracking-[0.005em] text-ink outline-none">
          <span className="text-ink" aria-hidden>
            {icon}
          </span>
          {title}
        </h1>
        {lead && <p className="mt-2 max-w-xl text-[15px] text-ink-2">{lead}</p>}
      </div>
      {actions}
    </div>
  )
}
