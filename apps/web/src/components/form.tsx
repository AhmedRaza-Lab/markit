// The one set of form controls for the new screens. TextField, PasswordField and Segmented come from the member
// forms (same look); the rest are added here: select, number (minutes), time, toggle and a chip multi-select.
import { useId, type ReactNode, type SelectHTMLAttributes } from 'react'
import { Icon } from './Icon'

export { TextField, PasswordField, Segmented } from './members/Fields'

const box = 'h-11 w-full rounded-[10px] border bg-white px-3 text-sm text-ink outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-muted'

function Note({ id, error, hint }: { id: string; error?: string; hint?: string }) {
  if (error) return <p id={id} className="flex items-center gap-1.5 text-xs text-danger"><Icon name="alert" className="size-3.5 shrink-0" />{error}</p>
  return hint ? <p id={id} className="text-xs text-muted">{hint}</p> : null
}

type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> & {
  label: string; value: string; onChange: (v: string) => void
  options: { value: string; label: string }[]; placeholder?: string; error?: string; hint?: string; hideLabel?: boolean
}
export function SelectField({ label, value, onChange, options, placeholder, error, hint, hideLabel, ...rest }: SelectProps) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'text-[13px] font-medium text-ink'}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} aria-describedby={error || hint ? `${id}-n` : undefined}
        className={`${box} ${error ? 'border-danger' : 'border-line-strong'} ${value ? '' : 'text-faint'}`} {...rest}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => <option key={o.value} value={o.value} className="text-ink">{o.label}</option>)}
      </select>
      <Note id={`${id}-n`} error={error} hint={hint} />
    </div>
  )
}

// Whole minutes (0 to 240 by default). An empty box means "no value".
export function NumberField({ label, value, onChange, min = 0, max = 240, suffix = 'min', error, hint, disabled }: {
  label: string; value: number | undefined; onChange: (v: number | undefined) => void; min?: number; max?: number; suffix?: string; error?: string; hint?: string; disabled?: boolean
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium text-ink">{label}</label>
      <div className={`flex items-center rounded-[10px] border bg-white focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 ${error ? 'border-danger' : 'border-line-strong'} ${disabled ? 'bg-surface-muted' : ''}`}>
        <input id={id} type="number" inputMode="numeric" min={min} max={max} disabled={disabled} value={value ?? ''} aria-invalid={!!error} aria-describedby={error || hint ? `${id}-n` : undefined}
          onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
          className="h-11 min-w-0 flex-1 rounded-[10px] bg-transparent px-3 text-sm tabular-nums outline-none disabled:text-muted" />
        <span className="pr-3 text-xs text-muted">{suffix}</span>
      </div>
      <Note id={`${id}-n`} error={error} hint={hint} />
    </div>
  )
}

export function TimeField({ label, value, onChange, error, hint, disabled }: { label: string; value: string | undefined; onChange: (v: string | undefined) => void; error?: string; hint?: string; disabled?: boolean }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium text-ink">{label}</label>
      <input id={id} type="time" disabled={disabled} value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)} aria-invalid={!!error}
        aria-describedby={error || hint ? `${id}-n` : undefined} className={`${box} tabular-nums ${error ? 'border-danger' : 'border-line-strong'}`} />
      <Note id={`${id}-n`} error={error} hint={hint} />
    </div>
  )
}

export function Toggle({ label, checked, onChange, hint, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: ReactNode; disabled?: boolean }) {
  return (
    <label className={`flex items-start gap-3 ${disabled ? 'opacity-50' : 'cursor-pointer'}`}>
      <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)}
        className={`mt-0.5 h-6 w-10 shrink-0 rounded-full p-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${checked ? 'bg-primary' : 'bg-line-strong'}`}>
        <span className={`block size-5 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-4' : ''}`} />
      </button>
      <span className="min-w-0 text-sm"><span className="font-medium">{label}</span>{hint && <span className="mt-0.5 block text-xs text-muted">{hint}</span>}</span>
    </label>
  )
}

// Pick several items; they show as chips. Used for teachers and classes.
export function ChipSelect({ label, options, value, onChange, error, hint }: {
  label: string; options: { value: number; label: string; group?: string }[]; value: number[]; onChange: (v: number[]) => void; error?: string; hint?: string
}) {
  const id = useId()
  const chosen = options.filter((o) => value.includes(o.value))
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium text-ink">{label}</label>
      {chosen.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {chosen.map((o) => (
            <li key={o.value} className="flex items-center gap-1 rounded-full bg-primary-subtle py-1 pr-1 pl-3 text-[13px] font-medium text-primary">
              {o.label}
              <button type="button" aria-label={`Remove ${o.label}`} onClick={() => onChange(value.filter((v) => v !== o.value))}
                className="grid size-5 place-items-center rounded-full hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-primary"><Icon name="x" className="size-3" /></button>
            </li>
          ))}
        </ul>
      )}
      <select id={id} value="" onChange={(e) => e.target.value && onChange([...value, Number(e.target.value)])} aria-invalid={!!error}
        className={`${box} ${error ? 'border-danger' : 'border-line-strong'} text-faint`}>
        <option value="">Add…</option>
        {options.filter((o) => !value.includes(o.value)).map((o) => <option key={o.value} value={o.value} className="text-ink">{o.group ? `${o.group} · ` : ''}{o.label}</option>)}
      </select>
      <Note id={`${id}-n`} error={error} hint={hint} />
    </div>
  )
}
