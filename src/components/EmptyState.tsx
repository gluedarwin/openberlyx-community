import type { ReactNode } from 'react'

export function EmptyState({ icon, title, body, action }: { icon: ReactNode; title: string; body: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-line-strong bg-canvas/60 px-6 py-14 text-center animate-fade-up">
      <span className="mb-4 grid h-14 w-14 place-items-center rounded-full bg-select text-select-ink">{icon}</span>
      <h2 className="text-lg font-bold text-ink">{title}</h2>
      <p className="mt-1.5 max-w-sm text-[15px] text-ink-2">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
