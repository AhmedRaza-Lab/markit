// Class detail → Overview, Custom timings, Rules and Sessions (plan D7).
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { ClassGroup, Session } from '../../api/contracts'
import { clearCustomTiming, classSessions, getSchedule, listCustomTimings, listEnrollments, saveCustomTiming, updateClass } from '../../api/endpoints/classes'
import { getEffective } from '../../api/endpoints/timing'
import { ApiError } from '../../lib/api'
import { PERSON_KEYS } from '../../mocks/timing'
import { dateLong, pct, timeOf, WEEKDAY_NAME } from '../../lib/format'
import { useApi } from '../../lib/useApi'
import { Avatar } from '../Avatar'
import { Button } from '../Button'
import { Card } from '../Card'
import { DataTable } from '../DataTable'
import { Drawer } from '../Drawer'
import { Icon } from '../Icon'
import { EntityPicker } from '../EntityPicker'
import { NumberField, Toggle } from '../form'
import { Modal } from '../Modal'
import { StartSessionDialog } from '../scanner/StartSessionDialog'
import { EmptyState, ErrorCard, Skeleton } from '../States'
import { StatCard, StatGroup } from '../StatCard'
import { StatusBadge } from '../StatusBadge'
import { EffectiveTimingSummary } from '../timing/EffectiveTimingSummary'
import { TimingEditor } from '../timing/TimingEditor'
import { useToast } from '../Toast'

// ---- Overview: today's session, the month, and the next slots ----------------------------------------
export function OverviewTab({ cls }: { cls: ClassGroup }) {
  const navigate = useNavigate()
  const [starting, setStarting] = useState(false)
  const sessions = useApi(() => classSessions(cls.id), [cls.id])
  const schedule = useApi(() => getSchedule(cls.id), [cls.id])
  const today = (sessions.data ?? []).find((s) => s.id === cls.today?.sessionId)
  const week = (sessions.data ?? []).filter((s) => s.status === 'ENDED' && Date.now() - new Date(s.startsAt).getTime() < 7 * 86400000)
  const sum = (k: 'late' | 'absent') => week.reduce((a, s) => a + s.counts[k], 0)

  // Order: problems, the numbers, then today's session next to the week ahead. Teachers have their own tab.
  return (
    <div className="flex flex-col gap-5">
      {cls.needsAttention && cls.needsAttention.length > 0 && (
        <ul aria-label="Needs attention" className="flex flex-col gap-1 rounded-2xl border border-warning/30 bg-warning-subtle/60 px-5 py-3 text-sm">
          {cls.needsAttention.map((n) => <li key={n} className="flex items-center gap-3"><Icon name="alert" className="size-4 shrink-0 text-warning" />{n}</li>)}
        </ul>
      )}
      <StatGroup label="This class">
        <StatCard lead label="This month" value={pct(cls.monthRate)} hint={cls.monthRate !== null && cls.monthRate < 75 ? 'Below the 75% target' : 'Attendance rate'} hintTone={cls.monthRate !== null && cls.monthRate < 75 ? 'bad' : 'muted'} />
        <StatCard tone="warning" label="Late this week" value={sum('late')} />
        <StatCard tone="danger" label="Absent this week" value={sum('absent')} />
      </StatGroup>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card title="Today" action={today && <StatusBadge status={today.status} />}>
          {!sessions.data ? <Skeleton className="h-24" /> : !today ? <p className="text-sm text-muted">No session today.</p> : (
            <div className="flex flex-col gap-4">
              <p className="text-sm tabular-nums">
                <span className="text-2xl font-bold tracking-[-0.02em]">{today.counts.present + today.counts.late}</span>
                <span className="text-muted"> of {today.counts.expected} in · {today.counts.late} late · {today.counts.notYet} not yet</span>
              </p>
              <EffectiveTimingSummary timing={today.timing} />
              <div className="flex gap-3">
                {today.status === 'SCHEDULED' && <Button block={false} onClick={() => setStarting(true)}>Start session</Button>}
                {today.status === 'LIVE' && <Button block={false} onClick={() => navigate(`/today/${today.id}`)}>Open session</Button>}
                {today.status === 'ENDED' && <Button variant="secondary" block={false} onClick={() => navigate(`/attendance/${today.id}`)}>See records</Button>}
              </div>
            </div>
          )}
        </Card>
        <Card title="Next slots" action={<Link to={`/classes/${cls.id}/schedule`} className="text-sm font-semibold text-primary-dark hover:underline focus-visible:outline-3 focus-visible:outline-focus">Edit schedule</Link>}>
          {!schedule.data ? <Skeleton className="h-24" /> : schedule.data.length === 0 ? <p className="text-sm text-muted">No weekly slots yet.</p> : (
            <ul className="-my-2 divide-y divide-line">
              {[...schedule.data].sort((a, b) => ((a.weekday - new Date().getDay() + 7) % 7) - ((b.weekday - new Date().getDay() + 7) % 7) || a.startTime.localeCompare(b.startTime)).slice(0, 5).map((s) => (
                <li key={s.id} className="flex justify-between gap-3 py-2.5 text-sm"><span>{WEEKDAY_NAME[s.weekday]}</span><span className="tabular-nums text-muted">{s.startTime}–{s.endTime}{s.room ? ` · ${s.room}` : ''}</span></li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      {starting && today && <StartSessionDialog groupId={cls.id} groupName={cls.name} session={today} onClose={() => setStarting(false)} onStarted={(s) => navigate(`/today/${s.id}`)} />}
    </div>
  )
}

// ---- Custom timings: one student's own timing inside this class (ADR-006, moved here from Settings) -----------
export function CustomTimingsTab({ cls, readOnly }: { cls: ClassGroup; readOnly: boolean }) {
  const toast = useToast()
  const list = useApi(() => listCustomTimings(cls.id), [cls.id])
  const roster = useApi(() => listEnrollments(cls.id), [cls.id])
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null)
  const [clear, setClear] = useState<{ id: number; name: string } | null>(null)

  async function doClear() {
    if (!clear) return
    try { await clearCustomTiming(cls.id, clear.id); toast.success(`${clear.name} now follows the class timing`); setClear(null); list.reload() } catch (e) { toast.error((e as Error).message) }
  }
  if (list.error) return <ErrorCard title="Couldn't load custom timings" reason={list.error.message} onRetry={list.reload} />
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <p className="text-sm text-muted">Use this for night shift or part-time people. Everyone else in the class follows the class timing.</p>
      {!readOnly && (
        <div className="max-w-sm">
          <EntityPicker label="Add custom timing for" placeholder="Search a student in this class" exclude={(list.data ?? []).map((c) => c.student.id)}
            search={async (q) => (roster.data ?? []).filter((r) => r.role === 'MEMBER' && (r.user.name + (r.user.code ?? '')).toLowerCase().includes(q.toLowerCase())).map((r) => ({ id: r.user.id, name: r.user.name, sub: r.user.code }))}
            onPick={(e) => setEditing({ id: e.id, name: e.name })} />
        </div>
      )}
      {!list.data ? <Skeleton className="h-32 rounded-2xl" /> : list.data.length === 0 ? <EmptyState icon="clock" title="No custom timings" help="Everyone follows the class timing." /> : (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white shadow-card">
          {list.data.map((c) => (
            <li key={c.student.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <Avatar name={c.student.name} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{c.student.name}</p>
                <p className="text-xs text-muted tabular-nums">{[c.fields.startTime && `starts ${c.fields.startTime}`, c.fields.graceMin !== undefined && `grace ${c.fields.graceMin} min`, c.fields.lateCutoffMin !== undefined && `late ${c.fields.lateCutoffMin} min`, c.fields.workingDays && c.fields.workingDays.join(' ')].filter(Boolean).join(' · ')}</p></div>
              {!readOnly && <><Button variant="secondary" block={false} onClick={() => setEditing({ id: c.student.id, name: c.student.name })}>Edit</Button><button type="button" onClick={() => setClear({ id: c.student.id, name: c.student.name })} className="h-10 rounded-[10px] px-3 text-sm font-semibold text-muted hover:bg-surface-muted hover:text-ink focus-visible:outline-3 focus-visible:outline-focus">Clear</button></>}
            </li>
          ))}
        </ul>
      )}
      {editing && <PersonTimingDrawer cls={cls} person={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); list.reload() }} />}
      <Modal open={!!clear} title={`Clear custom timing for ${clear?.name}?`} confirmLabel="Clear" onConfirm={doClear} onClose={() => setClear(null)}>They will follow the class timing again.</Modal>
    </div>
  )
}

function PersonTimingDrawer({ cls, person, onClose, onSaved }: { cls: ClassGroup; person: { id: number; name: string }; onClose: () => void; onSaved: () => void }) {
  const toast = useToast()
  const own = useApi(() => listCustomTimings(cls.id).then((l) => l.find((c) => c.student.id === person.id)?.fields ?? {}), [person.id])
  const inherited = useApi(() => getEffective({ groupId: cls.id, exclude: 'PERSON' }), [cls.id])
  const effective = useApi(() => getEffective({ groupId: cls.id, userId: person.id }), [person.id])
  const [errs, setErrs] = useState<Record<string, string>>({})
  return (
    <Drawer title={`Custom timing: ${person.name}`} subtitle="Only start time, grace, late cutoff and working days can differ for a person." onClose={onClose}>
      {!own.data ? <Skeleton className="h-64" /> : (
        <TimingEditor scope="PERSON" own={own.data} inherited={inherited.data} keys={PERSON_KEYS} serverErrors={errs} saveLabel="Save custom timing"
          onSave={async (f) => { try { await saveCustomTiming(cls.id, person.id, f); toast.success('Custom timing saved'); onSaved() } catch (e) { if (e instanceof ApiError) { setErrs(e.fields); toast.error(e.message) } } }} />
      )}
      {effective.data && <div className="rounded-xl border border-line p-4"><p className="mb-2 text-[13px] font-semibold">Effective for {person.name} now</p><EffectiveTimingSummary timing={effective.data} /></div>}
    </Drawer>
  )
}

// ---- Rules: class-specific switches -------------------------------------------------------------------
export function RulesTab({ cls, readOnly, onChanged }: { cls: ClassGroup; readOnly: boolean; onChanged: () => void }) {
  const toast = useToast()
  const [r, setR] = useState(cls.rules)
  const [saving, setSaving] = useState(false)
  async function save() {
    setSaving(true)
    try { await updateClass(cls.id, { rules: r }); toast.success('Rules saved'); onChanged() } catch (e) { toast.error((e as Error).message) } finally { setSaving(false) }
  }
  return (
    <div className="flex max-w-xl flex-col gap-5 rounded-2xl border border-line bg-white shadow-card p-6 max-md:p-4">
      <Toggle label="Allow kiosk check-in" hint="Students can be marked at a kiosk or gate scanner." checked={r.kiosk} disabled={readOnly} onChange={(v) => setR({ ...r, kiosk: v })} />
      <Toggle label="Require a reason for corrections" hint="Anyone who changes a record has to write why. It is kept in the history." checked={r.reasonRequired} disabled={readOnly} onChange={(v) => setR({ ...r, reasonRequired: v })} />
      <Toggle label="“Mark all present” is allowed" hint="The roster shortcut for students without a card or phone." checked={r.markAll} disabled={readOnly} onChange={(v) => setR({ ...r, markAll: v })} />
      <div className="max-w-48"><NumberField label="Minimum attendance" suffix="%" min={0} max={100} value={r.minPct} disabled={readOnly} onChange={(v) => setR({ ...r, minPct: v ?? 75 })} hint="Below this a student is Short." /></div>
      {!readOnly && <div><Button block={false} loading={saving} onClick={save}>Save rules</Button></div>}
    </div>
  )
}

// ---- Sessions: past and upcoming ----------------------------------------------------------------------
export function SessionsTab({ cls }: { cls: ClassGroup }) {
  const { data, error, reload } = useApi(() => classSessions(cls.id), [cls.id])
  if (error) return <ErrorCard title="Couldn't load sessions" reason={error.message} onRetry={reload} />
  if (!data) return <Skeleton className="h-48 rounded-2xl" />
  if (data.length === 0) return <EmptyState icon="calendar" title="No sessions yet" help="Sessions appear here once the class has a schedule or a teacher starts one." />
  // A table with named columns instead of "20 P · 4 L · 1 A". The date links to the records (or the live screen).
  const rate = (s: Session) => { const a = s.counts.present + s.counts.late, d = a + s.counts.absent; return d ? `${Math.round((a / d) * 100)}%` : '—' }
  const ended = (s: Session) => s.status === 'ENDED'
  const num = (s: Session, n: number) => (ended(s) ? n : <span className="text-faint">—</span>)
  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
      <DataTable label={`Sessions of ${cls.name}`} rows={data} rowKey={(s) => s.id} columns={[
        { key: 'date', header: 'Date', render: (s: Session) => (
          <Link to={s.status === 'LIVE' ? `/today/${s.id}` : `/attendance/${s.id}`} className="font-medium text-ink hover:text-primary-dark hover:underline focus-visible:outline-3 focus-visible:outline-focus">{dateLong(s.date)}</Link>) },
        { key: 'time', header: 'Time', render: (s: Session) => <span className="text-muted tabular-nums">{timeOf(s.startsAt)}–{timeOf(s.endsAt)}</span> },
        { key: 'status', header: 'Status', render: (s: Session) => <span className="inline-flex items-center gap-2"><StatusBadge status={s.status} />{s.cancelReason && <span className="text-xs text-muted">{s.cancelReason}</span>}</span> },
        { key: 'p', header: 'Present', align: 'right', hideBelow: 'md', render: (s: Session) => num(s, s.counts.present) },
        { key: 'l', header: 'Late', align: 'right', hideBelow: 'md', render: (s: Session) => num(s, s.counts.late) },
        { key: 'a', header: 'Absent', align: 'right', hideBelow: 'md', render: (s: Session) => num(s, s.counts.absent) },
        { key: 'rate', header: 'Rate', align: 'right', render: (s: Session) => (ended(s) ? <span className="font-medium">{rate(s)}</span> : <span className="text-faint">—</span>) },
      ]}
      card={(s) => (
        <Link to={s.status === 'LIVE' ? `/today/${s.id}` : `/attendance/${s.id}`} className="flex items-center justify-between gap-3">
          <div><p className="font-medium">{dateLong(s.date)}</p><p className="text-xs text-muted tabular-nums">{timeOf(s.startsAt)}–{timeOf(s.endsAt)}{ended(s) ? ` · ${s.counts.present} present · ${s.counts.late} late · ${s.counts.absent} absent` : ''}</p></div>
          {ended(s) ? <span className="text-sm font-semibold tabular-nums">{rate(s)}</span> : <StatusBadge status={s.status} />}
        </Link>
      )} />
    </section>
  )
}

