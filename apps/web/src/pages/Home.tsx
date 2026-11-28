// Dashboard "today". Admin = whole organization, teacher = own classes, member = own status + month %.
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { api } from '../lib/api'
import { StatCard } from '../components/StatCard'
import { StatusBadge, timeOf, type AnyStatus } from '../components/StatusBadge'

type Summary = { present: number; late: number; absent: number; leave: number; percent: number | null }
type StaffData = {
  role: 'ADMIN' | 'MANAGER'
  counts: { present: number; late: number; absent: number; leave: number }
  rate: number | null
  latest: { id: number; name: string; code: string | null; className: string; status: AnyStatus; method: string; checkedInAt: string }[]
  live: { id: number; className: string; classCode: string; isGate: boolean; checkedIn: number }[]
}
type MemberData = { role: 'MEMBER'; today: { className: string; status: AnyStatus; checkedInAt: string | null }[]; month: Summary }

export default function Home() {
  const { user } = useAuth()
  const [data, setData] = useState<StaffData | MemberData | null>(null)

  useEffect(() => {
    api<StaffData | MemberData>('/dashboard/today').then(setData)
  }, [])

  if (!user) return null
  const today = new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[28px] font-bold">Dashboard</h1>
        <p className="text-sm text-muted">
          {today} · {user.name}
        </p>
      </div>

      {!data && <p className="text-sm text-muted">Loading…</p>}
      {data?.role === 'MEMBER' && <MemberView data={data} />}
      {data && data.role !== 'MEMBER' && <StaffView data={data} />}
    </div>
  )
}

function MemberView({ data }: { data: MemberData }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="This month" value={data.month.percent === null ? '–' : `${data.month.percent}%`} hint="Attendance" />
        <StatCard label="Present days" value={data.month.present + data.month.late} hint={`${data.month.late} late`} />
        <StatCard label="Absent days" value={data.month.absent} />
        <StatCard label="Leave days" value={data.month.leave} />
      </div>
      <div className="flex flex-col gap-3 rounded-xl border border-line bg-white p-6">
        <h2 className="text-base font-semibold">Today</h2>
        {data.today.length === 0 && (
          <p className="text-sm text-muted">
            Not marked yet. <Link to="/check-in" className="font-medium text-primary">Check in</Link>
          </p>
        )}
        {data.today.map((t, i) => (
          <div key={i} className="flex items-center justify-between border-t border-line pt-3 first:border-0 first:pt-0">
            <span className="text-sm">
              {t.className}
              {t.checkedInAt && <span className="text-muted"> · {timeOf(t.checkedInAt)}</span>}
            </span>
            <StatusBadge status={t.status} />
          </div>
        ))}
      </div>
    </>
  )
}

function StaffView({ data }: { data: StaffData }) {
  const { counts } = data
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Present" value={counts.present} />
        <StatCard label="Late" value={counts.late} />
        <StatCard label="Absent" value={counts.absent} />
        <StatCard label="On leave" value={counts.leave} />
        <StatCard label="Attendance rate" value={data.rate === null ? '–' : `${data.rate}%`} hint="Present + late" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="rounded-xl border border-line bg-white p-6">
          <h2 className="mb-3 text-base font-semibold">Latest check-ins</h2>
          {data.latest.length === 0 ? (
            <p className="text-sm text-muted">No check-ins yet today.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-muted">
                <tr>
                  <th className="pb-2 font-medium">Name</th>
                  <th className="pb-2 font-medium">Class</th>
                  <th className="pb-2 font-medium">Time</th>
                  <th className="pb-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.latest.map((r) => (
                  <tr key={r.id} className="border-t border-line">
                    <td className="py-2.5">
                      <div className="font-medium">{r.name}</div>
                      <div className="text-xs text-muted">{r.code}</div>
                    </td>
                    <td className="py-2.5">{r.className}</td>
                    <td className="py-2.5">
                      {timeOf(r.checkedInAt)} <span className="text-xs text-muted">{r.method.toLowerCase()}</span>
                    </td>
                    <td className="py-2.5">
                      <StatusBadge status={r.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="flex flex-col gap-3 self-start rounded-xl border border-line bg-white p-6">
          <h2 className="text-base font-semibold">Live sessions</h2>
          {data.live.length === 0 && <p className="text-sm text-muted">Nothing live right now.</p>}
          {data.live.map((s) => (
            <Link key={s.id} to="/check-in" className="flex items-center justify-between rounded-lg border border-line px-3 py-2.5 hover:bg-canvas">
              <span className="text-sm font-medium">
                {s.className}
                {s.isGate && <span className="ml-2 rounded bg-canvas px-1.5 py-0.5 text-xs text-muted">Gate</span>}
                <span className="block text-xs font-normal text-muted">{s.checkedIn} checked in</span>
              </span>
              <span className="text-sm font-bold tracking-widest text-primary">{s.classCode}</span>
            </Link>
          ))}
        </div>
      </div>
    </>
  )
}
