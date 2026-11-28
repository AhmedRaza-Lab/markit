// A member's own attendance for one month: percentage on top, then one row per day with a status badge.
import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { StatCard } from '../components/StatCard'
import { StatusBadge, timeOf, type AnyStatus } from '../components/StatusBadge'

type Data = {
  month: string
  days: { date: string; status: AnyStatus; items: { className: string; status: AnyStatus; checkedInAt: string | null }[] }[]
  summary: { present: number; late: number; absent: number; leave: number; percent: number | null }
}

export default function MyAttendance() {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7)) // "2026-11"
  const [data, setData] = useState<Data | null>(null)

  useEffect(() => {
    api<Data>(`/me/attendance?month=${month}`).then(setData)
  }, [month])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] font-bold">My attendance</h1>
        <input
          type="month"
          value={month}
          onChange={(e) => e.target.value && setMonth(e.target.value)}
          className="rounded-lg border border-line bg-white px-3 py-2 text-sm"
          aria-label="Month"
        />
      </div>

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Attendance" value={data.summary.percent === null ? '–' : `${data.summary.percent}%`} />
            <StatCard label="Present" value={data.summary.present} />
            <StatCard label="Late" value={data.summary.late} />
            <StatCard label="Absent" value={data.summary.absent} hint={`${data.summary.leave} on leave`} />
          </div>

          <div className="rounded-xl border border-line bg-white p-6">
            {data.days.length === 0 && <p className="text-sm text-muted">No attendance recorded this month.</p>}
            {data.days.map((d) => (
              <div key={d.date} className="flex items-center justify-between gap-3 border-t border-line py-3 first:border-0 first:pt-0">
                <div>
                  <div className="text-sm font-medium">
                    {new Date(d.date + 'T00:00').toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}
                  </div>
                  <div className="text-xs text-muted">
                    {d.items.map((i) => i.className + (i.checkedInAt ? ` · ${timeOf(i.checkedInAt)}` : '')).join(', ')}
                  </div>
                </div>
                <StatusBadge status={d.status} />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
