// Past (ended) sessions for teachers/admins. Click one to see every person's result and fix a status.
// The detail view is the same panel as the live page (LiveSession); for an ended session it hides the QR.
import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { LiveSession } from '../components/LiveSession'

type Group = { id: number; name: string }
type Session = {
  id: number
  startsAt: string
  group: { name: string }
  isGate: boolean
  counts: { present: number; late: number; absent: number; leave: number }
}

export default function PastSessions() {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const [groupId, setGroupId] = useState('')
  const [groups, setGroups] = useState<Group[]>([])
  const [sessions, setSessions] = useState<Session[] | null>(null)
  const [open, setOpen] = useState<Session | null>(null)

  useEffect(() => {
    api<{ groups: Group[] }>('/sessions/groups').then((r) => setGroups(r.groups))
  }, [])

  useEffect(() => {
    if (open) return // reload the list when we come back from the detail view
    const params = new URLSearchParams({ status: 'ENDED', month })
    if (groupId) params.set('groupId', groupId)
    api<{ sessions: Session[] }>(`/sessions?${params}`).then((r) => setSessions(r.sessions))
  }, [month, groupId, open])

  if (open) return <LiveSession id={open.id} className={open.group.name} onClose={() => setOpen(null)} />

  const field = 'rounded-lg border border-line bg-white px-3 py-2 text-sm'
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] font-bold">Attendance</h1>
        <div className="flex gap-3">
          <select value={groupId} onChange={(e) => setGroupId(e.target.value)} className={field} aria-label="Class">
            <option value="">All classes</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className={field} aria-label="Month" />
        </div>
      </div>

      <div className="rounded-xl border border-line bg-white p-6">
        {sessions?.length === 0 && <p className="text-sm text-muted">No finished sessions in this month.</p>}
        {sessions?.map((s) => (
          <button
            key={s.id}
            onClick={() => setOpen(s)}
            className="flex w-full cursor-pointer items-center justify-between gap-3 border-t border-line py-3 text-left first:border-0 first:pt-0"
          >
            <span>
              <span className="block text-sm font-medium">
                {s.group.name}
                {s.isGate && <span className="ml-2 rounded bg-canvas px-1.5 py-0.5 text-xs text-muted">Gate</span>}
              </span>
              <span className="text-xs text-muted">
                {new Date(s.startsAt).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </span>
            </span>
            <span className="flex gap-2 text-xs font-semibold">
              <span className="rounded-full bg-green-100 px-2 py-0.5 text-green-700">{s.counts.present} P</span>
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-700">{s.counts.late} L</span>
              <span className="rounded-full bg-red-100 px-2 py-0.5 text-danger">{s.counts.absent} A</span>
              {s.counts.leave > 0 && <span className="rounded-full bg-primary-light px-2 py-0.5 text-primary">{s.counts.leave} LV</span>}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
