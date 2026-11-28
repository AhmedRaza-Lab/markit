// Form pieces for the member screens: a labelled text field (error linked with aria-describedby),
// a password field with Show/Hide and Generate, and a segmented control (Role, Single/Bulk).
import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { Icon } from '../Icon'

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> & {
  label: string
  error?: string
  hint?: string
  trailing?: ReactNode // e.g. the Show button inside the box
}

export function TextField({ label, error, hint, trailing, ...rest }: FieldProps) {
  const id = useId()
  const noteId = `${id}-note`
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium text-ink">{label}</label>
      <div className={`flex h-11 items-center rounded-[10px] border bg-white transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 ${error ? 'border-danger' : 'border-line-strong'}`}>
        <input
          id={id}
          aria-invalid={!!error}
          aria-describedby={error || hint ? noteId : undefined}
          className="h-full min-w-0 flex-1 rounded-[10px] bg-transparent px-3 text-sm text-ink outline-none placeholder:text-faint"
          {...rest}
        />
        {trailing}
      </div>
      {error ? (
        <p id={noteId} className="flex items-center gap-1.5 text-xs text-danger">
          <Icon name="alert" className="size-3.5 shrink-0" />
          {error}
        </p>
      ) : (
        hint && <p id={noteId} className="text-xs text-muted">{hint}</p>
      )}
    </div>
  )
}

// A random password that is easy to read out loud (no 0/O or 1/l).
export function generatePassword() {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.getRandomValues(new Uint32Array(10))
  return [...bytes].map((b) => chars[b % chars.length]).join('')
}

type PasswordProps = { label: string; value: string; onChange: (v: string) => void; error?: string; hint?: string }

export function PasswordField({ label, value, onChange, error, hint }: PasswordProps) {
  const [shown, setShown] = useState(false)
  const small = 'h-8 shrink-0 rounded-md px-2 text-[13px] font-semibold focus-visible:outline-2 focus-visible:outline-primary'
  return (
    <TextField
      label={label}
      type={shown ? 'text' : 'password'}
      autoComplete="new-password"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      error={error}
      hint={hint}
      trailing={
        <div className="flex items-center gap-1 pr-1.5">
          <button type="button" onClick={() => setShown(!shown)} aria-pressed={shown} className={`${small} text-muted hover:text-ink`}>
            {shown ? 'Hide' : 'Show'}
          </button>
          <button type="button" onClick={() => { onChange(generatePassword()); setShown(true) }} className={`${small} text-primary hover:bg-primary-subtle`}>
            Generate
          </button>
        </div>
      }
    />
  )
}

type SegmentProps<T extends string> = {
  label: string // read by screen readers; shown above when showLabel is true
  showLabel?: boolean
  options: { value: T; label: string; disabled?: boolean }[]
  value: T
  onChange: (v: T) => void
}

export function Segmented<T extends string>({ label, showLabel, options, value, onChange }: SegmentProps<T>) {
  return (
    <div className="flex flex-col gap-1.5">
      {showLabel && <span className="text-[13px] font-medium text-ink">{label}</span>}
      <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-[10px] bg-surface-muted p-1">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={`h-9 rounded-lg text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 max-md:h-10 ${
              value === o.value ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}
