// The list tabs of Reports (redesign 2026-12-13): By class, By student, Late, Absent and Leave.
// Each one is a summary band (parts.tsx) and a table, ordered so the rows that need action come first.
// They only draw the rows they are given; loading, errors and export stay on the Reports page.
import type { ReactNode } from 'react'
import type { AbsentRow, ByClassRow, ByStudentRow, LateRow, LeaveRow } from '../../api/contracts'
import { dateLong, dateShort, rangeText, timeOf } from '../../lib/format'
import { DataTable } from '../DataTable'
import { Flag } from '../ds/Flag'
import { RateBadge } from '../ds/RateBadge'
import { StatusBadge } from '../StatusBadge'
import { MixBar, MixLegend, Person, RateCell, ReportSummary, TablePanel, TARGET, TargetFlag, plural } from './parts'
import { ScaleLegend } from './RateScale'

const avg = (list: (number | null)[]) => { const n = list.filter((x): x is number => x !== null); return n.length ? Math.round(n.reduce((a, b) => a + b, 0) / n.length) : null }
const pts = (r: number | null) => (r === null ? 'Nobody was marked' : r >= TARGET ? `${r - TARGET} points above ${TARGET}%` : `${TARGET - r} points under ${TARGET}%`)
const byRate = <T extends { rate: number | null }>(a: T, b: T) => (a.rate ?? 101) - (b.rate ?? 101)
const days = (from: string, to: string) => Math.round((new Date(`${to}T00:00`).getTime() - new Date(`${from}T00:00`).getTime()) / 86400000) + 1

// ---------- By class ----------
export function ByClassReport({ rows, onOpenClass, empty }: { rows: ByClassRow[]; onOpenClass: (id: number) => void; empty: ReactNode }) {
  const sorted = [...rows].sort(byRate)
  const rate = avg(rows.map((r) => r.rate))
  const under = rows.filter((r) => r.rate !== null && r.rate < TARGET).length
  const most = [...rows].sort((a, b) => b.absent - a.absent)[0]
  return (
    <div className="flex flex-col gap-4">
      <ReportSummary label="Average across classes" value={rate === null ? '—' : `${rate}%`} badge={<TargetFlag rate={rate} />} note={pts(rate)}
        stats={[
          { label: 'Classes', value: rows.length },
          { label: `Under ${TARGET}%`, value: under, dot: 'bg-danger', note: under ? 'need a look' : 'none' },
          { label: 'Sessions', value: rows.reduce((s, r) => s + r.sessions, 0).toLocaleString(), note: 'finished' },
          { label: 'Most absences', value: most?.absent ?? 0, dot: 'bg-danger', note: most?.absent ? most.name : '—' },
        ]} />
      <TablePanel title={plural(rows.length, 'class', 'classes')} note="Lowest rate first. Open a class to see its students." side={<div className="w-56 max-lg:hidden"><ScaleLegend target={TARGET} /></div>}>
        <DataTable<ByClassRow> label="By class" rows={sorted} rowKey={(r) => r.classId} rowName={(r) => r.name} onRowClick={(r) => onOpenClass(r.classId)} empty={empty}
          columns={[
            { key: 'n', header: 'Class', render: (r) => <div><p className="font-medium">{r.name}</p><p className="text-xs text-muted">{r.department ?? 'No department'}</p></div> },
            { key: 'r', header: 'Rate', align: 'right', render: (r) => <RateCell rate={r.rate} /> },
            { key: 's', header: 'Sessions', align: 'right', hideBelow: 'md', render: (r) => <span className="tabular-nums">{r.sessions}</span> },
            { key: 'l', header: 'Late', align: 'right', render: (r) => <span className="tabular-nums">{r.late}</span> },
            { key: 'a', header: 'Absent', align: 'right', render: (r) => <span className="tabular-nums">{r.absent}</span> },
            { key: 'b', header: `Under ${TARGET}%`, hideBelow: 'md', render: (r) => (r.below75 ? <Flag tone="danger" icon="users">{plural(r.below75, 'person', 'people')}</Flag> : <span className="text-label text-muted">None</span>) },
          ]}
          card={(r) => <div className="flex items-center justify-between gap-3"><div className="min-w-0"><p className="truncate font-medium">{r.name}</p><p className="text-xs text-muted">{r.sessions} sessions · {r.late} late · {r.absent} absent</p>{r.below75 > 0 && <div className="mt-1.5"><Flag tone="danger" icon="users">{`${r.below75} under ${TARGET}%`}</Flag></div>}</div><RateBadge rate={r.rate} /></div>} />
      </TablePanel>
    </div>
  )
}

// ---------- By student ----------
export function ByStudentReport({ rows, memberLabel, onOpenStudent, empty }: { rows: ByStudentRow[]; memberLabel: string; onOpenStudent: (s: { id: number; name: string; code?: string }) => void; empty: ReactNode }) {
  const sorted = [...rows].sort(byRate)
  const rate = avg(rows.map((r) => r.rate))
  const short = rows.filter((r) => r.rate !== null && r.rate < TARGET).length
  const perfect = rows.filter((r) => r.absent === 0 && r.late === 0 && r.present > 0).length
  const lateOften = rows.filter((r) => r.late >= 3).length
  const people = `${memberLabel.toLowerCase()}s`
  return (
    <div className="flex flex-col gap-4">
      <ReportSummary label={`Average per ${memberLabel.toLowerCase()}`} value={rate === null ? '—' : `${rate}%`} badge={<TargetFlag rate={rate} />} note={pts(rate)}
        stats={[
          { label: `${memberLabel}s`, value: rows.length },
          { label: `Under ${TARGET}%`, value: short, dot: 'bg-danger', note: 'Short' },
          { label: 'Late 3+ times', value: lateOften, dot: 'bg-warning' },
          { label: 'Perfect', value: perfect, dot: 'bg-present', note: 'never late or absent' },
        ]} />
      <TablePanel title={plural(rows.length, memberLabel.toLowerCase(), people)} note="Lowest rate first. Open a row for the full record." side={<div className="max-lg:hidden"><MixLegend /></div>}>
        <DataTable<ByStudentRow> label="By student" rows={sorted} rowKey={(r) => r.studentId} rowName={(r) => r.name} onRowClick={(r) => onOpenStudent({ id: r.studentId, name: r.name, code: r.code })} empty={empty}
          columns={[
            { key: 'n', header: memberLabel, render: (r) => <Person name={r.name} code={r.code} /> },
            { key: 'mix', header: 'Marks', hideBelow: 'md', render: (r) => <MixBar mix={r} /> },
            { key: 'r', header: 'Rate', align: 'right', render: (r) => <RateBadge rate={r.rate} /> },
            { key: 'm', header: 'Avg late', align: 'right', hideBelow: 'lg', render: (r) => (r.avgLateMin ? <span className="tabular-nums">{r.avgLateMin} min</span> : <span className="text-muted">—</span>) },
            { key: 'st', header: 'Standing', render: (r) => (r.rate !== null && r.rate < TARGET ? <Flag tone="danger" icon="alert">Short</Flag> : r.late >= 3 ? <Flag tone="warning" icon="clock">Often late</Flag> : <span className="text-label text-muted">Regular</span>) },
          ]}
          card={(r) => <div className="flex flex-col gap-2.5"><div className="flex items-center justify-between gap-3"><Person name={r.name} code={r.code} /><RateBadge rate={r.rate} /></div><MixBar mix={r} /></div>} />
      </TablePanel>
    </div>
  )
}

// ---------- Late ----------
const lateTone = (m: number) => (m >= 15 ? 'danger' : 'warning') as 'danger' | 'warning'
export function LateReport({ rows, memberLabel, empty }: { rows: LateRow[]; memberLabel: string; empty: ReactNode }) {
  const people = new Map<number, { name: string; n: number }>()
  for (const r of rows) { const p = people.get(r.student.id) ?? { name: r.student.name, n: 0 }; p.n++; people.set(r.student.id, p) }
  const top = [...people.values()].sort((a, b) => b.n - a.n)[0]
  const mean = rows.length ? Math.round(rows.reduce((s, r) => s + r.lateByMin, 0) / rows.length) : 0
  const big = rows.filter((r) => r.lateByMin >= 15).length
  return (
    <div className="flex flex-col gap-4">
      <ReportSummary label="Late arrivals" value={rows.length.toLocaleString()} note={`by ${plural(people.size, memberLabel.toLowerCase())}`}
        stats={[
          { label: 'Average', value: `${mean} min`, dot: 'bg-warning', note: 'late by' },
          { label: '15 min or more', value: big, dot: 'bg-danger' },
          { label: `${memberLabel}s late`, value: people.size },
          { label: 'Most often', value: top ? `${top.n}×` : '—', note: top?.name ?? 'nobody' },
        ]} />
      <TablePanel title={plural(rows.length, 'late arrival')} note="Newest first. 15 minutes or more is shown in red.">
        <DataTable<LateRow> label="Late arrivals" rows={rows} rowKey={(r) => r.recordId} empty={empty}
          columns={[
            { key: 'n', header: memberLabel, render: (r) => <Person name={r.student.name} code={r.student.code} /> },
            { key: 'c', header: 'Class', hideBelow: 'md', render: (r) => r.className },
            { key: 'd', header: 'Date', render: (r) => <span className="whitespace-nowrap">{dateLong(r.date)}</span> },
            { key: 'ci', header: 'Checked in', align: 'right', render: (r) => <span className="tabular-nums">{timeOf(r.checkInAt)}</span> },
            { key: 'lb', header: 'Late by', render: (r) => <Flag tone={lateTone(r.lateByMin)} icon="clock">{`${r.lateByMin} min`}</Flag> },
          ]}
          card={(r) => <div className="flex items-center justify-between gap-3"><div className="min-w-0"><p className="truncate font-medium">{r.student.name}</p><p className="text-xs text-muted">{r.className} · {dateShort(r.date)} · {timeOf(r.checkInAt)}</p></div><Flag tone={lateTone(r.lateByMin)} icon="clock">{`${r.lateByMin} min`}</Flag></div>} />
      </TablePanel>
    </div>
  )
}

// ---------- Absent ----------
function DateChips({ dates }: { dates: string[] }) {
  const shown = dates.slice(-5)
  return (
    <ul aria-label="Absent on" className="flex flex-wrap gap-1">
      {dates.length > shown.length && <li className="rounded-full bg-surface-muted px-2 py-0.5 text-2xs font-semibold text-muted">+{dates.length - shown.length} more</li>}
      {shown.map((d) => <li key={d} className="rounded-full border border-danger/20 bg-danger-subtle/60 px-2 py-0.5 text-2xs font-semibold whitespace-nowrap text-danger-ink tabular-nums">{dateShort(d)}</li>)}
    </ul>
  )
}
export function AbsentReport({ rows, memberLabel, onOpenStudent, empty }: { rows: AbsentRow[]; memberLabel: string; onOpenStudent: (s: { id: number; name: string; code?: string }) => void; empty: ReactNode }) {
  const sorted = [...rows].sort((a, b) => b.consecutive - a.consecutive || b.dates.length - a.dates.length)
  const total = rows.reduce((s, r) => s + r.dates.length, 0)
  const streak = rows.filter((r) => r.consecutive >= 3).length
  const top = [...rows].sort((a, b) => b.dates.length - a.dates.length)[0]
  return (
    <div className="flex flex-col gap-4">
      <ReportSummary label="Absences" value={total.toLocaleString()} note={`by ${plural(rows.length, memberLabel.toLowerCase())}`}
        badge={streak ? <Flag tone="danger" icon="alert">{`${streak} absent 3+ days in a row`}</Flag> : <Flag tone="success" icon="check">No long streaks</Flag>}
        stats={[
          { label: `${memberLabel}s absent`, value: rows.length },
          { label: '3+ days in a row', value: streak, dot: 'bg-danger', note: 'need a follow-up' },
          { label: 'Average', value: rows.length ? (total / rows.length).toFixed(1) : '0', note: `per ${memberLabel.toLowerCase()}` },
          { label: 'Most absences', value: top?.dates.length ?? 0, dot: 'bg-danger', note: top?.student.name ?? '—' },
        ]} />
      <TablePanel title={plural(rows.length, memberLabel.toLowerCase())} note="Longest streak first. Open a row for the full record.">
        <DataTable<AbsentRow> label="Absences" rows={sorted} rowKey={(r) => r.student.id} rowName={(r) => r.student.name} onRowClick={(r) => onOpenStudent({ id: r.student.id, name: r.student.name, code: r.student.code })} empty={empty}
          columns={[
            { key: 'n', header: memberLabel, render: (r) => <Person name={r.student.name} code={r.student.code} /> },
            { key: 'c', header: 'Class', hideBelow: 'lg', render: (r) => r.className },
            { key: 'a', header: 'Absences', align: 'right', render: (r) => <span className="text-lg font-display font-semibold tabular-nums">{r.dates.length}</span> },
            { key: 'd', header: 'Latest days', hideBelow: 'md', render: (r) => <DateChips dates={r.dates} /> },
            { key: 'k', header: 'In a row', render: (r) => (r.consecutive >= 3 ? <Flag tone="danger" icon="calendar">{`${r.consecutive} in a row`}</Flag> : <span className="text-label text-muted tabular-nums">{r.consecutive === 1 ? 'Single days' : `${r.consecutive} in a row`}</span>) },
          ]}
          card={(r) => <div className="flex flex-col gap-2"><div className="flex items-center justify-between gap-3"><Person name={r.student.name} code={r.student.code} sub={r.className} /><span className="text-lg font-display font-semibold tabular-nums">{r.dates.length}</span></div>{r.consecutive >= 3 && <Flag tone="danger" icon="calendar">{`${r.consecutive} in a row`}</Flag>}<DateChips dates={r.dates} /></div>} />
      </TablePanel>
    </div>
  )
}

// ---------- Leave ----------
const ORDER = { PENDING: 0, APPROVED: 1, REJECTED: 2 }
export function LeaveReport({ rows, memberLabel, empty }: { rows: LeaveRow[]; memberLabel: string; empty: ReactNode }) {
  const sorted = [...rows].sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.from.localeCompare(b.from))
  const count = (s: LeaveRow['status']) => rows.filter((r) => r.status === s).length
  const approvedDays = rows.filter((r) => r.status === 'APPROVED').reduce((s, r) => s + days(r.from, r.to), 0)
  return (
    <div className="flex flex-col gap-4">
      <ReportSummary label="Leave requests" value={rows.length.toLocaleString()} note={`from ${plural(new Set(rows.map((r) => r.student.id)).size, memberLabel.toLowerCase())}`}
        badge={count('PENDING') ? <Flag tone="warning" icon="more">{`${count('PENDING')} waiting`}</Flag> : undefined}
        stats={[
          { label: 'Approved', value: count('APPROVED'), dot: 'bg-success' },
          { label: 'Waiting', value: count('PENDING'), dot: 'bg-warning', note: 'need a decision' },
          { label: 'Rejected', value: count('REJECTED'), dot: 'bg-danger' },
          { label: 'Days on leave', value: approvedDays, dot: 'bg-leave', note: 'approved only' },
        ]} />
      <TablePanel title={plural(rows.length, 'request')} note="Waiting first, then by start date.">
        <DataTable<LeaveRow> label="Leave" rows={sorted} rowKey={(r) => `${r.student.id}${r.from}`} empty={empty}
          columns={[
            { key: 'n', header: memberLabel, render: (r) => <Person name={r.student.name} code={r.student.code} /> },
            { key: 't', header: 'Type', render: (r) => <span className="inline-flex items-center rounded-full border border-accent-line bg-accent-tint px-2.5 py-0.5 text-label font-medium text-accent-ink">{r.type}</span> },
            { key: 'd', header: 'Dates', render: (r) => <div><p className="whitespace-nowrap">{rangeText(r.from, r.to)}</p><p className="text-xs text-muted">{plural(days(r.from, r.to), 'day')}</p></div> },
            { key: 's', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
          card={(r) => <div className="flex items-center justify-between gap-3"><div className="min-w-0"><p className="truncate font-medium">{r.student.name}</p><p className="text-xs text-muted">{r.type} · {rangeText(r.from, r.to)} · {plural(days(r.from, r.to), 'day')}</p></div><StatusBadge status={r.status} /></div>} />
      </TablePanel>
    </div>
  )
}
