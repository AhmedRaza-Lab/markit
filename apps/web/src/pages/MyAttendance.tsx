// A student's own attendance for one month (spec S15), rebuilt 2026-11-28 after the owner's critique.
// No full calendar any more (it was mostly empty cells and repeated the list). Instead:
// standing card (big % + what it means) -> register strip of the month's class days -> a filterable list.
// Data: GET /me/attendance?month=YYYY-MM (days come newest first).
import { useCallback, useEffect, useState } from 'react'
import { api } from '../lib/api'
import { Icon } from '../components/Icon'
import { EmptyState, ErrorCard, Skeleton } from '../components/States'
import { StatusBadge, timeOf, type AnyStatus } from '../components/StatusBadge'
import { RateCard } from '../components/member/RateCard'
import { RegisterStrip } from '../components/member/RegisterStrip'

type Day = { date: string; status: AnyStatus; items: { className: string; status: AnyStatus; checkedInAt: string | null }[] }
type Data = {
  month: string
  days: Day[]
  summary: { present: number; late: number; absent: number; leave: number; percent: number | null }
}
type Filter = 'ALL' | 'LATE' | 'ABSENT' | 'LEAVE'

// A Date as "2026-11-21" in local time (toISOString would use UTC and can shift the day)
const localKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const thisMonth = () => localKey(new Date()).slice(0, 7)

function shiftMonth(month: string, by: number) {
  const [y = 2000, m = 1] = month.split('-').map(Number)
  return localKey(new Date(y, m - 1 + by, 1)).slice(0, 7)
}
const monthName = (month: string) => new Date(`${month}-01T00:00`).toLocaleDateString([], { month: 'long', year: 'numeric' })
const monthOnly = (month: string) => new Date(`${month}-01T00:00`).toLocaleDateString([], { month: 'long' })

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'LATE', label: 'Late' },
  { value: 'ABSENT', label: 'Absent' },
  { value: 'LEAVE', label: 'Leave' },
]

export default function MyAttendance() {
  const [month, setMonth] = useState(thisMonth)
  const [data, setData] = useState<Data | null>(null)
  const [failed, setFailed] = useState(false)
  const [filter, setFilter] = useState<Filter>('ALL')

  const load = useCallback(() => {
    setFailed(false)
    setData(null)
    api<Data>(`/me/attendance?month=${month}`).then(setData).catch(() => setFailed(true))
  }, [month])
  useEffect(load, [load])

  // Strip square -> show that day in the list (clear the filter first so it is there)
  function pick(date: string) {
    setFilter('ALL')
    requestAnimationFrame(() => {
      const el = document.getElementById(`day-${date}`)
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      el?.focus({ preventScroll: true })
    })
  }

  const atLatest = month >= thisMonth()
  const count = (f: Filter) => (data ? data.days.filter((d) => f === 'ALL' || d.items.some((i) => i.status === f)).length : 0)
  const shown = data ? data.days.filter((d) => filter === 'ALL' || d.items.some((i) => i.status === filter)) : []

  return (
    <div className="mx-auto flex max-w-[960px] flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] leading-tight font-bold tracking-[-0.02em] max-md:text-2xl">My attendance</h1>
        <div className="flex items-center gap-1 rounded-[10px] border border-line bg-white p-0.5">
          <MonthButton label="Previous month" icon="chevronLeft" onClick={() => setMonth(shiftMonth(month, -1))} />
          <span aria-live="polite" className="min-w-[132px] text-center text-sm font-semibold tabular-nums">{monthName(month)}</span>
          <MonthButton label="Next month" icon="chevronRight" disabled={atLatest} onClick={() => setMonth(shiftMonth(month, 1))} />
        </div>
      </header>

      {failed && <ErrorCard title="Couldn't load your attendance" reason="The server didn't answer." onRetry={load} />}
      {!failed && !data && (
        <div role="status" aria-label="Loading" className="flex flex-col gap-5">
          <Skeleton className="h-[200px] rounded-2xl" />
          <Skeleton className="h-[260px] rounded-2xl" />
        </div>
      )}

      {data && data.days.length === 0 && (
        <section className="rounded-2xl border border-line bg-white px-4">
          <EmptyState icon="calendar" title={`No classes recorded in ${monthOnly(month)}`}
            help="Your check-ins will show here, one line per class." />
        </section>
      )}

      {data && data.days.length > 0 && (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="flex flex-col gap-5">
            <RateCard counts={data.summary} label={monthName(month)} />
            <section aria-labelledby="strip-title" className="rounded-2xl border border-line bg-white p-6 max-md:p-5">
              <h2 id="strip-title" className="text-base font-semibold">Class days</h2>
              <p className="mb-4 text-[13px] text-muted">One square per day you had class. Tap one to see it below.</p>
              <RegisterStrip days={[...data.days].reverse()} onPick={pick} />
            </section>
          </div>

          <section aria-labelledby="list-title" className="rounded-2xl border border-line bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
              <h2 id="list-title" className="text-base font-semibold">Every class</h2>
              <div role="group" aria-label="Show" className="flex gap-1.5">
                {FILTERS.map((f) => (
                  <button key={f.value} type="button" aria-pressed={filter === f.value} onClick={() => setFilter(f.value)}
                    className={`h-8 rounded-full px-3 text-[13px] font-semibold tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                      filter === f.value ? 'bg-ink text-white' : 'border border-line text-muted hover:text-ink'}`}>
                    {f.label} {count(f.value)}
                  </button>
                ))}
              </div>
            </div>
            {shown.length === 0 ? (
              <p className="px-5 py-8 text-sm text-muted">
                {filter === 'LATE' ? 'No late arrivals this month.' : filter === 'ABSENT' ? 'No absences this month.' : 'No leave this month.'}
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {shown.map((d) => {
                  const date = new Date(`${d.date}T00:00`)
                  const isToday = d.date === localKey(new Date())
                  return (
                    <li key={d.date} id={`day-${d.date}`} tabIndex={-1}
                      className="flex gap-4 px-5 py-3 outline-none focus-visible:bg-primary-subtle">
                      {/* Date column: weekday over a big day number, like a register margin */}
                      <div className={`w-10 shrink-0 text-center ${isToday ? 'text-primary' : ''}`}>
                        <div className="text-[11px] font-semibold text-muted uppercase">{date.toLocaleDateString([], { weekday: 'short' })}</div>
                        <div className="text-lg leading-tight font-bold tabular-nums">{date.getDate()}</div>
                      </div>
                      <ul className="flex min-w-0 flex-1 flex-col gap-2 self-center">
                        {d.items.map((i, n) => (
                          <li key={n} className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium">{i.className}</p>
                              <p className="text-xs text-muted tabular-nums">
                                {i.checkedInAt ? <time dateTime={i.checkedInAt}>{timeOf(i.checkedInAt)}</time> : 'No check-in'}
                              </p>
                            </div>
                            <StatusBadge status={i.status} />
                          </li>
                        ))}
                      </ul>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  )
}

function MonthButton({ label, icon, disabled, onClick }: { label: string; icon: 'chevronLeft' | 'chevronRight'; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick}
      className="grid size-10 cursor-pointer place-items-center rounded-lg text-ink hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:text-faint disabled:hover:bg-transparent">
      <Icon name={icon} />
    </button>
  )
}
