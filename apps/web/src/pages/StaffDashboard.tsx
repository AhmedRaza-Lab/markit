// Staff dashboard, Design System v2 (docs/06 Design/06 Design System v2.md). Admin: the whole organization; teacher: their classes.
// Order: header → (needs attention, only when something does) → hero rate → 5 KPI filters → trend + today's roster
// → active sessions, leave requests, scanners (admin) or My day (teacher). All numbers come from /dashboard/v2 and /dashboard/trend.
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { DashboardV2, RosterLine, RosterStatus, Session } from '../api/contracts'
import { dashboard } from '../api/endpoints/reports'
import { useAuth } from '../auth/AuthContext'
import { api } from '../lib/api'
import { timeOf } from '../lib/format'
import { useApi } from '../lib/useApi'
import { Avatar } from '../components/Avatar'
import { Button, buttonClass } from '../components/Button'
import { Card } from '../components/Card'
import { DemoDataChip } from '../components/DemoDataChip'
import { Chip, KpiCard } from '../components/ds/Controls'
import { HeroRate } from '../components/ds/HeroRate'
import { DsIcon } from '../components/ds/icons'
import { STATUS_META, STATUS_ORDER } from '../components/ds/status'
import { TrendCard } from '../components/ds/TrendChart'
import { Icon } from '../components/Icon'
import { LEAVE_TYPES, rangeText, type LeaveItem } from '../components/leave/leaveShared'
import { PageHeader } from '../components/PageHeader'
import { ErrorCard, Skeleton } from '../components/States'
import { StatusBadge } from '../components/StatusBadge'
import { useToast } from '../components/Toast'

type Filter = 'ALL' | RosterStatus
const link = 'text-sm font-semibold text-primary-dark hover:underline'

export default function StaffDashboard() {
  const { user } = useAuth()
  const { data, error, reload, refresh } = useApi(dashboard, [])
  const [filter, setFilter] = useState<Filter>('ALL')
  const [tick, setTick] = useState(0) // bumps every minute so the trend refreshes with the rest

  // Keep "today" live: refresh quietly every minute while the page is open
  useEffect(() => {
    const id = setInterval(() => { refresh(); setTick((t) => t + 1) }, 60_000)
    return () => clearInterval(id)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (!user) return null
  const admin = user.role === 'ADMIN'
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Dashboard" subtitle={[today]}
        actions={<>
          <DemoDataChip />
          <Link to="/today" className={`${buttonClass('primary', 'lg')} shadow-cta`}>
            <DsIcon name="calendar" stroke={2} className="size-[18px]" /> Today's sessions
          </Link>
        </>} />

      {error ? <ErrorCard title="Couldn't load the dashboard" reason={error.message} onRetry={reload} /> : !data ? <Loading /> : (
        <>
          <Attention items={data.attention} />
          <HeroRate summary={data.summary} />

          <section aria-label="Filter roster by status" className="flex flex-wrap gap-4">
            {STATUS_ORDER.map((k) => (
              <KpiCard key={k} label={STATUS_META[k].label} dot={STATUS_META[k].dot} value={countOf(data, k)}
                sub={k === 'NOT_YET' ? notYetSub(data.summary.expected) : KPI_SUB[k]}
                pressed={filter === k} onClick={() => setFilter(filter === k ? 'ALL' : k)} />
            ))}
          </section>

          <section className="flex flex-wrap items-stretch gap-4">
            <TrendCard reloadKey={tick} />
            <RosterCard data={data} filter={filter} setFilter={setFilter} />
          </section>

          <section className="flex flex-wrap items-stretch gap-4">
            <ActiveSessions sessions={data.activeSessions} />
            <LeaveRequests onChange={refresh} />
            {admin ? <Scanners devices={data.devices} /> : <MyDay sessions={data.timeline} />}
          </section>
        </>
      )}
    </div>
  )
}

const KPI_SUB: Record<Exclude<RosterStatus, 'NOT_YET'>, string> = {
  PRESENT: 'Checked in on time', LATE: 'Arrived after start', ABSENT: 'Recorded today', LEAVE: 'Approved leave',
}
// "expected" only counts classes that have started, so say so instead of "of 0 expected" before the first class
const notYetSub = (expected: number) => (expected === 0 ? 'No class started yet' : `of ${expected} in started classes`)
const countOf = (d: DashboardV2, k: RosterStatus) =>
  ({ PRESENT: d.summary.present, LATE: d.summary.late, ABSENT: d.summary.absent, LEAVE: d.summary.leave, NOT_YET: d.summary.notYet })[k]

const third = 'flex min-w-0 flex-[1_1_300px] flex-col gap-3'

function Loading() {
  return (
    <>
      <Skeleton className="h-[188px] rounded-hero" />
      <div className="flex flex-wrap gap-4">{STATUS_ORDER.map((k) => <Skeleton key={k} className="h-[118px] flex-[1_1_170px] rounded-card" />)}</div>
      <div className="flex flex-wrap gap-4"><Skeleton className="h-80 flex-[3_1_520px] rounded-card" /><Skeleton className="h-80 flex-[2_1_380px] rounded-card" /></div>
    </>
  )
}

// Problems that need someone to act (kept from v1; the design shows a day without any, so it only appears when needed)
function Attention({ items }: { items: DashboardV2['attention'] }) {
  if (items.length === 0) return null
  return (
    <section aria-label="Needs attention" className="rounded-card border border-warning/30 bg-warning-subtle px-5 py-3">
      <h2 className="sr-only">Needs attention</h2>
      <ul className="divide-y divide-warning/15">
        {items.map((a) => (
          <li key={a.text} className="flex items-center gap-3 py-2">
            <Icon name="alert" className="size-4 shrink-0 text-warning" />
            <span className="flex-1 text-sm text-warning-ink">{a.text}</span>
            <Link to={a.sessionId ? (a.kind === 'LEFT_OPEN' ? `/today/${a.sessionId}` : '/today') : `/classes/${a.classId}`} className={link}>
              {a.kind === 'LEFT_OPEN' ? 'Open session' : a.kind === 'NOT_STARTED' ? 'Start' : 'View class'}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

// Today's roster: everyone in a started session, filtered by the chips (or the KPI cards above).
const ROWS = 8
const EMPTY: Partial<Record<Filter, string>> = { ABSENT: 'No absences recorded yet.', NOT_YET: 'Everyone expected has checked in.' }

function RosterCard({ data, filter, setFilter }: { data: DashboardV2; filter: Filter; setFilter: (f: Filter) => void }) {
  const roster = data.roster ?? []
  const shown = roster.filter((p) => filter === 'ALL' || p.status === filter)
  const chips: [Filter, string, number][] = [
    ['ALL', 'All', data.summary.expected],
    ...STATUS_ORDER.filter((k) => k !== 'NOT_YET').map((k): [Filter, string, number] => [k, STATUS_META[k].label, countOf(data, k)]),
  ]
  return (
    <section aria-label="Today's roster" className="flex min-w-0 flex-[2_1_380px] flex-col gap-4 rounded-card border border-line bg-white p-6 shadow-card max-md:p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Today's roster</h2>
        <Link to="/today" className={link}>View all</Link>
      </div>
      <div role="group" aria-label="Status filter" className="flex flex-wrap gap-2">
        {chips.map(([k, label, n]) => <Chip key={k} pressed={filter === k} onClick={() => setFilter(k)}>{label} {n}</Chip>)}
      </div>
      <div className="flex flex-col gap-1">
        {shown.slice(0, ROWS).map((p) => <RosterRow key={p.key} p={p} />)}
        {shown.length === 0 && <p className="my-3 text-sm text-muted">{EMPTY[filter] ?? 'Nobody here yet.'}</p>}
        {shown.length > ROWS && <p className="px-2.5 pt-1 text-xs text-muted">Showing {ROWS} of {shown.length}. Open a session for the full list.</p>}
      </div>
    </section>
  )
}

function RosterRow({ p }: { p: RosterLine }) {
  const meta = p.status === 'LEAVE' ? 'Approved leave'
    : p.status === 'NOT_YET' ? `${p.className} · not checked in`
    : p.status === 'ABSENT' ? `${p.className} · marked absent`
    : `${p.className}${p.checkInAt ? ` · in at ${timeOf(p.checkInAt)}` : ''}`
  return (
    <Link to={`/today/${p.sessionId}`} className="flex items-center gap-3 rounded-panel p-2.5 transition-colors hover:bg-surface-soft">
      <Avatar name={p.student.name} size="base" tone={p.status} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-semibold">{p.student.name}</span>
        <span className="truncate text-xs text-muted">{meta}</span>
      </span>
      <StatusBadge status={p.status} text={p.status === 'LATE' ? `${p.lateByMin ?? 0} min late` : undefined} />
    </Link>
  )
}

function ActiveSessions({ sessions }: { sessions: Session[] }) {
  return (
    <Card title="Active sessions" count={sessions.length} className={third}>
      {sessions.length === 0 ? (
        <div className="flex flex-1 flex-col items-start justify-center gap-3 rounded-panel bg-surface-soft p-4">
          <span className="text-sm text-muted">No class is live right now.</span>
          <Link to="/today" className={buttonClass('secondary')}>Start a session</Link>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {sessions.map((s) => {
            const done = s.counts.present + s.counts.late
            const share = s.counts.expected ? Math.round((done / s.counts.expected) * 100) : 0
            return (
              <li key={s.id}>
                <Link to={`/today/${s.id}`} className="flex flex-col gap-2 rounded-panel bg-surface-soft p-3.5 transition-colors hover:bg-primary-subtle">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm font-semibold">{s.groupName}</span>
                    <span className="shrink-0 text-xs text-muted tabular-nums">{done} of {s.counts.expected} in</span>
                  </span>
                  <span className="text-xs text-muted tabular-nums">{timeOf(s.startsAt)}–{timeOf(s.endsAt)}{s.room ? ` · ${s.room}` : ''}</span>
                  <span className="h-1.5 rounded-full bg-primary-light" role="progressbar" aria-label={`${s.groupName} check-ins`} aria-valuenow={share} aria-valuemin={0} aria-valuemax={100}>
                    <span className="block h-full rounded-full bg-primary" style={{ width: `${share}%` }} />
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

// Leave waiting for a decision: Approve / Decline on the real API, then an Undo bar (POST /leaves/:id/undo, 10 minutes).
function LeaveRequests({ onChange }: { onChange: () => void }) {
  const toast = useToast()
  const { data, error, reload } = useApi(() => api<{ leaves: LeaveItem[] }>('/leaves?status=PENDING').then((r) => r.leaves), [])
  const [busy, setBusy] = useState<number | null>(null)
  const [last, setLast] = useState<{ id: number; text: string } | null>(null)

  const changed = () => { window.dispatchEvent(new Event('leaves-changed')); reload(); onChange() }
  async function decide(l: LeaveItem, action: 'approve' | 'reject') {
    setBusy(l.id)
    try {
      await api(`/leaves/${l.id}/${action}`, 'POST')
      setLast({ id: l.id, text: `${action === 'approve' ? 'Approved' : 'Declined'} ${l.user.name}'s request` })
      changed()
    } catch (e) { toast.error((e as Error).message) } finally { setBusy(null) }
  }
  async function undo() {
    if (!last) return
    setBusy(last.id)
    try { await api(`/leaves/${last.id}/undo`, 'POST'); setLast(null); changed() }
    catch (e) { toast.error((e as Error).message); setLast(null) } finally { setBusy(null) }
  }

  return (
    <Card title="Leave requests" count={data?.length} className={third} action={<Link to="/leave" className={link}>Review all</Link>}>
      {error ? <p className="text-sm text-muted">Couldn't load leave requests. <button type="button" onClick={reload} className="cursor-pointer font-semibold text-primary-dark underline">Try again</button></p>
        : !data ? <Skeleton className="h-24 rounded-panel" />
        : data.length === 0 ? <p className="my-1 text-sm text-muted">No requests waiting for a decision.</p>
        : data.slice(0, 2).map((l) => (
          <div key={l.id} className="flex flex-col gap-2.5 rounded-panel bg-surface-soft p-3.5">
            <div className="flex items-center gap-3">
              <Avatar name={l.user.name} size="base" tone="plain" />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-semibold">{l.user.name}</span>
                <span className="truncate text-xs text-muted">{rangeText(l.fromDate, l.toDate)} · {l.reason || LEAVE_TYPES.find((t) => t.value === l.type)?.label}</span>
              </div>
            </div>
            <div className="flex gap-2">
              <Button className="flex-1" disabled={busy !== null} loading={busy === l.id} onClick={() => decide(l, 'approve')}>Approve</Button>
              <Button className="flex-1" variant="secondary" disabled={busy !== null} onClick={() => decide(l, 'reject')}>Decline</Button>
            </div>
          </div>
        ))}
      {data && data.length > 2 && <p className="text-xs text-muted">{data.length - 2} more waiting.</p>}
      {last && (
        <div role="status" className="flex items-center justify-between gap-3 rounded-panel bg-info-soft px-3.5 py-2.5 text-label">
          <span>{last.text}</span>
          <button type="button" onClick={undo} disabled={busy !== null} className="cursor-pointer text-label font-bold text-primary-dark underline disabled:opacity-50">Undo</button>
        </div>
      )}
    </Card>
  )
}

function Scanners({ devices }: { devices: DashboardV2['devices'] }) {
  return (
    <Card title="Scanners" className={third} action={<Link to="/settings/devices" className={link}>Manage devices</Link>}>
      <div className="flex items-center gap-3.5 rounded-panel bg-surface-soft p-3.5">
        <span className="grid size-11 shrink-0 place-items-center rounded-panel bg-primary-light text-primary-dark"><DsIcon name="today" className="size-[22px]" /></span>
        <div className="flex flex-1 flex-col">
          {devices.total === 0 ? <span className="text-sm font-semibold">No scanners added yet</span>
            : <span className="text-sm font-semibold tabular-nums">{devices.online} of {devices.total} online</span>}
          {devices.offline > 0 && <span className="text-label text-warning">{devices.offline} not seen lately</span>}
        </div>
      </div>
      <a href="/kiosk" target="_blank" rel="noreferrer" className={`${buttonClass('primary', 'lg')} mt-auto w-full`}>Open kiosk</a>
    </Card>
  )
}

// My day (teacher, in place of Scanners): today's classes in time order with Start / Open / Records.
function MyDay({ sessions }: { sessions: Session[] }) {
  const navigate = useNavigate()
  return (
    <Card title="My day" count={sessions.length} className={third}>
      {sessions.length === 0 ? <p className="my-1 text-sm text-muted">No class today.</p> : (
        <ul className="flex flex-col gap-2">
          {sessions.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-3 rounded-panel bg-surface-soft p-3">
              <span className="flex min-w-0 flex-1 basis-32 flex-col">
                <span className="truncate text-sm font-semibold">{s.groupName}</span>
                <span className="text-xs text-muted tabular-nums">{timeOf(s.startsAt)}–{timeOf(s.endsAt)}{s.room ? ` · ${s.room}` : ''}</span>
              </span>
              <StatusBadge status={s.status} />
              {s.status === 'SCHEDULED' && <Button block={false} onClick={() => navigate('/today')}>Start</Button>}
              {s.status === 'LIVE' && <Button block={false} onClick={() => navigate(`/today/${s.id}`)}>Open</Button>}
              {s.status === 'ENDED' && <Button variant="secondary" block={false} onClick={() => navigate(`/attendance/${s.id}`)}>Records</Button>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
