// Check-in page for teachers / managers / admins: pick a class and start a session, or reopen one that is live.
import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { Button } from '../components/Button'
import { Input } from '../components/Input'
import { LiveSession } from '../components/LiveSession'

type Group = { id: number; name: string }
type Session = { id: number; classCode: string; isGate: boolean; group: { name: string } }

export default function TeacherCheckIn() {
  const [groups, setGroups] = useState<Group[]>([])
  const [live, setLive] = useState<Session[]>([])
  const [groupId, setGroupId] = useState('')
  const [open, setOpen] = useState<Session | null>(null) // the session shown in the live panel
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')

  const reload = () => api<{ sessions: Session[] }>('/sessions?status=LIVE').then((r) => setLive(r.sessions))

  useEffect(() => {
    api<{ groups: Group[] }>('/sessions/groups').then((r) => {
      setGroups(r.groups)
      if (r.groups.length === 1) setGroupId(String(r.groups[0].id))
    })
    reload()
  }, [])

  async function start() {
    setError('')
    setStarting(true)
    try {
      const r = await api<{ session: Session }>('/sessions', 'POST', { groupId: Number(groupId) })
      setOpen(r.session)
      reload()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setStarting(false)
    }
  }

  if (open) {
    return (
      <LiveSession
        id={open.id}
        className={open.group.name}
        onClose={() => {
          setOpen(null)
          reload()
        }}
      />
    )
  }

  return (
    <div className="flex max-w-xl flex-col gap-6">
      <h1 className="text-[28px] font-bold">Check-in</h1>

      <div className="flex flex-col gap-4 rounded-xl border border-line bg-white p-6">
        <h2 className="text-base font-semibold">Start a session</h2>
        <Input
          label="Class"
          value={groupId}
          onChange={(e) => setGroupId(e.target.value)}
          options={[{ value: '', label: 'Choose a class' }, ...groups.map((g) => ({ value: String(g.id), label: g.name }))]}
          error={error}
        />
        <Button disabled={!groupId} loading={starting} onClick={start}>
          Start
        </Button>
        {groups.length === 0 && <p className="text-sm text-muted">You are not a manager of any class yet.</p>}
      </div>

      {live.length > 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-line bg-white p-6">
          <h2 className="text-base font-semibold">Live now</h2>
          {live.map((s) => (
            <button
              key={s.id}
              onClick={() => setOpen(s)}
              className="flex cursor-pointer items-center justify-between rounded-lg border border-line px-4 py-3 text-left hover:bg-canvas"
            >
              <span className="text-sm font-medium">
                {s.group.name}
                {s.isGate && <span className="ml-2 rounded bg-canvas px-2 py-0.5 text-xs text-muted">Gate</span>}
              </span>
              <span className="text-sm font-bold tracking-widest text-primary">{s.classCode}</span>
            </button>
          ))}
        </div>
      )}

      <a href="/kiosk" target="_blank" className="text-sm font-medium text-primary">
        Open the gate kiosk page ↗
      </a>
    </div>
  )
}
