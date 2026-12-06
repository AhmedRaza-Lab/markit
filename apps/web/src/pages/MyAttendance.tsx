// A student's own attendance for one month (plan D3). Standing card (big % and what it means) -> register strip of the
// class days -> a filterable list where every record says WHEN you were marked, how late, the expected time, who marked
// it and how, and a "Corrected" chip if a teacher changed it. Data: GET /me/records?from=&to= (mock until the backend exists).
import { useMemo, useState } from 'react'
import { myRecords, type MyRecord } from '../api/endpoints/people'
import { addDays, isoDay, METHOD_TEXT, timeOf } from '../lib/format'
import { useApi } from '../lib/useApi'
import { Icon } from '../components/Icon'
import { EmptyState, ErrorCard, Skeleton } from '../components/States'
import { Chip } from '../components/ds/Controls'
import { StatusBadge, type AnyStatus } from '../components/StatusBadge'
import { RateCard } from '../components/member/RateCard'
import { RegisterStrip } from '../components/member/RegisterStrip'

type Filter = 'ALL' | 'LATE' | 'ABSENT' | 'LEAVE'
const FILTERS: { value: Filter; label: string }[] = [{ value: 'ALL', label: 'All' }, { value: 'LATE', label: 'Late' }, { value: 'ABSENT', label: 'Absent' }, { value: 'LEAVE', label: 'Leave' }]

const thisMonth = () => isoDay(new Date()).slice(0, 7)
const shiftMonth = (m: string, by: number) => isoDay(new Date(Number(m.slice(0, 4)), Number(m.slice(5)) - 1 + by, 1)).slice(0, 7)
const monthName = (m: string) => new Date(`${m}-01T00:00`).toLocaleDateString([], { month: 'long', year: 'numeric' })

export default function MyAttendance() {
  const [month, setMonth] = useState(thisMonth)
  const [filter, setFilter] = useState<Filter>('ALL')
  const from = `${month}-01`
  const to = addDays(`${shiftMonth(month, 1)}-01`, -1)
  const { data, error, reload } = useApi(() => myRecords(from, to), [month])

  const marked = useMemo(() => (data ?? []).filter((r) => r.status), [data])
  const counts = useMemo(() => {
    const n = (s: string) => marked.filter((r) => r.status === s).length
    const att = n('PRESENT') + n('LATE'), den = att + n('ABSENT')
    return { present: n('PRESENT'), late: n('LATE'), absent: n('ABSENT'), leave: n('LEAVE'), percent: den ? Math.round((att / den) * 100) : null }
  }, [marked])
  const days = useMemo(() => {
    const worst: Record<string, AnyStatus> = {}
    const rank: Record<string, number> = { ABSENT: 4, LATE: 3, LEAVE: 2, PRESENT: 1 }
    for (const r of marked) if (rank[r.status!]! > (rank[worst[r.date] ?? ''] ?? 0)) worst[r.date] = r.status!
    return Object.entries(worst).sort(([a], [b]) => a.localeCompare(b)).map(([date, status]) => ({ date, status }))
  }, [marked])
  const rows = marked.filter((r) => filter === 'ALL' || r.status === filter)

  return (
    <div className="mx-auto flex max-w-[720px] flex-col gap-5">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-[32px] leading-tight font-extrabold tracking-[-0.02em] max-sm:text-[26px]">History</h1>
        <div className="flex items-center gap-1" role="group" aria-label="Month">
          <button type="button" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))} className="grid size-10 place-items-center rounded-lg text-muted hover:bg-surface-muted focus-visible:outline-3 focus-visible:outline-focus"><Icon name="chevronLeft" /></button>
          <span className="min-w-32 text-center text-sm font-semibold">{monthName(month)}</span>
          <button type="button" aria-label="Next month" disabled={month >= thisMonth()} onClick={() => setMonth(shiftMonth(month, 1))} className="grid size-10 place-items-center rounded-lg text-muted hover:bg-surface-muted focus-visible:outline-3 focus-visible:outline-focus disabled:opacity-30"><Icon name="chevronRight" /></button>
        </div>
      </header>

      {error ? <ErrorCard title="Couldn't load your attendance" reason={error.message} onRetry={reload} /> : !data ? (
        <><Skeleton className="h-52 rounded-2xl" /><Skeleton className="h-40 rounded-2xl" /></>
      ) : marked.length === 0 ? (
        <section className="rounded-2xl border border-line bg-white shadow-card"><EmptyState title={`No classes recorded in ${monthName(month)}`} help="Classes you attend will show here after your teacher scans your QR." /></section>
      ) : (
        <>
          <RateCard counts={counts} label={monthName(month)} />
          <section className="rounded-2xl border border-line bg-white shadow-card p-6 max-md:p-5" aria-label="Class days">
            <div className="mb-3 flex items-baseline justify-between gap-3"><h2 className="text-lg font-bold">Class days</h2><p className="text-xs text-muted">Tap a day to see it below</p></div>
            <RegisterStrip days={days} onPick={(d) => { setFilter('ALL'); requestAnimationFrame(() => document.getElementById(`day-${d}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })) }} /></section>
          <section className="rounded-2xl border border-line bg-white shadow-card">
            <div className="flex flex-wrap gap-2 border-b border-line p-4" role="group" aria-label="Filter by status">
              {/* Counts on each pill, so nobody taps "Absent" to find an empty list */}
              {FILTERS.map((f) => {
                const n = f.value === 'ALL' ? marked.length : marked.filter((r) => r.status === f.value).length
                return (
                  <Chip key={f.value} pressed={filter === f.value} onClick={() => setFilter(f.value)}>{f.label} {n}</Chip>
                )
              })}
            </div>
            {rows.length === 0 ? <EmptyState icon="check" title={`No ${FILTERS.find((f) => f.value === filter)!.label.toLowerCase()} days in ${monthName(month)}`} /> : (
              <ul className="divide-y divide-line">{rows.map((r) => <Row key={r.id} r={r} />)}</ul>
            )}
          </section>
        </>
      )}
    </div>
  )
}

function Row({ r }: { r: MyRecord }) {
  const last = r.corrections[r.corrections.length - 1]
  return (
    <li id={`day-${r.date}`} tabIndex={-1} className="flex flex-col gap-1 px-5 py-4 max-md:px-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{r.className}</p>
          <p className="text-xs text-muted tabular-nums">{new Date(`${r.date}T00:00`).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })} · expected {timeOf(r.expectedStart)}–{timeOf(r.expectedEnd)}</p>
        </div>
        <StatusBadge status={r.status!} />
      </div>
      <p className="text-[13px] text-muted tabular-nums">
        {r.checkInAt ? <>Marked {timeOf(r.checkInAt)}{r.lateByMin ? <span className="font-semibold text-warning"> · late by {r.lateByMin} min</span> : ''}</> : 'No check-in'}
        {r.method && <> · {METHOD_TEXT[r.method]}{r.markedBy && r.method !== 'AUTO_ABSENT' && r.method !== 'LEAVE' ? ` (${r.markedBy.name})` : ''}</>}
        {last && <span title={`${last.by.name} changed ${last.from ?? 'not marked'} to ${last.to}: ${last.reason}`} className="ml-2 rounded-md border border-primary/30 bg-primary-subtle px-1.5 py-0.5 text-[11px] font-medium text-primary-dark">Corrected</span>}
      </p>
    </li>
  )
}
