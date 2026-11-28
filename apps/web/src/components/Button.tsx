// Button from the Figma kit. `variant` picks the colour, `loading` shows a spinner and disables it.
// It is full width by default (forms); pass `block={false}` for buttons in a row (page headers, dialogs).
import type { ButtonHTMLAttributes, Ref } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  ref?: Ref<HTMLButtonElement> // React 19: a ref is a normal prop (the Modal focuses Cancel with it)
  loading?: boolean
  variant?: Variant
  block?: boolean
}

const VARIANT: Record<Variant, string> = {
  primary: 'bg-primary text-white hover:bg-primary-dark',
  secondary: 'border border-line bg-white text-ink hover:bg-surface-muted',
  ghost: 'text-primary hover:bg-primary-subtle',
  danger: 'bg-danger text-white hover:bg-red-800',
  success: 'bg-success text-white hover:bg-green-800',
}

export function Button({ loading, variant = 'primary', block = true, children, disabled, className = '', ...rest }: Props) {
  return (
    <button
      disabled={disabled || loading}
      className={`${block ? 'flex w-full' : 'inline-flex'} h-10 items-center justify-center gap-2 rounded-[10px] px-4 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 max-md:h-11 ${VARIANT[variant]} ${className}`}
      {...rest}
    >
      {loading && (
        <svg className="size-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden>
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".3" strokeWidth="3" />
          <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>
      )}
      {children}
    </button>
  )
}
