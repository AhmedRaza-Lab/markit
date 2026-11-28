// Live session page for teachers and admins (spec S6, step 0): the classes I may start, with Start,
// or Open + a LIVE chip when that class is already live. Opening one shows the live panel (LiveSession).
import { useCallback, useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../auth/AuthContext'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { LiveSession } from '../components/LiveSession'
import { LiveChip } from '../components/live/QrPanel'
import { PageHeader } from '../components/PageHeader'
import { EmptyState, ErrorCard, TableSkeleton } from '../components/States'
import { useToast } from '../components/Toast'

type Group = { id: number; name: string }
type Session = { id: number; groupId: number; classCode: string; isGate: boolean; startsAt: string; group: { name: string } }

export default function TeacherCheckIn() {
  const { user } = useAuth()
  const toast = useToast()
  const [groups, setGroups] = useState<Group[] | null>(null)
  const [live, setLive] = useState<Session[]>([])
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState<Session | null>(null) // the session shown in the live panel
  const [starting, setStarting] = useState<number | null>(null) // group id being started

  const load = useCallback(() => {
    setFailed(false)
    Promise.all([api<{ groups: Group[] }>('/sessions/groups'), api<{ sessions: Session[] }>('/sessions?status=LIVE')])
      .then(([g, s]) => {
        setGroups(g.groups)
        setLive(s.sessions)
      })
      .catch(() => setFailed(true))
  }, [])
  useEffect(load, [load])

  async function start(group: Group) {
    setStarting(group.id)
    try {
      const r = await api<{ session: Session }>('/sessions', 'POST', { groupId: group.id })
      setOpen(r.session)
    } catch (e) {
      toast.error((e as Error).message) // e.g. 409 "already has a live session"
      load()
    } finally {
      setStarting(null)
    }
  }

  if (open) {
    return <LiveSession id={open.id} className={open.group.name} onClose={() => { setOpen(null); load() }} />
  }

  const liveFor = (groupId: number) => live.find((s) => s.groupId === groupId && !s.isGate)
  const gates = live.filter((s) => s.isGate)

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader title="Live session" subtitle={['Pick a class to start taking attendance.']}
        actions={user?.role === 'ADMIN' && (
          <a href="/kiosk" target="_blank" rel="noreferrer"
            className="inline-flex h-10 items-center rounded-[10px] border border-line bg-white px-4 text-sm font-semibold hover:bg-surface-muted">
            Open check-in kiosk
          </a>
        )} />

      {failed && <ErrorCard title="Couldn't load your classes" reason="The server didn't answer." onRetry={load} />}
      {!failed && !groups && <Card><TableSkeleton rows={3} /></Card>}

      {groups && groups.length === 0 && (
        <Card>
          <EmptyState icon="users" title="You don't teach any class yet" help="Ask your admin to add you as a teacher of a class." />
        </Card>
      )}

      {groups && groups.length > 0 && (
        <Card title="Your classes">
          <ul className="divide-y divide-line border-t border-line">
            {groups.map((g) => {
              const s = liveFor(g.id)
              return (
                <li key={g.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="truncate text-sm font-semibold">{g.name}</span>
                    {s && <LiveChip />}
                  </div>
                  {s ? (
                    <Button block={false} variant="secondary" onClick={() => setOpen(s)}>Open</Button>
                  ) : (
                    <Button block={false} loading={starting === g.id} disabled={starting !== null} onClick={() => start(g)}>
                      Start
                    </Button>
                  )}
                </li>
              )
            })}
          </ul>
        </Card>
      )}

      {gates.length > 0 && (
        <Card title="Kiosk gate sessions today" subtitle="Made by the kiosk when no class was live">
          <ul className="divide-y divide-line border-t border-line">
            {gates.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-4 py-3">
                <span className="text-sm font-semibold">{s.group.name}</span>
                <Button block={false} variant="secondary" onClick={() => setOpen(s)}>Open</Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
