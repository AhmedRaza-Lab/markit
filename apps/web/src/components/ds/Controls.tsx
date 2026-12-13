// Small v2 controls: KpiCard (a number that is also a filter button), Chip (pill filter) and Segmented (2–3 options).
// All three are real buttons with aria-pressed, so keyboard and screen readers know what is selected.
import type { ReactNode } from 'react'

export function KpiCard({ label, value, sub, dot, pressed, onClick }: {
  label: string; value: ReactNode; sub: string; dot: string; pressed: boolean; onClick: () => void
}) {
  return (
    <button type="button" onClick={onClick} aria-pressed={pressed}
      className={`lift flex min-w-0 flex-[1_1_170px] cursor-pointer flex-col gap-1.5 rounded-card border-2 px-5 py-[18px] max-sm:basis-[130px] max-sm:px-4 text-left shadow-card ${
        pressed ? 'border-primary bg-primary-subtle' : 'border-line bg-white'
      }`}>
      <span className="flex items-center gap-2 text-sm font-medium text-muted">
        <span className={`size-2.5 shrink-0 rounded-full ${dot}`} aria-hidden />{label}
      </span>
      <span className="text-4xl font-display font-semibold tracking-[-0.02em] tabular-nums">{value}</span>
      <span className="text-xs text-muted">{sub}</span>
    </button>
  )
}

export function Chip({ children, pressed, onClick }: { children: ReactNode; pressed: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={pressed}
      className={`h-9 cursor-pointer rounded-full border px-3.5 text-label font-semibold tabular-nums transition-colors ${
        pressed ? 'border-primary bg-primary text-white' : 'border-chip-line bg-white text-primary-deep hover:bg-primary-light'
      }`}>
      {children}
    </button>
  )
}

export function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex gap-1 rounded-panel bg-canvas p-1">
      {options.map((o) => (
        <button key={o.value} type="button" onClick={() => onChange(o.value)} aria-pressed={value === o.value}
          className={`h-9 cursor-pointer rounded-lg px-3.5 text-label font-semibold transition-colors ${
            value === o.value ? 'bg-primary text-white' : 'text-primary-deep'
          }`}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
