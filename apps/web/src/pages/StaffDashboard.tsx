// Staff dashboard (plan D12). An admin sees the whole organization, a teacher only their classes with a "My day" timeline.
// Order = what a person acts on: 1) today's numbers  2) live sessions  3) what needs attention  4) who is late / absent
// 5) leave waiting for a decision  6) scanner status (admin)  7) quick actions. Leave runs on the real API; the rest on /dashboard/v2.
import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { dashboard } from '../api/endpoints/reports'
import { useAuth } from '../auth/AuthContext'
import { api } from '../lib/api'
import { timeOf } from '../lib/format'
import { useApi } from '../lib/useApi'
import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { DemoDataChip } from '../components/DemoDataChip'
import { Icon } from '../components/Icon'
import { dayCount, daysText, rangeText, TypeChip, type LeaveItem } from '../components/leave/leaveShared'
import { PageHeader } from '../components/PageHeader'
import { ErrorCard, Skeleton } from '../components/States'
import { StatCard, StatGroup } from '../components/StatCard'
import { StatusBadge } from '../components/StatusBadge'
import { useToast } from '../components/Toast'
import type { Session } from '../api/contracts'

const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
const linkBtn = `inline-flex h-10 items-center gap-2 rounded-[10px] px-4 text-sm font-semibold ${focus}`

export default function StaffDashboard() {
  const { user } = useAuth()
  const { data, error, reload } = useApi(dashboard, [])
  if (!user) return null
  const admin = user.role === 'ADMIN'
  const today = new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  const link = `text-sm font-semibold text-primary hover:underline ${focus}`
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Dashboard" subtitle={[today]}
        actions={<><DemoDataChip /><Link to="/today" className={`${linkBtn} bg-primary text-white hover:bg-primary-dark`}>Today's sessions</Link></>} />
      {error ? <ErrorCard title="Couldn't load the dashboard" reason={error.message} onRetry={reload} /> : !data ? (
        <><Skeleton className="h-24 rounded-2xl" /><div className="grid gap-5 lg:grid-cols-2"><Skeleton className="h-64 rounded-2xl" /><Skeleton className="h-64 rounded-2xl" /></div></>
      ) : (
        <>
          {/* Today in one strip: the rate first, then where everyone expected today stands */}
          <StatGroup label="Today">
            <StatCard lead label="Attendance rate" value={data.summary.rate === null ? '—' : `${data.summary.rate}%`}
              hint={data.summary.rate === null ? 'No one marked yet' : data.summary.rate < 75 ? 'Below the 75% target' : 'Target 75%'}
              hintTone={data.summary.rate !== null && data.summary.rate < 75 ? 'bad' : 'muted'} />
            <StatCard tone="success" label="Present" value={data.summary.present} />
            <StatCard tone="warning" label="Late" value={data.summary.late} />
            <StatCard tone="danger" label="Absent" value={data.summary.absent} />
            <StatCard tone="leave" label="On leave" value={data.summary.leave} />
            <StatCard tone="neutral" label="Not yet" value={data.summary.notYet} hint={`of ${data.summary.expected} expected`} />
          </StatGroup>

          {/* Problems first, full width, only when there are any */}
          {data.attention.length > 0 && (
            <section aria-label="Needs attention" className="rounded-2xl border border-warning/30 bg-warning-subtle/60 px-5 py-3">
              <h2 className="sr-only">Needs attention</h2>
              <ul className="divide-y divide-warning/15">
                {data.attention.map((a) => (
                  <li key={a.text} className="flex items-center gap-3 py-2">
                    <Icon name="alert" className="size-4 shrink-0 text-warning" />
                    <span className="flex-1 text-sm">{a.text}</span>
                    <Link to={a.sessionId ? (a.kind === 'LEFT_OPEN' ? `/today/${a.sessionId}` : '/today') : `/classes/${a.classId}`} className={link}>
                      {a.kind === 'LEFT_OPEN' ? 'Open session' : a.kind === 'NOT_STARTED' ? 'Start' : 'View class'}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {!admin && <MyDay sessions={data.timeline} />}

          {/* Two independent columns, so a long list never leaves a hole beside a short one */}
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <div className="flex flex-col gap-5">
              {/* A teacher sees their live class in "My day" already, so this list is for admins only */}
              {admin && (
                <Card title="Active sessions" count={data.activeSessions.length}>
                  {data.activeSessions.length === 0 ? <p className="text-sm text-muted">No class is live right now.</p> : (
                    <ul className="-my-2 divide-y divide-line">{data.activeSessions.map((s) => <LiveRow key={s.id} s={s} />)}</ul>
                  )}
                </Card>
              )}
              <Card title="Late today" count={data.lateToday.length} action={data.lateToday.length > 0 && <Link to="/reports/late" className={link}>View all</Link>}>
                {data.lateToday.length === 0 ? <p className="text-sm text-muted">No late arrivals today.</p> : (
                  <ul className="-my-2 divide-y divide-line">
                    {data.lateToday.slice(0, 5).map((l) => <PersonRow key={l.student.id + l.className} name={l.student.name} sub={`${l.className} · in at ${timeOf(l.checkInAt)}`}
                      right={<span className="text-sm font-semibold text-warning tabular-nums">{l.lateByMin} min late</span>} />)}
                  </ul>
                )}
              </Card>
            </div>
            <div className="flex flex-col gap-5">
              <PendingLeave />
              <Card title="Absent today" count={data.absentToday.length} action={data.absentToday.length > 0 && <Link to="/reports/absent" className={link}>View all</Link>}>
                {data.absentToday.length === 0 ? <p className="text-sm text-muted">No absences recorded yet.</p> : (
                  <ul className="-my-2 divide-y divide-line">
                    {data.absentToday.slice(0, 5).map((l) => <PersonRow key={l.student.id + l.className} name={l.student.name} sub={l.className} />)}
                  </ul>
                )}
              </Card>
              {admin && (
                <Card title="Scanners" action={<Link to="/settings/devices" className={link}>Manage devices</Link>}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm"><span className="font-semibold tabular-nums">{data.devices.online} of {data.devices.total}</span> online</p>
                      {data.devices.offline > 0 && <p className="mt-0.5 text-[13px] text-warning">{data.devices.offline} not seen lately</p>}
                    </div>
                    <a href="/kiosk" target="_blank" rel="noreferrer" className={`${linkBtn} border border-line bg-white text-ink hover:bg-surface-muted`}>Open kiosk</a>
                  </div>
                </Card>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

function LiveRow({ s }: { s: Session }) {
  const done = s.counts.present + s.counts.late
  const share = s.counts.expected ? Math.round((done / s.counts.expected) * 100) : 0
  return (
    <li className="flex items-center gap-4 py-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <p className="truncate text-sm font-semibold">{s.groupName}</p>
          <p className="shrink-0 text-xs text-muted tabular-nums">{done} of {s.counts.expected} in</p>
        </div>
        <p className="text-xs text-muted tabular-nums">{timeOf(s.startsAt)}–{timeOf(s.endsAt)}{s.room ? ` · ${s.room}` : ''}</p>
        <div className="mt-2 h-1.5 rounded-full bg-surface-muted" role="progressbar" aria-label={`${s.groupName} check-ins`} aria-valuenow={share} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-success" style={{ width: `${share}%` }} />
        </div>
      </div>
      <Link to={`/today/${s.id}`} className={`text-sm font-semibold text-primary hover:underline ${focus}`}>Open</Link>
    </li>
  )
}

const PersonRow = ({ name, sub, right }: { name: string; sub: string; right?: ReactNode }) => (
  <li className="flex items-center gap-3 py-2.5"><Avatar name={name} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{name}</p><p className="truncate text-xs text-muted">{sub}</p></div>{right}</li>
)

// My day (teacher): today's slots as a vertical timeline with Start / Open / See records and the class rate when ended.
function MyDay({ sessions }: { sessions: Session[] }) {
  const navigate = useNavigate()
  return (
    <Card title="My day" count={sessions.length}>
      {sessions.length === 0 ? <p className="text-sm text-muted">No class today.</p> : (
        <ol className="ml-1 flex flex-col border-l border-line">
          {sessions.map((s) => {
            const a = s.counts.present + s.counts.late, d = a + s.counts.absent
            return (
              <li key={s.id} className="relative flex flex-wrap items-center gap-3 py-3 pl-6"><span className={`absolute top-5 -left-[5px] size-2.5 rounded-full ring-2 ring-white ${s.status === 'LIVE' ? 'bg-primary' : s.status === 'ENDED' ? 'bg-success' : 'bg-faint'}`} aria-hidden />
                <time className="w-24 text-sm font-semibold tabular-nums">{timeOf(s.startsAt)}–{timeOf(s.endsAt)}</time>
                <span className="min-w-0 flex-1 basis-40 truncate text-sm">{s.groupName}{s.room ? <span className="text-muted"> · {s.room}</span> : null}</span>
                <StatusBadge status={s.status} />
                {s.status === 'ENDED' && d > 0 && <span className="w-12 text-right text-sm tabular-nums">{Math.round((a / d) * 100)}%</span>}
                {s.status === 'SCHEDULED' && <Button block={false} onClick={() => navigate('/today')}>Start</Button>}
                {s.status === 'LIVE' && <Button block={false} onClick={() => navigate(`/today/${s.id}`)}>Open</Button>}
                {s.status === 'ENDED' && <Button variant="secondary" block={false} onClick={() => navigate(`/attendance/${s.id}`)}>Records</Button>}
              </li>
            )
          })}
        </ol>
      )}
    </Card>
  )
}

// Leave waiting for a decision: the count and the 3 latest, with Approve / Reject (real API, same as the Leave page).
function PendingLeave() {
  const toast = useToast()
  const { data, error, reload } = useApi(() => api<{ leaves: LeaveItem[] }>('/leaves?status=PENDING').then((r) => r.leaves), [])
  const [busy, setBusy] = useState<number | null>(null)
  async function act(l: LeaveItem, action: 'approve' | 'reject') {
    setBusy(l.id)
    try { await api(`/leaves/${l.id}/${action}`, 'POST'); toast.success(`${action === 'approve' ? 'Approved' : 'Rejected'}: ${l.user.name}`); window.dispatchEvent(new Event('leaves-changed')); reload() } catch (e) { toast.error((e as Error).message) } finally { setBusy(null) }
  }
  return (
    <Card title="Leave requests" count={data?.length} action={<Link to="/leave" className={`text-sm font-semibold text-primary hover:underline ${focus}`}>Review all</Link>}>
      {error ? <p className="text-sm text-muted">Couldn't load leave requests.</p> : !data ? <Skeleton className="h-20" /> : data.length === 0 ? <p className="text-sm text-muted">No requests waiting for a decision.</p> : (
        <ul className="-my-2 divide-y divide-line">
          {data.slice(0, 3).map((l) => (
            <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
              <Avatar name={l.user.name} />
              <div className="min-w-0 flex-1 basis-40">
                <p className="truncate text-sm font-medium">{l.user.name}</p>
                <p className="text-xs text-muted tabular-nums">{rangeText(l.fromDate, l.toDate)} · {daysText(dayCount(l.fromDate, l.toDate))}</p>
              </div>
              <TypeChip type={l.type} />
              <div className="flex gap-2">
                <Button variant="secondary" block={false} disabled={busy !== null} loading={busy === l.id} onClick={() => act(l, 'reject')}>Reject</Button>
                <Button block={false} disabled={busy !== null} loading={busy === l.id} onClick={() => act(l, 'approve')}>Approve</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
