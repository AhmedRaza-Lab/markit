// Past (ended) sessions for teachers and admins (spec S14). Filters: class and month.
// Clicking a session opens the same panel as the live page (LiveSession), where the Roster fixes statuses.
import { useCallback, useEffect, useState } from 'react'
import { api } from '../lib/api'
import { Card } from '../components/Card'
import { Icon } from '../components/Icon'
import { LiveSession } from '../components/LiveSession'
import { PageHeader } from '../components/PageHeader'
import { EmptyState, ErrorCard, TableSkeleton } from '../components/States'

type Group = { id: number; name: string }
type Session = {
  id: number
  startsAt: string
  group: { name: string }
  isGate: boolean
  counts: { present: number; late: number; absent: number; leave: number }
}

const field = 'h-10 rounded-[10px] border border-line-strong bg-white px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20'

export default function PastSessions() {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const [groupId, setGroupId] = useState('')
  const [groups, setGroups] = useState<Group[]>([])
  const [sessions, setSessions] = useState<Session[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState<Session | null>(null)

  useEffect(() => {
    api<{ groups: Group[] }>('/sessions/groups').then((r) => setGroups(r.groups)).catch(() => {})
  }, [])

  const load = useCallback(() => {
    setFailed(false)
    setSessions(null)
    const params = new URLSearchParams({ status: 'ENDED', month })
    if (groupId) params.set('groupId', groupId)
    api<{ sessions: Session[] }>(`/sessions?${params}`).then((r) => setSessions(r.sessions)).catch(() => setFailed(true))
  }, [month, groupId])

  // Reload when a filter changes, and when we come back from the detail view (statuses may have changed).
  useEffect(() => {
    if (!open) load()
  }, [open, load])

  if (open) return <LiveSession id={open.id} className={open.group.name} onClose={() => setOpen(null)} />

  const monthName = new Date(`${month}-01T00:00`).toLocaleDateString([], { month: 'long', year: 'numeric' })

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Attendance" subtitle={['Finished sessions. Open one to see everyone and fix a status.']}
        actions={<>
          <label className="sr-only" htmlFor="ps-class">Class</label>
          <select id="ps-class" value={groupId} onChange={(e) => setGroupId(e.target.value)} className={field}>
            <option value="">All classes</option>
            {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
          <label className="sr-only" htmlFor="ps-month">Month</label>
          <input id="ps-month" type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className={field} />
        </>} />

      {failed && <ErrorCard title="Couldn't load sessions" reason="The server didn't answer." onRetry={load} />}

      {!failed && (
        <Card className="!p-0">
          {!sessions && <TableSkeleton />}
          {sessions?.length === 0 && (
            <div className="p-6">
              <EmptyState icon="calendar" title={`No finished sessions in ${monthName}`}
                help="Sessions appear here after they end." />
            </div>
          )}
          {sessions && sessions.length > 0 && (
            <ul className="divide-y divide-line">
              {sessions.map((s) => {
                const marked = s.counts.present + s.counts.late + s.counts.absent
                const rate = marked ? Math.round(((s.counts.present + s.counts.late) / marked) * 100) : null
                return (
                  <li key={s.id}>
                    <button type="button" onClick={() => setOpen(s)}
                      className="flex w-full cursor-pointer flex-wrap items-center gap-x-6 gap-y-2 px-6 py-4 text-left hover:bg-canvas focus-visible:bg-primary-subtle focus-visible:outline-none max-md:px-4">
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2 text-sm font-semibold">
                          {s.group.name}
                          {s.isGate && <span className="rounded-md bg-surface-muted px-1.5 text-xs font-medium text-muted">Gate</span>}
                        </span>
                        <time dateTime={s.startsAt} className="text-xs text-muted">
                          {new Date(s.startsAt).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                        </time>
                      </span>
                      <span className="flex flex-wrap gap-1.5 text-xs font-semibold tabular-nums">
                        <span className="rounded-md border border-success/40 bg-success-subtle px-2 py-0.5 text-success">{s.counts.present} Present</span>
                        <span className="rounded-md border border-warning/40 bg-warning-subtle px-2 py-0.5 text-warning">{s.counts.late} Late</span>
                        <span className="rounded-md border border-danger/40 bg-danger-subtle px-2 py-0.5 text-danger">{s.counts.absent} Absent</span>
                        {s.counts.leave > 0 && <span className="rounded-md border border-leave/40 bg-leave-subtle px-2 py-0.5 text-leave">{s.counts.leave} Leave</span>}
                      </span>
                      <span className={`w-14 text-right text-lg font-bold tabular-nums ${rate !== null && rate < 75 ? 'text-danger' : ''}`}>
                        {rate === null ? '—' : `${rate}%`}
                      </span>
                      <Icon name="chevronRight" className="size-4 text-faint" />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      )}
    </div>
  )
}
