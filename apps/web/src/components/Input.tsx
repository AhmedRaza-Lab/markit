// Labelled input from Figma. Pass `error` to show the red border + message under it.
// Pass `options` to render a dropdown (select) with the same look instead of a text box.
import { useId, type InputHTMLAttributes } from 'react'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> & {
  label: string
  error?: string
  options?: { value: string; label: string }[]
}

const fieldClass =
  'w-full rounded-lg bg-white px-3 py-[11px] text-sm text-ink placeholder:text-faint outline-none border transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60'

export function Input({ label, error, options, ...rest }: Props) {
  const id = useId()
  const border = error ? 'border-danger' : 'border-line'

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium text-ink">
        {label}
      </label>
      {options ? (
        <select
          id={id}
          className={`${fieldClass.replace('text-ink', rest.value ? 'text-ink' : 'text-faint')} ${border}`}
          value={rest.value}
          onChange={rest.onChange as never}
          disabled={rest.disabled}
        >
          <option value="" disabled>
            {rest.placeholder}
          </option>
          {options.map((o) => (
            <option key={o.value} value={o.value} className="text-ink">
              {o.label}
            </option>
          ))}
        </select>
      ) : (
        <input id={id} className={`${fieldClass} ${border}`} aria-invalid={!!error} {...rest} />
      )}
      {error && (
        <p className="flex items-center gap-1.5 text-xs text-danger">
          <svg className="size-3.5 shrink-0" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden>
            <circle cx="7" cy="7" r="6" />
            <path d="M7 4v3.5M7 9.5v.01" strokeLinecap="round" />
          </svg>
          {error}
        </p>
      )}
    </div>
  )
}
