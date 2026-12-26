import { Signpost } from 'lucide-react'

import { ButtonLink } from '../components/Button'

export function NotFound() {
  return (
    <div className="grid min-h-[70dvh] place-items-center px-6 py-16 text-center">
      <div className="max-w-md animate-fade-up">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-select text-select-ink">
          <Signpost size={30} aria-hidden />
        </span>
        <p className="mt-6 font-display text-[64px] leading-none font-extrabold text-frame-ink">404</p>
        <h1 tabIndex={-1} data-page-title className="mt-3 text-[24px] font-bold text-ink outline-none">
          This page does not exist
        </h1>
        <p className="mt-2 text-[15.5px] text-ink-2">The address may be wrong, or the page has moved.</p>
        <div className="mt-6">
          <ButtonLink to="/projects">Go to projects</ButtonLink>
        </div>
      </div>
    </div>
  )
}
