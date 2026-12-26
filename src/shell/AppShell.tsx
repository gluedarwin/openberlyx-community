import type { ReactNode } from 'react'

import { Toaster } from '../components/Toaster'
import { BRAND } from '../data'
import { Header } from './Header'

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only z-50 rounded-md bg-surface px-4 py-2 font-bold focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to content
      </a>
      <Header />
      <div className="mx-1.5 mb-1.5 flex flex-1 overflow-clip rounded-[14px] bg-surface sm:mx-2.5 sm:mb-2.5 lg:rounded-[16px]">
        <main id="main" className="min-w-0 flex-1">
          {children}
        </main>
      </div>
      <footer className="on-frame px-4 pb-3 text-center text-[12.5px] text-frame-ink opacity-80">{BRAND.copyright}</footer>
      <Toaster />
    </div>
  )
}
