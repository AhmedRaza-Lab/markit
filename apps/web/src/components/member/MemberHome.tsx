// Student home (spec S5), rebuilt 2026-11-28 after the owner's critique. One job per block, in the order a student needs it:
// 1) Today: am I marked? -> Scan button.  2) Standing: the big % and what it means.  3) Recent classes as the
// register strip (the signature) + the 4 counts.  4) Leave: my latest request, or a link to ask.
// Data: GET /dashboard/today (today + month counts), GET /me/attendance (class days), GET /leaves?mine=1.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../lib/api'
import { Icon } from '../Icon'
import { SvgIcon } from '../SvgIcon'
import { StatusBadge, timeOf, type AnyStatus } from '../StatusBadge'
import { RateCard } from './RateCard'
import { RegisterStrip, type StripDay } from './RegisterStrip'
import { dayCount, daysText, rangeText, type LeaveItem } from '../leave/leaveShared'
import qrIcon from '../../assets/icons/qr.svg'

export type MemberHomeData = {
  today: { className: string; status: AnyStatus; checkedInAt: string | null }[]
  month: { present: number; late: number; absent: number; leave: number; percent: number | null }
}

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
const RECENT = 12 // how many class days the strip shows on the home page

export function MemberHome({ data }: { data: MemberHomeData }) {
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-5">
        <TodayCard today={data.today} />
        <LeaveRow />
      </div>
      <div className="flex flex-col gap-5">
        <RateCard counts={data.month} />
        <RecentClasses month={data.month} />
      </div>
    </div>
  )
}

// Today: a clear yes/no and the one action. No big empty banner.
function TodayCard({ today }: { today: MemberHomeData['today'] }) {
  const date = new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })
  return (
    <section aria-labelledby="today-title" className="rounded-2xl border border-line bg-white p-6 max-md:p-5">
      <p className="text-[13px] font-medium text-muted">{date}</p>
      {today.length === 0 ? (
        <>
          <h2 id="today-title" className="mt-1 text-xl font-bold tracking-[-0.01em]">Not checked in yet</h2>
          <p className="mt-1 text-sm text-muted">Scan the QR on your teacher's screen, or type the class code.</p>
          <Link to="/check-in"
            className={`mt-4 flex h-12 items-center justify-center gap-2 rounded-[10px] bg-primary text-[15px] font-semibold text-white hover:bg-primary-dark ${focusRing}`}>
            <SvgIcon src={qrIcon} className="size-5" /> Scan to check in
          </Link>
        </>
      ) : (
        <>
          <h2 id="today-title" className="mt-1 text-xl font-bold tracking-[-0.01em]">Today</h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {today.map((t, i) => (
              <li key={i} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{t.className}</p>
                  {t.checkedInAt && <time dateTime={t.checkedInAt} className="text-xs text-muted tabular-nums">{timeOf(t.checkedInAt)}</time>}
                </div>
                <StatusBadge status={t.status} />
              </li>
            ))}
          </ul>
          <Link to="/check-in" className={`mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline ${focusRing}`}>
            <SvgIcon src={qrIcon} className="size-4" /> Check in to another class
          </Link>
        </>
      )}
    </section>
  )
}

// Recent classes: the register strip (last class days) + Present / Late / Absent / Leave in one hairline row.
function RecentClasses({ month }: { month: MemberHomeData['month'] }) {
  const [days, setDays] = useState<StripDay[] | null>(null)
  useEffect(() => {
    api<{ days: StripDay[] }>('/me/attendance')
      .then((r) => setDays([...r.days].reverse().slice(-RECENT))) // API sends newest first; strip reads left to right
      .catch(() => setDays([]))
  }, [])

  const counts = [
    { label: 'Present', value: month.present, cls: 'text-success' },
    { label: 'Late', value: month.late, cls: 'text-warning' },
    { label: 'Absent', value: month.absent, cls: 'text-danger' },
    { label: 'Leave', value: month.leave, cls: 'text-leave' },
  ]

  return (
    <section aria-labelledby="recent-title" className="rounded-2xl border border-line bg-white p-6 max-md:p-5">
      <div className="flex items-baseline justify-between">
        <h2 id="recent-title" className="text-base font-semibold">Recent classes</h2>
        <Link to="/attendance" className={`text-sm font-semibold text-primary hover:underline ${focusRing}`}>History</Link>
      </div>
      <div className="mt-4 min-h-9">
        {days === null ? <div className="skeleton h-9 rounded-md" /> :
          days.length === 0 ? <p className="text-sm text-muted">No classes recorded this month yet.</p> :
          <RegisterStrip days={days} />}
      </div>
      <dl className="mt-5 grid grid-cols-4 divide-x divide-line border-t border-line pt-4">
        {counts.map((c) => (
          <div key={c.label} className="px-3 first:pl-0">
            <dt className="text-xs text-muted">{c.label}</dt>
            <dd className={`text-xl font-bold tabular-nums ${c.cls}`}>{c.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

// Leave: shows the newest request and its status, so the student sees an answer without opening the page.
function LeaveRow() {
  const [latest, setLatest] = useState<LeaveItem | null | undefined>(undefined) // undefined = loading, null = none
  useEffect(() => {
    api<{ leaves: LeaveItem[] }>('/leaves?mine=1').then((r) => setLatest(r.leaves[0] ?? null)).catch(() => setLatest(null))
  }, [])

  return (
    <Link to="/leave" className={`flex min-h-16 items-center gap-3 rounded-2xl border border-line bg-white px-5 py-4 hover:bg-canvas ${focusRing}`}>
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary-subtle text-primary"><Icon name="calendar" className="size-[18px]" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">Leave</span>
        <span className="block truncate text-[13px] text-muted tabular-nums">
          {latest === undefined ? 'Loading…' : latest === null ? 'Ask for leave when you can\'t attend'
            : `${rangeText(latest.fromDate, latest.toDate)} · ${daysText(dayCount(latest.fromDate, latest.toDate))}`}
        </span>
      </span>
      {latest && <StatusBadge status={latest.status} />}
      <Icon name="chevronRight" className="size-4 shrink-0 text-faint" />
    </Link>
  )
}
