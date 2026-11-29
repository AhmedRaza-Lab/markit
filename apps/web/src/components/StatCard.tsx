// Summary numbers. <StatGroup> is one bordered panel; each <StatCard> inside it is a cell split by hairlines.
// Cells wrap on small screens and the lines follow (each cell draws its own left and top line; the panel clips the outer ones).
// `tone` adds a small status dot before the label (green Present, orange Late, ...). Icons and gradients were removed: the number is the point.
import type { ReactNode } from 'react'

type Tone = 'primary' | 'success' | 'warning' | 'danger' | 'leave' | 'neutral'
const DOT: Record<Tone, string> = {
  primary: 'bg-primary',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  leave: 'bg-leave',
  neutral: 'bg-faint',
}
const NOTE: Record<'good' | 'bad' | 'muted', string> = { good: 'text-success', bad: 'text-danger', muted: 'text-muted' }

type Props = {
  label: string
  value: string | number
  hint?: string // note line under the number
  hintTone?: 'good' | 'bad' | 'muted'
  tone?: Tone // omit for no dot
  lead?: boolean // the main number of the group: a little larger
  icon?: string // kept so old call sites compile; not drawn
}

export function StatGroup({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <section aria-label={label} className="flex flex-wrap overflow-hidden rounded-2xl border border-line bg-white">
      {children}
    </section>
  )
}

export function StatCard({ label, value, hint, hintTone = 'muted', tone, lead }: Props) {
  return (
    <div className={`flex min-w-36 flex-1 basis-36 flex-col gap-1 px-5 py-4 shadow-[-1px_0_0_var(--color-line),0_-1px_0_var(--color-line)] ${lead ? 'basis-48' : ''}`}>
      <span className="flex items-center gap-2 text-[13px] font-medium text-muted">
        {tone && <span className={`size-2 shrink-0 rounded-full ${DOT[tone]}`} aria-hidden />}
        {label}
      </span>
      <span className={`leading-tight font-bold tracking-[-0.02em] tabular-nums ${lead ? 'text-[32px]' : 'text-[26px]'}`}>{value}</span>
      {hint && <span className={`text-xs font-medium ${NOTE[hintTone]}`}>{hint}</span>}
    </div>
  )
}
