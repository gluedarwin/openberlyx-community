import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'

import type { Force } from './Button'

type Base = { label: string; hint?: ReactNode; error?: string; hideLabel?: boolean; force?: Force }

function Wrap({ id, label, hint, error, hideLabel, children }: Base & { id: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'field-label'}>
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="field-error" role="alert">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="field-hint">
            {hint}
          </p>
        )
      )}
    </div>
  )
}

const describedBy = (id: string, error?: string, hint?: ReactNode) => (error ? `${id}-error` : hint ? `${id}-hint` : undefined)

export function TextField({ label, hint, error, hideLabel, force, ...rest }: Base & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return (
    <Wrap id={id} label={label} hint={hint} error={error} hideLabel={hideLabel}>
      <input id={id} className="input" aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, error, hint)} data-force={force} {...rest} />
    </Wrap>
  )
}

export function TextArea({ label, hint, error, hideLabel, force, ...rest }: Base & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  return (
    <Wrap id={id} label={label} hint={hint} error={error} hideLabel={hideLabel}>
      <textarea id={id} className="textarea" aria-invalid={error ? true : undefined} aria-describedby={describedBy(id, error, hint)} data-force={force} {...rest} />
    </Wrap>
  )
}

export function SelectField({ label, hint, error, hideLabel, options, ...rest }: Base & SelectHTMLAttributes<HTMLSelectElement> & { options: { value: string; label: string }[] }) {
  const id = useId()
  return (
    <Wrap id={id} label={label} hint={hint} error={error} hideLabel={hideLabel}>
      <select id={id} className="select" aria-describedby={describedBy(id, error, hint)} {...rest}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Wrap>
  )
}

export function Checkbox({ label, count, force, ...rest }: { label: string; count?: number; force?: Force } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex min-h-10 cursor-pointer items-center gap-3 text-[15px] text-ink">
      <input type="checkbox" className="check" data-force={force} {...rest} />
      <span className="flex-1">{label}</span>
      {count !== undefined && <span className="text-[13px] font-semibold text-ink-3">{count}</span>}
    </label>
  )
}

export function Switch({ label, force, ...rest }: { label: string; force?: Force } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex min-h-10 cursor-pointer items-center justify-between gap-3 text-[15px] font-semibold text-ink">
      <span>{label}</span>
      <input type="checkbox" role="switch" className="switch" data-force={force} {...rest} />
    </label>
  )
}
