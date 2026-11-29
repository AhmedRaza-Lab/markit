// A live (or finished) session for one class: tabs Scanner | Roster (plan D4). Scanner = staff scan the student's QR.
// Roster = the fast fallback for students without a card ("Mark all present", then fix the exceptions; ADR-011), kept as a
// draft until "Save attendance". Changing someone who is already marked is a correction and needs a reason (U8).
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { AttendanceRecord, Status } from '../api/contracts'
import { bulkCorrect, endSession, getSession, sessionRecords } from '../api/endpoints/sessions'
import { timeOf } from '../lib/format'
import { useApi } from '../lib/useApi'
import { Button } from '../components/Button'
import { DemoDataChip } from '../components/DemoDataChip'
import { Icon } from '../components/Icon'
import { Roster, type Draft } from '../components/live/Roster'
import type { Row } from '../components/live/types'
import { Modal } from '../components/Modal'
import { PageHeader } from '../components/PageHeader'
import { ScannerPanel } from '../components/scanner/ScannerPanel'
import { ErrorCard, Skeleton } from '../components/States'
import { StatusBadge } from '../components/StatusBadge'
import { Tabs } from '../components/Tabs'
import { StatCard, StatGroup } from '../components/StatCard'
import { useToast } from '../components/Toast'
import { roleLabels } from '../lib/labels'
import { useAuth } from '../auth/AuthContext'

type Tab = 'scanner' | 'roster'
const toRow = (r: AttendanceRecord): Row => ({ userId: r.student.id, name: r.student.name, code: r.student.code ?? null, status: r.status, method: r.method ?? null, checkedInAt: r.checkInAt ?? null, lateByMin: r.lateByMin, locked: r.locked })

export default function SessionLive() {
  const { sessionId } = useParams()
  const id = Number(sessionId)
  const navigate = useNavigate()
  const toast = useToast()
  const { user } = useAuth()
  const [tab, setTab] = useState<Tab>(() => (localStorage.getItem('markit.sessionTab') as Tab) || 'scanner')
  const [draft, setDraft] = useState<Draft>({})
  const [saveOpen, setSaveOpen] = useState(false)
  const [endOpen, setEndOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const sess = useApi(() => getSession(id), [id])
  const recs = useApi(() => sessionRecords(id), [id])
  const live = sess.data?.status === 'LIVE'

  const refreshAll = useCallback(() => { sess.refresh(); recs.refresh() }, [sess, recs])
  // The list refreshes by itself every 5 s while the session is live (the real backend will push with SSE).
  useEffect(() => {
    if (!live) return
    const t = setInterval(refreshAll, 5000)
    return () => clearInterval(t)
  }, [live, refreshAll])
  // Warn before closing the tab with unsaved roster changes
  const dirtyCount = Object.keys(draft).length
  useEffect(() => {
    if (!dirtyCount) return
    const h = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirtyCount])

  const rows = useMemo(() => (recs.data ?? []).map(toRow), [recs.data])
  const byId = useMemo(() => new Map((recs.data ?? []).map((r) => [r.student.id, r])), [recs.data])
  const changes = Object.entries(draft).map(([uid, status]) => ({ userId: Number(uid), status: status as Status }))
  const corrections = changes.filter((c) => byId.get(c.userId)?.status != null)
  const counts = useMemo(() => {
    const n: Record<string, number> = { PRESENT: 0, LATE: 0, ABSENT: 0, LEAVE: 0 }
    for (const c of changes) n[c.status]!++
    return n
  }, [changes])

  function switchTab(t: Tab) { setTab(t); localStorage.setItem('markit.sessionTab', t) }
  async function save() {
    if (corrections.length && reason.trim().length < 3) return toast.error('Write a reason for the corrections (3+ characters).')
    setBusy(true)
    try {
      for (const status of ['PRESENT', 'LATE', 'ABSENT', 'LEAVE'] as Status[]) {
        const items = changes.filter((c) => c.status === status).map((c) => ({ sessionId: id, userId: c.userId }))
        if (items.length) await bulkCorrect(items, status, corrections.length ? reason.trim() : 'Marked from the roster')
      }
      toast.success('Attendance saved'); setDraft({}); setSaveOpen(false); setReason(''); refreshAll()
    } catch (e) { toast.error(`Couldn’t save. Your changes are still here. ${(e as Error).message}`) } finally { setBusy(false) }
  }
  async function end() {
    setBusy(true)
    try { await endSession(id); toast.success('Session ended'); setDraft({}); navigate(`/attendance/${id}`) } catch (e) { toast.error((e as Error).message) } finally { setBusy(false) }
  }

  if (sess.error) return <ErrorCard title="Couldn't open this session" reason={sess.error.message} onRetry={sess.reload} />
  const s = sess.data
  if (!s) return <Skeleton className="h-96 rounded-2xl" />
  const labels = roleLabels(user?.org.type ?? 'COLLEGE')
  const inCount = s.counts.present + s.counts.late
  const unmarked = rows.filter((r) => r.status === null).length

  return (
    <div className="flex flex-col gap-5">
      <div><Link to="/today" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"><Icon name="chevronLeft" className="size-4" /> Today</Link></div>
      {/* The timing rule sits in the subtitle (it decides Present / Late); the full "where it comes from" is on the class Timing tab */}
      <PageHeader title={s.groupName}
        subtitle={[`${timeOf(s.startsAt)}–${timeOf(s.endsAt)}${s.room ? ` · ${s.room}` : ''} · grace ${s.timing.graceMin.value} min · late until ${s.timing.lateCutoffMin.value} min`]}
        actions={<><DemoDataChip /><StatusBadge status={s.status} />{live && <Button variant="danger" block={false} onClick={() => setEndOpen(true)}>End session</Button>}</>} />

      <StatGroup label="Progress">
        <StatCard lead label="Checked in" value={`${inCount} / ${s.counts.expected}`} hint={`${s.counts.expected ? Math.round((inCount / s.counts.expected) * 100) : 0}% of the class`} />
        <StatCard tone="success" label="Present" value={s.counts.present} />
        <StatCard tone="warning" label="Late" value={s.counts.late} />
        <StatCard tone="danger" label="Absent" value={s.counts.absent} />
        <StatCard tone="leave" label="Leave" value={s.counts.leave} />
        <StatCard tone="neutral" label="Not yet" value={s.counts.notYet} />
      </StatGroup>

      {/* Live but past "closes after end": scans are refused, so say so before the teacher tries */}
      {live && Date.now() > new Date(s.endsAt).getTime() + s.timing.closesAfterEndMin.value * 60000 && (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-2xl border border-warning/30 bg-warning-subtle/60 px-5 py-3 text-sm">
          <Icon name="alert" className="size-4 shrink-0 text-warning" />
          <span className="flex-1">Scanning closed at {timeOf(new Date(new Date(s.endsAt).getTime() + s.timing.closesAfterEndMin.value * 60000).toISOString())}. You can still fix the roster, then end the session to mark the rest Absent.</span>
          <Button variant="secondary" block={false} onClick={() => setEndOpen(true)}>End session</Button>
        </div>
      )}

      <Tabs label="Session view" value={tab} onChange={switchTab} items={[{ value: 'scanner', label: 'Scanner' }, { value: 'roster', label: 'Roster', count: rows.length }]} />
      <div role="tabpanel" aria-label={tab}>
        {tab === 'scanner' && <ScannerPanel session={s} onScanned={refreshAll} />}
        {tab === 'roster' && (
          recs.error ? <ErrorCard title="Couldn't load the roster" reason={recs.error.message} onRetry={recs.reload} /> :
          !recs.data ? <Skeleton className="h-64 rounded-2xl" /> :
          <Roster rows={rows} draft={draft} onChange={setDraft} readOnly={!live} memberLabel={labels.MEMBER.one} />
        )}
      </div>

      {dirtyCount > 0 && (
        <div role="region" aria-label="Unsaved changes" className="sticky bottom-4 z-20 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white px-5 py-3 shadow-[var(--shadow-overlay)] max-md:fixed max-md:inset-x-3 max-md:bottom-3">
          <p className="text-sm tabular-nums"><span className="font-semibold">{dirtyCount} unsaved {dirtyCount === 1 ? 'change' : 'changes'}</span> · Present {counts.PRESENT} · Late {counts.LATE} · Absent {counts.ABSENT} · Leave {counts.LEAVE}</p>
          <div className="ml-auto flex gap-2"><Button variant="secondary" block={false} onClick={() => setDraft({})}>Discard</Button><Button block={false} onClick={() => setSaveOpen(true)}>Save attendance</Button></div>
        </div>
      )}

      <Modal open={saveOpen} title={`Save attendance for ${s.groupName}?`} confirmLabel="Save" loading={busy} onConfirm={save} onClose={() => setSaveOpen(false)}>
        {counts.PRESENT} Present, {counts.LATE} Late, {counts.ABSENT} Absent, {counts.LEAVE} Leave.
        {corrections.length > 0 && (
          <label className="mt-3 block text-[13px] font-medium text-ink">{corrections.length} of these change someone who is already marked. Why?
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Scanned the wrong card" className="mt-1.5 h-11 w-full rounded-[10px] border border-line-strong px-3 text-sm font-normal outline-none focus:border-primary" /></label>
        )}
      </Modal>
      <Modal open={endOpen} danger title={`End ${s.groupName}?`} confirmLabel="End session" loading={busy} onConfirm={end} onClose={() => setEndOpen(false)}
        extra={dirtyCount ? <Button variant="secondary" block={false} onClick={() => { setDraft({}); setEndOpen(false) }}>Discard changes</Button> : undefined}>
        {dirtyCount > 0 && <span className="mb-2 block font-semibold text-warning">You have {dirtyCount} unsaved roster {dirtyCount === 1 ? 'change' : 'changes'}. Save them first, or they are lost.</span>}
        {unmarked} {unmarked === 1 ? 'student has' : 'students have'} no status and will be marked Absent. Approved leave stays Leave.
      </Modal>
    </div>
  )
}
