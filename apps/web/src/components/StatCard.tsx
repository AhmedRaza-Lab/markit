// Summary numbers (Design System v3). <StatGroup> is a wrapping row of cards; each <StatCard> is a white KPI card
// (10 px status dot, 14 px label, 36 px extra-bold number, 12 px note) like the dashboard's KPI cards, but not clickable.
// `lead` makes the main number of the group a brand gradient card (the dashboard hero in small).
import type { ReactNode } from 'react'

type Tone = 'primary' | 'present' | 'success' | 'warning' | 'danger' | 'leave' | 'neutral'
const DOT: Record<Tone, string> = {
  primary: 'bg-primary',
  present: 'bg-present',
  success: 'bg-present', // v1 name for Present; Present is the logo green in v3 (ADR-021)
  warning: 'bg-warning',
  danger: 'bg-danger',
  leave: 'bg-leave',
  neutral: 'bg-notyet',
}
const NOTE: Record<'good' | 'bad' | 'muted', string> = { good: 'text-present-ink', bad: 'text-danger', muted: 'text-muted' }

type Props = {
  label: string
  value: string | number
  hint?: ReactNode // note line under the number
  hintTone?: 'good' | 'bad' | 'muted'
  tone?: Tone // omit for no dot
  lead?: boolean // the main number of the group: brand gradient card
  icon?: string // kept so old call sites compile; not drawn
}

export function StatGroup({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <section aria-label={label} className="flex flex-wrap gap-4 max-sm:gap-3">
      {children}
    </section>
  )
}

export function StatCard({ label, value, hint, hintTone = 'muted', tone, lead }: Props) {
  if (lead) {
    return (
      <div className="bg-hero-gradient flex min-w-0 flex-[1.4_1_200px] flex-col gap-1.5 rounded-card px-5 py-[18px] text-white shadow-hero max-sm:basis-full">
        <span className="text-sm font-medium text-on-hero">{label}</span>
        <span className="text-4xl leading-tight font-display font-semibold tracking-[-0.02em] tabular-nums">{value}</span>
        {hint && <span className="text-xs text-on-hero">{hint}</span>}
      </div>
    )
  }
  return (
    <div className="flex min-w-0 flex-[1_1_150px] flex-col gap-1.5 rounded-card border border-line bg-white px-5 py-[18px] shadow-card max-sm:basis-[130px] max-sm:px-4">
      <span className="flex items-center gap-2 text-sm font-medium text-muted">
        {tone && <span className={`size-2.5 shrink-0 rounded-full ${DOT[tone]}`} aria-hidden />}
        {label}
      </span>
      <span className="text-4xl leading-tight font-display font-semibold tracking-[-0.02em] tabular-nums max-sm:text-3xl">{value}</span>
      {hint && <span className={`text-xs ${NOTE[hintTone]}`}>{hint}</span>}
    </div>
  )
}
