import { X } from 'lucide-react'

import { useApp } from '../lib/store'

export function Toaster() {
  const { toasts, dismissToast } = useApp()
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4" role="status" aria-live="polite">
      {toasts.map((t) => (
        <ToastView key={t.id} text={t.text} onClose={() => dismissToast(t.id)} />
      ))}
    </div>
  )
}

export function ToastView({ text, onClose }: { text: string; onClose?: () => void }) {
  return (
    <div className="pointer-events-auto flex min-h-12 max-w-md items-center gap-3 rounded-xl bg-toast py-1.5 pr-1.5 pl-4 text-[15px] font-semibold text-toast-ink shadow-pop animate-toast-in">
      <span className="flex-1">{text}</span>
      {onClose && (
        <button type="button" aria-label="Dismiss" className="grid h-10 w-10 place-items-center rounded-md hover:bg-white/10" onClick={onClose}>
          <X size={18} />
        </button>
      )}
    </div>
  )
}
