// Today (plan D4): the classes that meet today, from the schedule, as a time-ordered list. Start → the scanner opens.
// Admins can cancel a session (with a reason). "Start an extra session" is for a class that is not on the schedule.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Session } from '../api/contracts'
import { listClasses } from '../api/endpoints/classes'
import { cancelSession, todaySessions } from '../api/endpoints/sessions'
import { useAuth } from '../auth/AuthContext'
import { timeOf } from '../lib/format'
import { useApi } from '../lib/useApi'
import { Button } from '../components/Button'
import { DemoDataChip } from '../components/DemoDataChip'
import { SelectField } from '../components/form'
import { Modal } from '../components/Modal'
import { TextField } from '../components/form'
import { PageHeader } from '../components/PageHeader'
import { StartSessionDialog } from '../components/scanner/StartSessionDialog'
import { EmptyState, ErrorCard, Skeleton } from '../components/States'
import { StatusBadge } from '../components/StatusBadge'
import { useToast } from '../components/Toast'

export default function Today() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const admin = user?.role === 'ADMIN'
  const { data, error, reload } = useApi(todaySessions, [])
  const [starting, setStarting] = useState<{ groupId: number; groupName: string; session?: Session } | null>(null)
  const [cancel, setCancel] = useState<Session | null>(null)
  const [reason, setReason] = useState('')
  const [extra, setExtra] = useState(false)
  const date = new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  async function doCancel() {
    if (!cancel) return
    if (reason.trim().length < 3) return toast.error('Write a reason (3+ characters).')
    try { await cancelSession(cancel.id, reason.trim()); toast.success('Session cancelled'); setCancel(null); setReason(''); reload() } catch (e) { toast.error((e as Error).message) }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Today" subtitle={[date]} actions={<><DemoDataChip /><Button variant="secondary" block={false} onClick={() => setExtra(true)}>Start an extra session</Button></>} />
      {error ? <ErrorCard title="Couldn't load today's sessions" reason={error.message} onRetry={reload} /> : !data ? (
        <div className="flex flex-col gap-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 rounded-card" />)}</div>
      ) : data.length === 0 ? (
        <section className="rounded-card border border-line bg-white shadow-card"><EmptyState icon="calendar" title="No class today" help="Classes appear here from their weekly schedule. For a class that is not scheduled, start an extra session." action={<Button block={false} onClick={() => setExtra(true)}>Start an extra session</Button>} /></section>
      ) : (
        <ol className="flex flex-col gap-3" aria-label="Today's sessions">
          {data.map((s) => {
            const done = s.counts.present + s.counts.late
            return (
              <li key={s.id} className={`flex flex-wrap items-center gap-x-6 gap-y-3 rounded-card border-2 p-5 shadow-card max-md:p-4 ${s.status === 'LIVE' ? 'border-primary bg-primary-subtle' : 'border-line bg-white'} ${s.status === 'CANCELLED' ? 'opacity-70' : ''}`}>
                <div className="w-24 shrink-0"><p className="text-2xl font-display font-semibold tracking-[-0.02em] tabular-nums">{timeOf(s.startsAt)}</p><p className="text-xs text-muted tabular-nums">to {timeOf(s.endsAt)}</p></div>
                <div className="min-w-0 flex-1 basis-56">
                  <div className="flex flex-wrap items-center gap-2"><h2 className="truncate text-lg font-bold">{s.groupName}</h2><StatusBadge status={s.status} /></div>
                  <p className="mt-0.5 text-label text-muted">{[s.room, s.teachers.map((t) => t.name).join(', '), `${s.counts.expected} enrolled`].filter(Boolean).join(' · ')}</p>
                  {/* Only what decides Present / Late; where each rule comes from is on the class Timing tab */}
                  <p className="mt-1 text-label tabular-nums text-muted">Grace {s.timing.graceMin.value} min · late until {s.timing.lateCutoffMin.value} min</p>
                  {s.status === 'CANCELLED' && s.cancelReason && <p className="mt-1 text-label text-muted">Cancelled: {s.cancelReason}</p>}
                </div>
                {(s.status === 'LIVE' || s.status === 'ENDED') && (
                  <div className="w-28 text-sm tabular-nums"><span className="text-2xl font-display font-semibold">{done}</span><span className="text-muted"> / {s.counts.expected}</span>
                    <div role="progressbar" aria-label={`${s.groupName}: checked in`} aria-valuemin={0} aria-valuemax={s.counts.expected} aria-valuenow={done} className="mt-1 h-1.5 overflow-hidden rounded-full bg-present-subtle"><div className="h-full rounded-full bg-present" style={{ width: `${s.counts.expected ? (done / s.counts.expected) * 100 : 0}%` }} /></div></div>
                )}
                <div className="flex gap-2">
                  {s.status === 'SCHEDULED' && <Button block={false} onClick={() => setStarting({ groupId: s.groupId, groupName: s.groupName, session: s })}>Start</Button>}
                  {s.status === 'LIVE' && <Button block={false} onClick={() => navigate(`/today/${s.id}`)}>Open</Button>}
                  {s.status === 'ENDED' && <Button variant="secondary" block={false} onClick={() => navigate(`/attendance/${s.id}`)}>See records</Button>}
                  {admin && (s.status === 'SCHEDULED') && <Button variant="ghost" block={false} onClick={() => setCancel(s)}>Cancel</Button>}
                </div>
              </li>
            )
          })}
        </ol>
      )}
      {starting && <StartSessionDialog {...starting} onClose={() => setStarting(null)} onStarted={(s) => navigate(`/today/${s.id}`)} />}
      {extra && <ExtraDialog onClose={() => setExtra(false)} onPick={(c) => { setExtra(false); setStarting(c) }} />}
      <Modal open={!!cancel} danger title={`Cancel ${cancel?.groupName}?`} confirmLabel="Cancel session" onConfirm={doCancel} onClose={() => { setCancel(null); setReason('') }}>
        Nobody is marked Absent and the session is left out of the attendance %.
        <div className="mt-3"><TextField label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Teacher on leave" /></div>
      </Modal>
    </div>
  )
}

function ExtraDialog({ onClose, onPick }: { onClose: () => void; onPick: (c: { groupId: number; groupName: string }) => void }) {
  const classes = useApi(() => listClasses({ pageSize: 100, status: 'ACTIVE' }), [])
  const [id, setId] = useState('')
  const list = classes.data?.items ?? []
  return (
    <Modal open title="Start an extra session" confirmLabel="Continue" onConfirm={() => { const c = list.find((x) => String(x.id) === id); if (c) onPick({ groupId: c.id, groupName: c.name }) }} onClose={onClose}>
      <p className="mb-3">For a class that is not on today's schedule. It uses the class timing from now.</p>
      <SelectField label="Class" value={id} onChange={setId} placeholder="Pick a class" options={list.filter((c) => c.id !== undefined).map((c) => ({ value: String(c.id), label: c.name }))} />
    </Modal>
  )
}
