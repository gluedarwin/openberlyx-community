import { useEffect, useRef } from 'react'

/**
 * Repeats `reload` on an interval while the tab is visible, and again when the
 * tab gets focus back. Use it to keep live data fresh.
 */
export function useLive(reload: () => void, ms: number, active = true) {
  const cb = useRef(reload)
  cb.current = reload
  useEffect(() => {
    if (!active) return
    const tick = () => {
      if (document.visibilityState !== 'visible') return
      cb.current()
    }
    const id = window.setInterval(tick, ms)
    window.addEventListener('focus', tick)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('focus', tick)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [ms, active])
}
