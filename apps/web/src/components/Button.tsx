// Button (Design System v2). `variant` picks the colour, `size` the height (md 40 px, lg 44 px), `loading` shows a spinner.
// It is full width by default (forms); pass `block={false}` for buttons in a row (page headers, dialogs).
import type { ButtonHTMLAttributes, Ref } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  ref?: Ref<HTMLButtonElement> // React 19: a ref is a normal prop (the Modal focuses Cancel with it)
  loading?: boolean
  variant?: Variant
  size?: 'md' | 'lg'
  block?: boolean
}

// Shared with links that look like buttons (see `buttonClass`)
export const VARIANT: Record<Variant, string> = {
  primary: 'bg-primary text-white hover:bg-primary-dark',
  // "outline" in the design: white, light indigo border, indigo text
  secondary: 'border border-outline bg-white text-primary-dark hover:bg-primary-subtle',
  ghost: 'text-primary-dark hover:bg-primary-subtle',
  danger: 'bg-danger text-white hover:bg-danger-ink',
  success: 'bg-success text-white hover:bg-success-ink',
}
const SIZE = { md: 'h-10 rounded-control px-4', lg: 'h-11 rounded-panel px-5' }

export const buttonClass = (variant: Variant = 'primary', size: 'md' | 'lg' = 'md') =>
  `inline-flex items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap transition-colors ${SIZE[size]} ${VARIANT[variant]}`

export function Button({ loading, variant = 'primary', size = 'md', block = true, children, disabled, className = '', ...rest }: Props) {
  return (
    <button
      disabled={disabled || loading}
      className={`${buttonClass(variant, size)} ${block ? 'w-full' : ''} cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 max-md:h-11 ${className}`}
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
