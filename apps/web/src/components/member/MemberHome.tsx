// Student home (plan D1), rebuilt for the scan flow. The student never scans: staff scan THEM.
// Order on a phone, by what a student needs: 1) My QR to show  2) Today: am I marked, when, by whom, and what timing applies
// 3) the % and what it means  4) the last class days as the register strip  5) the latest leave request.
// Data: GET /me/qr, /me/today, /me/records (mock until the backend exists), /leaves?mine=1 (real).
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { myQr, myRecords, myToday } from '../../api/endpoints/people'
import type { MemberToday } from '../../api/contracts'
import { api } from '../../lib/api'
import { addDays, isoDay, timeOf } from '../../lib/format'
import { useApi } from '../../lib/useApi'
import { Button, buttonClass } from '../Button'
import { Icon } from '../Icon'
import { ErrorCard, Skeleton } from '../States'
import { StatusBadge, type AnyStatus } from '../StatusBadge'
import { QrDisplay } from '../qr/QrDisplay'
import { printCards } from '../qr/printCards'
import { dayCount, daysText, rangeText, type LeaveItem } from '../leave/leaveShared'
import { RateCard } from './RateCard'
import { RegisterStrip, type StripDay } from './RegisterStrip'

const focusRing = 'focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus'
const RECENT = 12
// "09:00" + 10 min -> "09:10"
const addMin = (hhmm: string, min: number) => { const [h, m] = hhmm.split(':').map(Number); const t = h! * 60 + m! + min; return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}` }

export function MemberHome() {
  const today = useApi(myToday, [])
  if (today.error) return <ErrorCard title="Couldn't load your day" reason={today.error.message} onRetry={today.reload} />
  return (
    // grid-cols-1 = minmax(0, 1fr): without it the phone column grew to its widest child and the page scrolled sideways
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-5">
        <MyQrCard />
        <TodayCard data={today.data} />
        <LeaveRow />
      </div>
      <div className="flex min-w-0 flex-col gap-5">
        {today.data ? <RateCard counts={today.data.month} /> : <Skeleton className="h-52 rounded-card" />}
        <RecentClasses month={today.data?.month} />
      </div>
    </div>
  )
}

// My QR: the card the teacher scans. Big enough to read at a glance; "Show full screen" opens the page made for scanning.
function MyQrCard() {
  const { data, error, reload } = useApi(myQr, [])
  if (error) return <ErrorCard title="Couldn't load your QR" reason={error.message} onRetry={reload} />
  return (
    <section aria-labelledby="qr-title" className="rounded-card border border-line bg-white shadow-card p-6 max-md:p-5">
      <div className="flex items-start gap-5 max-sm:flex-col">
        {data ? <QrDisplay svg={data.svg} size={160} label={`Your QR code for ID ${data.code}`} /> : <Skeleton className="size-40 rounded-panel" />}
        <div className="min-w-0 flex-1">
          <h2 id="qr-title" className="text-lg font-bold">My QR</h2>
          <p className="mt-1 text-sm text-muted">Show this to your teacher or at the kiosk to be marked.</p>
          {data && (
            <p className="mt-2 text-label text-muted tabular-nums">
              {data.name} · {data.code}
              {data.version > 1 && <span className="block">Card v{data.version}, reissued {new Date(data.issuedAt).toLocaleDateString([], { day: 'numeric', month: 'short' })}</span>}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/my-qr" className={buttonClass('primary')}>Show full screen</Link>
            <Button variant="secondary" block={false} disabled={!data}
              onClick={() => data && printCards([{ name: data.name, code: data.code, orgName: data.orgName, classes: data.classes.slice(0, 2).join(', '), svg: data.svg }])}>
              Print card
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}

// Today: one row per class (a student can have several). Shows the result, when and who marked it, and which timing applies.
// The date is already in the page header, so the card only says "Today".
function TodayCard({ data }: { data: MemberToday | null }) {
  return (
    <section aria-labelledby="today-title" className="rounded-card border border-line bg-white shadow-card p-6 max-md:p-5">
      <h2 id="today-title" className="text-lg font-bold">Today</h2>
      {!data ? <Skeleton className="mt-4 h-24" /> : data.classes.length === 0 ? (
        <p className="mt-2 text-sm text-muted">No class today.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {data.classes.map(({ session, record, timing }) => {
            const status: AnyStatus = record?.status ?? (session.status === 'ENDED' ? 'ABSENT' : session.status === 'LIVE' ? 'NOT_YET' : 'SCHEDULED')
            return (
              <li key={session.id} className="flex flex-col gap-2 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{session.groupName}</p>
                    <p className="text-xs text-muted tabular-nums">{timeOf(record?.expectedStart ?? session.startsAt)}–{timeOf(record?.expectedEnd ?? session.endsAt)}{session.room ? ` · ${session.room}` : ''}</p>
                  </div>
                  <StatusBadge status={status} />
                </div>
                {record?.checkInAt ? (
                  <p className="text-label tabular-nums">
                    <time dateTime={record.checkInAt}>{timeOf(record.checkInAt)}</time>
                    {record.status === 'LATE' && record.lateByMin ? <span className="font-semibold text-warning"> · late by {record.lateByMin} min</span> : null}
                    {record.markedBy && <span className="text-muted"> · {record.method === 'KIOSK' ? record.markedBy.name : `Scanned by ${record.markedBy.name}`}</span>}
                  </p>
                ) : status === 'NOT_YET' || status === 'SCHEDULED' ? <p className="text-label text-muted">Show your QR when you arrive.</p> : null}
                {/* The one rule a student needs: until when they count as Present / Late */}
                <p className="text-xs tabular-nums text-muted">Present until {addMin(timing.startTime.value, timing.graceMin.value)} · late until {addMin(timing.startTime.value, timing.lateCutoffMin.value)}</p>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

// Recent classes: the register strip (signature) + the four month counts in one hairline row.
function RecentClasses({ month }: { month?: MemberToday['month'] }) {
  const from = useMemo(() => addDays(isoDay(new Date()), -45), [])
  const { data } = useApi(() => myRecords(from), [from])
  const days: StripDay[] | null = useMemo(() => {
    if (!data) return null
    const worst: Record<string, AnyStatus> = {}
    const rank: Record<string, number> = { ABSENT: 4, LATE: 3, LEAVE: 2, PRESENT: 1 }
    for (const r of data) if (r.status && (rank[r.status]! > (rank[worst[r.date] ?? ''] ?? 0))) worst[r.date] = r.status
    return Object.entries(worst).sort(([a], [b]) => a.localeCompare(b)).slice(-RECENT).map(([date, status]) => ({ date, status }))
  }, [data])

  // Numbers stay ink (a red "0 absent" looked like a problem); a small dot carries the status colour.
  const counts = [
    { label: 'Present', value: month?.present, dot: 'bg-present' }, { label: 'Late', value: month?.late, dot: 'bg-warning' },
    { label: 'Absent', value: month?.absent, dot: 'bg-danger' }, { label: 'On leave', value: month?.leave, dot: 'bg-leave' },
  ]
  return (
    <section aria-labelledby="recent-title" className="rounded-card border border-line bg-white shadow-card p-6 max-md:p-5">
      <div className="flex items-baseline justify-between">
        <h2 id="recent-title" className="text-lg font-bold">Recent classes</h2>
        <Link to="/attendance" className={`text-sm font-semibold text-primary-dark hover:underline ${focusRing}`}>See all</Link>
      </div>
      <div className="mt-4 min-h-9">
        {days === null ? <Skeleton className="h-9" /> : days.length === 0 ? <p className="text-sm text-muted">No classes recorded yet.</p> : <RegisterStrip days={days} />}
      </div>
      <dl className="mt-5 grid grid-cols-4 divide-x divide-line border-t border-line pt-4">
        {counts.map((c) => (
          <div key={c.label} className="px-3 first:pl-0">
            <dt className="flex items-center gap-1.5 text-xs text-muted"><span aria-hidden className={`size-2.5 rounded-full ${c.dot}`} />{c.label}</dt>
            <dd className="text-2xl font-display font-semibold tracking-[-0.02em] tabular-nums">{c.value ?? '—'}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

// Leave: the newest request and its status, with a way to ask for a new one.
function LeaveRow() {
  const { data } = useApi(() => api<{ leaves: LeaveItem[] }>('/leaves?mine=1').then((r) => r.leaves[0] ?? null), [])
  return (
    <Link to="/leave" className={`flex min-h-16 items-center gap-3 rounded-card border border-line bg-white shadow-card px-5 py-4 transition-colors hover:bg-surface-soft ${focusRing}`}>
      <span className="grid size-11 shrink-0 place-items-center rounded-panel bg-primary-light text-primary-dark"><Icon name="calendar" className="size-[18px]" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">Leave</span>
        <span className="block truncate text-label text-muted tabular-nums">
          {data === null && 'Ask for leave when you can’t attend. '}
          {data ? `${rangeText(data.fromDate, data.toDate)} · ${daysText(dayCount(data.fromDate, data.toDate))}` : 'New request'}
        </span>
      </span>
      {data && <StatusBadge status={data.status} />}
      <Icon name="chevronRight" className="size-4 shrink-0 text-faint" />
    </Link>
  )
}
