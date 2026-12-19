// Pieces shared by every Reports tab (redesign 2026-12-13), so all seven tabs read the same way:
// a summary band (one big number against the target, then 3–4 supporting numbers), then the list in the framed table panel.
// Everything here is drawn from the rows the tab already loaded; nothing is invented.
import type { ReactNode } from 'react'
import { Avatar } from '../Avatar'
import { Flag } from '../ds/Flag'
import { Skeleton, TableSkeleton } from '../States'
import { RateScale } from './RateScale'

export const TARGET = 75

type Stat = { label: string; value: ReactNode; note?: ReactNode; dot?: string }

// The summary band: lead number on the left, supporting numbers on the right (2 columns on phones).
export function ReportSummary({ label, value, badge, note, stats }: { label: string; value: ReactNode; badge?: ReactNode; note?: ReactNode; stats: Stat[] }) {
  return (
    <section aria-label="Summary" className="grid items-center gap-6 rounded-card border border-line bg-white p-6 shadow-card max-md:p-4 xl:grid-cols-[minmax(220px,auto)_minmax(0,1fr)]">
      <div>
        <h2 className="text-label font-semibold text-muted">{label}</h2>
        <p className="mt-1 text-5xl leading-none font-display font-semibold tracking-[-0.03em] tabular-nums max-sm:text-4xl">{value}</p>
        {(badge || note) && <div className="mt-3 flex flex-wrap items-center gap-2">{badge}{note && <span className="text-sm text-muted">{note}</span>}</div>}
      </div>
      {/* Columns are at least 8.5rem wide and wrap to a new row when there is no room, so labels are never cut off */}
      <dl className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-4 max-sm:grid-cols-2 xl:border-l xl:border-line xl:pl-6">
        {stats.map((s) => (
          <div key={s.label} className="min-w-0">
            <dt className="flex items-center gap-1.5 text-label text-muted">{s.dot && <span aria-hidden className={`size-2 shrink-0 rounded-full ${s.dot}`} />}<span>{s.label}</span></dt>
            <dd className="mt-0.5 truncate text-2xl font-display font-semibold tabular-nums">{s.value}</dd>
            {s.note && <dd className="text-xs text-muted">{s.note}</dd>}
          </div>
        ))}
      </dl>
    </section>
  )
}

// "On target" / "Below target" next to a rate.
export function TargetFlag({ rate }: { rate: number | null }) {
  if (rate === null) return null
  return rate >= TARGET ? <Flag tone="present" icon="check">On target</Flag> : <Flag tone="danger" icon="alert">Below target</Flag>
}

// The framed list: a title line (what the list is and how it is ordered), an optional right side, then the table.
export function TablePanel({ title, note, side, children }: { title: string; note?: string; side?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} className="table-panel">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 pt-2 pb-3">
        <div className="mr-auto min-w-0">
          <h2 className="text-base font-semibold text-ink">{title}</h2>
          {note && <p className="text-label text-muted">{note}</p>}
        </div>
        {side}
      </div>
      {children}
    </section>
  )
}

// A person: avatar, name, and their ID under it.
export function Person({ name, code, sub }: { name: string; code?: string | null; sub?: string }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar name={name} />
      <div className="min-w-0">
        <p className="truncate font-medium">{name}</p>
        <p className="truncate text-xs text-muted tabular-nums">{[code, sub].filter(Boolean).join(' · ')}</p>
      </div>
    </div>
  )
}

// A rate as a number with the 50–100% scale next to it (the same scale as the Overview's class list).
export function RateCell({ rate }: { rate: number | null }) {
  const low = rate !== null && rate < TARGET
  return (
    <div className="flex items-center justify-end gap-3">
      <div className="w-28 max-lg:hidden"><RateScale rate={rate} target={TARGET} /></div>
      <span className={`w-11 text-right font-semibold tabular-nums ${low ? 'text-danger-ink' : ''}`}>{rate === null ? '—' : `${rate}%`}</span>
    </div>
  )
}

// How one person's marks split: Present, Late, On leave, Absent (same order and colours as the Overview bar).
const MIX = [
  { key: 'present', label: 'Present', short: 'P', dot: 'bg-present' },
  { key: 'late', label: 'Late', short: 'L', dot: 'bg-warning' },
  { key: 'leave', label: 'On leave', short: 'Lv', dot: 'bg-leave' },
  { key: 'absent', label: 'Absent', short: 'A', dot: 'bg-danger' },
] as const
type Mix = { present: number; late: number; leave: number; absent: number }

export function MixBar({ mix }: { mix: Mix }) {
  const total = mix.present + mix.late + mix.leave + mix.absent
  return (
    <div className="flex min-w-40 flex-col gap-1.5">
      <div role="img" aria-label={MIX.map((m) => `${m.label} ${mix[m.key]}`).join(', ')} className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-canvas">
        {total > 0 && MIX.filter((m) => mix[m.key] > 0).map((m) => <div key={m.key} className={`min-w-1 ${m.dot}`} style={{ flex: `${mix[m.key]} 1 0` }} />)}
      </div>
      <p aria-hidden className="flex gap-2.5 text-2xs text-muted tabular-nums">
        {MIX.map((m) => <span key={m.key} className={mix[m.key] ? '' : 'opacity-40'}><span className="font-semibold text-ink">{mix[m.key]}</span> {m.short}</span>)}
      </p>
    </div>
  )
}

export function MixLegend() {
  return (
    <ul aria-label="Legend" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
      {MIX.map((m) => <li key={m.key} className="flex items-center gap-1.5"><span aria-hidden className={`size-2 rounded-full ${m.dot}`} />{m.short} {m.label}</li>)}
    </ul>
  )
}

// Loading in the tab's own shape: the summary band, then the table.
export function ReportLoading() {
  return (
    <div role="status" aria-label="Loading report" className="flex flex-col gap-4">
      <Skeleton className="h-36 rounded-card" />
      <div className="rounded-card border border-line bg-white"><TableSkeleton rows={6} /></div>
    </div>
  )
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`
