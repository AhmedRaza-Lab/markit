// Labelled form field from Figma: label above, 40 px box (44 px on phones), red message under it on error.
// Pass `options` to render a dropdown (select) with the same look, `hint` for grey help text,
// and `trailing` for a small button inside the box on the right (e.g. the show/hide password eye).
import { useId, type InputHTMLAttributes, type ReactNode } from 'react'
import { Icon } from './Icon'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> & {
  label: string
  error?: string
  hint?: string
  options?: { value: string; label: string }[]
  trailing?: ReactNode
  large?: boolean // 48 px box and 15 px text (sign-in form)
}

const fieldClass =
  'h-10 w-full rounded-lg border bg-white px-3 text-sm text-ink tabular-nums outline-none transition-colors placeholder:text-faint focus:border-primary focus:ring-3 focus:ring-focus/50 disabled:cursor-not-allowed disabled:bg-surface-muted disabled:opacity-70 max-md:h-11'

export function Input({ label, error, hint, options, trailing, large, id: givenId, className = '', ...rest }: Props) {
  const autoId = useId()
  const id = givenId ?? autoId
  const border = error ? 'border-danger' : 'border-line-strong'
  // Screen readers read the error (or the hint) after the label.
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className={large ? 'text-sm font-semibold text-ink' : 'text-[13px] font-medium text-ink'}>
        {label}
      </label>
      {options ? (
        <select
          id={id}
          name={rest.name}
          className={`${fieldClass} ${rest.value ? '' : 'text-faint'} ${border}`}
          value={rest.value}
          onChange={rest.onChange as never}
          onBlur={rest.onBlur as never}
          disabled={rest.disabled}
          required={rest.required}
          aria-invalid={!!error}
          aria-describedby={describedBy}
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
        <div className="relative">
          <input
            id={id}
            className={`${fieldClass} ${border} ${trailing ? 'pr-11' : ''} ${large ? 'h-12! rounded-xl! px-4! text-[15px]!' : ''}`}
            aria-invalid={!!error}
            aria-describedby={describedBy}
            {...rest}
          />
          {trailing && <div className="absolute inset-y-0 right-1 flex items-center">{trailing}</div>}
        </div>
      )}
      {error ? (
        <p id={`${id}-error`} className="flex items-center gap-1.5 text-xs text-danger">
          <Icon name="alert" className="size-3.5 shrink-0" />
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-xs text-muted">
            {hint}
          </p>
        )
      )}
    </div>
  )
}
