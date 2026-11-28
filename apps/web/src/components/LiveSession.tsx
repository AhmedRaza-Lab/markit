// One session's panel (spec S6, ADR-011). Live: tabs "QR code" and "Roster". Ended (Past sessions): Roster only.
// The list stays fresh through /sessions/:id/live (Server-Sent Events): every scan appears at once.
// Roster changes are a draft until "Save attendance" (confirm with counts). Leaving with unsaved changes asks
// Save / Discard / Stay: for Back, End session, sidebar links and closing the browser tab.
// Saving uses POST /sessions/:id/manual once per changed row; one bulk call (API D1) can replace that later.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../auth/AuthContext'
import { roleLabels } from '../lib/labels'
import { Button } from './Button'
import { Modal } from './Modal'
import { PageHeader } from './PageHeader'
import { ErrorCard, Skeleton } from './States'
import { Tabs } from './Tabs'
import { useToast } from './Toast'
import { QrPanel } from './live/QrPanel'
import { Roster, type Draft } from './live/Roster'
import type { Snapshot, Status } from './live/types'

type Pending = { kind: 'back' } | { kind: 'end' } | { kind: 'link'; href: string } | null

export function LiveSession({ id, className, onClose }: { id: number; className: string; onClose: () => void }) {
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const labels = roleLabels(user!.org.type)

  const [snap, setSnap] = useState<Snapshot | null>(null)
  const [lost, setLost] = useState(false) // live connection dropped (the browser reconnects by itself)
  const [mode, setMode] = useState<'QR' | 'ROSTER'>(() => (localStorage.getItem('markit.liveMode') as 'QR' | 'ROSTER') ?? 'QR')
  const [draft, setDraft] = useState<Draft>({})
  const [confirmSave, setConfirmSave] = useState(false)
  const [saving, setSaving] = useState(false)
  const [pending, setPending] = useState<Pending>(null) // what to do after the unsaved-changes dialog
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [ending, setEnding] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  const ended = snap?.session.status === 'ENDED'
  const dirty = Object.keys(draft).length

  // Live list via Server-Sent Events.
  useEffect(() => {
    const source = new EventSource(`/api/sessions/${id}/live`)
    source.onmessage = (e) => { setSnap(JSON.parse(e.data)); setLost(false) }
    source.onerror = () => setLost(true)
    return () => source.close()
  }, [id])

  // "Live for 12:30" timer
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => localStorage.setItem('markit.liveMode', mode), [mode])

  // Unsaved-changes guard: browser tab close / reload ...
  useEffect(() => {
    if (!dirty) return
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', onUnload)
    return () => window.removeEventListener('beforeunload', onUnload)
  }, [dirty])

  // ... and clicks on in-app links (sidebar, tab bar) while there are unsaved changes.
  useEffect(() => {
    if (!dirty) return
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest('a[href]') as HTMLAnchorElement | null
      if (!a || a.target === '_blank' || a.origin !== location.origin) return
      e.preventDefault()
      e.stopPropagation()
      setPending({ kind: 'link', href: a.pathname + a.search })
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [dirty])

  // Counts as they will be after saving (saved status, overridden by the draft).
  const rows = snap?.rows ?? []
  const effective = rows.map((r) => draft[r.userId] ?? r.status)
  const count = (s: Status) => effective.filter((x) => x === s).length

  async function save(): Promise<boolean> {
    setSaving(true)
    const entries = Object.entries(draft)
    let failed = 0
    const left: Draft = {}
    for (const [userId, status] of entries) {
      try {
        await api(`/sessions/${id}/manual`, 'POST', { userId: Number(userId), status })
      } catch {
        failed++
        left[Number(userId)] = status
      }
    }
    setSaving(false)
    setConfirmSave(false)
    setDraft(left) // keep only what failed, so nothing is lost
    if (failed) {
      toast.error(`Couldn't save ${failed} of ${entries.length} changes. They are still here.`)
      return false
    }
    toast.success('Attendance saved')
    return true
  }

  function runPending(p: Pending) {
    setPending(null)
    if (!p) return
    if (p.kind === 'back') onClose()
    if (p.kind === 'end') setConfirmEnd(true)
    if (p.kind === 'link') navigate(p.href)
  }

  async function end() {
    setEnding(true)
    try {
      await api(`/sessions/${id}/end`, 'POST')
      setConfirmEnd(false)
      toast.success(`${className} ended`)
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setEnding(false)
    }
  }

  const header = (
    <PageHeader
      title={ended ? className : 'Live session'}
      subtitle={snap ? [
        ended ? `Ended ${new Date(snap.session.endsAt ?? snap.session.startsAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}` : className,
        `Started ${new Date(snap.session.startsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}${snap.session.isGate ? ' · Kiosk gate session' : ''}`,
      ] : [className]}
      actions={<>
        {snap && !ended && <LiveFor since={snap.session.startsAt} now={now} />}
        <Button block={false} variant="secondary" onClick={() => (dirty ? setPending({ kind: 'back' }) : onClose())}>Back</Button>
        {snap && !ended && (
          <Button block={false} variant="danger" onClick={() => (dirty ? setPending({ kind: 'end' }) : setConfirmEnd(true))}>End session</Button>
        )}
      </>}
    />
  )

  if (!snap) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        {lost ? <ErrorCard title="Couldn't open this session" reason="The live connection failed. It retries by itself." />
          : <Skeleton className="h-[480px] rounded-2xl" />}
      </div>
    )
  }

  return (
    <div className={`flex flex-col gap-6 ${dirty ? 'pb-24' : ''}`}>
      {header}

      {lost && <p role="status" className="self-start rounded-md bg-surface-muted px-2.5 py-1 text-xs font-medium text-muted">Reconnecting…</p>}

      {!ended && (
        <Tabs label="Marking mode" value={mode} onChange={setMode}
          items={[{ value: 'QR', label: 'QR code' }, { value: 'ROSTER', label: 'Roster' }]} />
      )}

      {!ended && mode === 'QR' ? (
        <QrPanel snap={snap} onManual={() => setMode('ROSTER')} />
      ) : (
        <Roster rows={rows} draft={draft} onChange={setDraft} memberLabel={labels.MEMBER.one} />
      )}

      {/* Sticky save bar: counts after saving + unsaved count + Discard / Save */}
      {dirty > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 backdrop-blur md:left-[248px]">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-8 py-3 max-md:px-4">
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums">
              <span><b className="text-success">{count('PRESENT')}</b> Present</span>
              <span><b className="text-warning">{count('LATE')}</b> Late</span>
              <span><b className="text-danger">{count('ABSENT')}</b> Absent</span>
              <span><b className="text-leave">{count('LEAVE')}</b> Leave</span>
            </div>
            <span className="text-sm font-semibold text-primary tabular-nums">
              {dirty} unsaved {dirty === 1 ? 'change' : 'changes'}
            </span>
            <div className="ml-auto flex gap-3">
              <Button block={false} variant="secondary" onClick={() => setDraft({})}>Discard</Button>
              <Button block={false} onClick={() => setConfirmSave(true)}>Save attendance</Button>
            </div>
          </div>
        </div>
      )}

      <Modal open={confirmSave} title={`Save attendance for ${className}?`} confirmLabel="Save" loading={saving}
        onClose={() => setConfirmSave(false)} onConfirm={save}>
        <span className="tabular-nums">
          {count('PRESENT')} Present, {count('LATE')} Late, {count('ABSENT')} Absent{count('LEAVE') ? `, ${count('LEAVE')} Leave` : ''}.
        </span>{' '}
        {dirty} {dirty === 1 ? 'change' : 'changes'} will be saved.
      </Modal>

      <Modal open={pending !== null} title={`You have ${dirty} unsaved ${dirty === 1 ? 'change' : 'changes'}`} confirmLabel="Save"
        loading={saving} onClose={() => setPending(null)}
        onConfirm={async () => { const p = pending; if (await save()) runPending(p) }}
        extra={<Button block={false} variant="secondary" onClick={() => { const p = pending; setDraft({}); runPending(p) }}>Discard</Button>}>
        Save them before you go on, or discard them. Cancel keeps you here.
      </Modal>

      <Modal open={confirmEnd} danger title={`End ${className}?`} confirmLabel="End session" loading={ending}
        onClose={() => setConfirmEnd(false)} onConfirm={end}>
        {snap.counts.notYet === 0 ? (
          'Everyone has a status, so no one will be marked Absent. '
        ) : (
          <>
            <span className="tabular-nums">{snap.counts.notYet}</span>{' '}
            {snap.counts.notYet === 1 ? labels.MEMBER.one.toLowerCase() : labels.MEMBER.many.toLowerCase()} without a status will be marked Absent.
            People with approved leave will be marked Leave.{' '}
          </>
        )}
        Check-ins stop when it ends.
      </Modal>
    </div>
  )
}

function LiveFor({ since, now }: { since: string; now: number }) {
  const secs = Math.max(0, Math.floor((now - new Date(since).getTime()) / 1000))
  const h = Math.floor(secs / 3600)
  const m = Math.floor((secs % 3600) / 60)
  const s = secs % 60
  const text = `${h ? `${h}:` : ''}${String(m).padStart(h ? 2 : 1, '0')}:${String(s).padStart(2, '0')}`
  return (
    <span className="inline-flex h-10 items-center rounded-[10px] bg-warning-subtle px-3 text-sm font-semibold text-warning tabular-nums">
      Live for {text}
    </span>
  )
}
