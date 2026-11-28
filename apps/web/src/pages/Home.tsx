// Dashboard "today" (Figma 03, spec S4). Admin = whole organization, teacher = own classes,
// member = own status + month % (member screen gets its full design in step P6).
// Only data the API sends is shown: the week chart and "By class" wait for API D4, so they are not drawn yet.
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { api } from '../lib/api'
import { roleLabels } from '../lib/labels'
import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { StatCard } from '../components/StatCard'
import { EmptyState, ErrorCard, Skeleton, TableSkeleton } from '../components/States'
import { StatusBadge, timeOf, type AnyStatus } from '../components/StatusBadge'
import { Tabs } from '../components/Tabs'
import { MemberHome } from '../components/member/MemberHome'

type Summary = { present: number; late: number; absent: number; leave: number; percent: number | null }
type Latest = { id: number; name: string; code: string | null; className: string; status: AnyStatus; method: string; checkedInAt: string }
type StaffData = {
  role: 'ADMIN' | 'MANAGER'
  counts: { present: number; late: number; absent: number; leave: number }
  rate: number | null
  latest: Latest[]
  live: { id: number; className: string; classCode: string; isGate: boolean; startsAt: string; checkedIn: number }[]
}
type MemberData = { role: 'MEMBER'; today: { className: string; status: AnyStatus; checkedInAt: string | null }[]; month: Summary }

const METHOD: Record<string, string> = { QR: 'QR scan', CODE: 'Class code', KIOSK: 'Kiosk', MANUAL: 'Manual' }

function greeting(name: string) {
  const h = new Date().getHours()
  const part = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
  return `${part}, ${name.split(' ')[0]}`
}

export default function Home() {
  const { user } = useAuth()
  const [data, setData] = useState<StaffData | MemberData | null>(null)
  const [failed, setFailed] = useState(false)

  const load = useCallback(() => {
    setFailed(false)
    api<StaffData | MemberData>('/dashboard/today').then(setData).catch(() => setFailed(true))
  }, [])
  useEffect(load, [load])

  if (!user) return null
  const today = new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const staff = user.role !== 'MEMBER'

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={staff ? 'Dashboard' : greeting(user.name)}
        subtitle={staff ? [today, greeting(user.name)] : [today]}
        actions={staff && (
          <>
            {user.role === 'ADMIN' && <MemberSearch />}
            {user.role === 'ADMIN' ? (
              <a href="/kiosk" target="_blank" rel="noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                Open check-in kiosk
              </a>
            ) : (
              <Link to="/check-in"
                className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                Start session
              </Link>
            )}
          </>
        )}
      />

      {failed && <ErrorCard title="Couldn't load today's attendance" reason="The server didn't answer." onRetry={load} />}
      {!failed && !data && <DashboardSkeleton />}
      {data?.role === 'MEMBER' && <MemberView data={data} />}
      {data && data.role !== 'MEMBER' && <StaffView data={data} labels={roleLabels(user.org.type)} />}
    </div>
  )
}

// Admin search: opens the Members page filtered by the text (spec S4).
function MemberSearch() {
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  function submit(e: FormEvent) {
    e.preventDefault()
    if (q.trim()) navigate(`/members?search=${encodeURIComponent(q.trim())}`)
  }
  return (
    <form role="search" onSubmit={submit} className="relative max-md:w-full">
      <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" />
      <label htmlFor="dash-search" className="sr-only">Search members</label>
      <input id="dash-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, ID or roll no."
        className="h-10 w-72 rounded-[10px] border border-line-strong bg-white pr-3 pl-9 text-sm outline-none placeholder:text-faint focus:border-primary focus:ring-2 focus:ring-primary/20 max-md:w-full" />
    </form>
  )
}

function DashboardSkeleton() {
  return (
    <>
      <div className="grid grid-cols-4 gap-6 max-lg:grid-cols-2 max-md:gap-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[136px] rounded-2xl" />)}
      </div>
      <Card><TableSkeleton /></Card>
    </>
  )
}

function StaffView({ data, labels }: { data: StaffData; labels: ReturnType<typeof roleLabels> }) {
  const { counts } = data
  const [tab, setTab] = useState<'ALL' | 'PRESENT' | 'LATE'>('ALL')
  const nothingToday = counts.present + counts.late + counts.absent + counts.leave === 0
  const rows = tab === 'ALL' ? data.latest : data.latest.filter((r) => r.status === tab)
  const n = (s: AnyStatus) => data.latest.filter((r) => r.status === s).length

  return (
    <>
      {/* Row 1: the rate leads (brand gradient), then the three counts */}
      <div className="grid grid-cols-4 gap-6 max-lg:grid-cols-2 max-md:gap-4">
        <StatCard lead icon="chart" label="Attendance rate" value={data.rate === null ? '—' : `${data.rate}%`} hint="Target 75%" />
        <StatCard icon="users" tone="success" label="Present today" value={counts.present} />
        <StatCard icon="clock" tone="warning" label="Late arrivals" value={counts.late} />
        <StatCard icon="alert" tone="danger" label="Absent today" value={counts.absent}
          hint={counts.leave > 0 ? `+${counts.leave} on leave` : undefined} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        {/* Today's check-ins. Absent people need API D4, so only check-ins are listed (tab counts match the list). */}
        <Card title="Today's check-ins" subtitle="Latest 20, newest first">
          {nothingToday ? (
            <EmptyState title="No one has checked in yet today"
              help={`Start a session, or let ${labels.MEMBER.many.toLowerCase()} check in at the kiosk.`}
              action={<Link to="/check-in"><Button block={false}>Start session</Button></Link>} />
          ) : (
            <>
              <Tabs label="Check-in status" style="pill" value={tab} onChange={setTab}
                items={[
                  { value: 'ALL', label: 'All', count: data.latest.length },
                  { value: 'PRESENT', label: 'Present', count: n('PRESENT') },
                  { value: 'LATE', label: 'Late', count: n('LATE') },
                ]} />
              {rows.length === 0 ? (
                <EmptyState title={tab === 'LATE' ? 'No late arrivals' : 'No check-ins in this list'} />
              ) : (
                <CheckinTable rows={rows} memberLabel={labels.MEMBER.one} />
              )}
            </>
          )}
        </Card>

        <LiveNow live={data.live} />
      </div>
    </>
  )
}

function CheckinTable({ rows, memberLabel }: { rows: Latest[]; memberLabel: string }) {
  return (
    <>
      {/* Desktop and tablet: table */}
      <table className="mt-4 w-full text-left text-sm max-md:hidden">
        <thead>
          <tr className="border-y border-line bg-canvas text-xs font-semibold tracking-wide text-muted uppercase">
            <th scope="col" className="px-3 py-2.5">{memberLabel}</th>
            <th scope="col" className="px-3 py-2.5">Class</th>
            <th scope="col" className="px-3 py-2.5">Check-in</th>
            <th scope="col" className="px-3 py-2.5 max-lg:hidden">Method</th>
            <th scope="col" className="px-3 py-2.5">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="h-14 border-b border-line last:border-0">
              <td className="px-3">
                <div className="flex items-center gap-3">
                  <Avatar name={r.name} />
                  <div className="min-w-0">
                    <div className="truncate font-medium">{r.name}</div>
                    {r.code && <div className="text-xs text-muted">{r.code}</div>}
                  </div>
                </div>
              </td>
              <td className="px-3 text-muted">{r.className}</td>
              <td className="px-3"><time dateTime={r.checkedInAt}>{timeOf(r.checkedInAt)}</time></td>
              <td className="px-3 text-muted max-lg:hidden">{METHOD[r.method] ?? r.method}</td>
              <td className="px-3"><StatusBadge status={r.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Phone: one card per person */}
      <ul className="mt-4 divide-y divide-line md:hidden">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center gap-3 py-3">
            <Avatar name={r.name} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{r.name}</div>
              <div className="text-xs text-muted">
                {r.className} · <time dateTime={r.checkedInAt}>{timeOf(r.checkedInAt)}</time>
              </div>
            </div>
            <StatusBadge status={r.status} />
          </li>
        ))}
      </ul>
    </>
  )
}

function LiveNow({ live }: { live: StaffData['live'] }) {
  return (
    <Card title="Live now" className="self-start">
      {live.length === 0 ? (
        <p className="text-sm text-muted">No class is live right now.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {live.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="size-2 shrink-0 rounded-full bg-danger" aria-hidden />
                  <span className="truncate text-sm font-semibold">{s.className}</span>
                  {s.isGate && <span className="rounded-md bg-surface-muted px-1.5 text-xs text-muted">Gate</span>}
                </div>
                <div className="mt-0.5 text-xs text-muted">
                  Started <time dateTime={s.startsAt}>{timeOf(s.startsAt)}</time> · <span className="tabular-nums">{s.checkedIn}</span> checked in
                </div>
              </div>
              <Link to="/check-in" className="text-sm font-semibold text-primary hover:underline">Open</Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

// Member home (spec S5): the cards live in components/member/MemberHome.tsx.
function MemberView({ data }: { data: MemberData }) {
  return <MemberHome data={data} />
}
