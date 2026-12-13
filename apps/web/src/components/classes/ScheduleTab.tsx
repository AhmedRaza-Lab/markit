// Class detail → Schedule (plan D7): one panel, one row per weekday with its slots (start, end, room).
// "Valid from–to" is optional, so it hides behind a "Dates" button unless a slot already has dates.
// Overlapping slots (same class, or the same teacher in another class) show a warning; saving then needs "Save anyway".
import { useEffect, useState } from 'react'
import type { ScheduleSlot } from '../../api/contracts'
import { getSchedule, saveSchedule } from '../../api/endpoints/classes'
import { ApiError } from '../../lib/api'
import { WEEKDAY_NAME } from '../../lib/format'
import { useApi } from '../../lib/useApi'
import { Button } from '../Button'
import { Icon } from '../Icon'
import { ErrorCard, Skeleton } from '../States'
import { useToast } from '../Toast'

type Draft = Omit<ScheduleSlot, 'groupId'> & { key: string }
const DAYS = [1, 2, 3, 4, 5, 6, 7] as const
const field = 'h-10 rounded-control border border-line-strong bg-white px-2 text-sm tabular-nums outline-none focus:border-primary focus:ring-2 focus:ring-focus/50 disabled:bg-surface-muted'
const textBtn = 'inline-flex h-9 items-center gap-1 rounded-lg px-2 text-label font-semibold text-primary-dark hover:bg-primary-subtle focus-visible:outline-3 focus-visible:outline-focus'

export function ScheduleTab({ groupId, readOnly, room }: { groupId: number; readOnly: boolean; room?: string }) {
  const toast = useToast()
  const { data, error, reload } = useApi(() => getSchedule(groupId), [groupId])
  const [slots, setSlots] = useState<Draft[]>([])
  const [conflicts, setConflicts] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [datesOpen, setDatesOpen] = useState<Set<string>>(new Set())
  useEffect(() => { if (data) setSlots(data.map((s) => ({ ...s, key: String(s.id) }))) }, [data])

  // Compare only the fields a person can edit, in a fixed order (the drafts carry extra fields like `key`)
  const norm = (list: Pick<ScheduleSlot, 'id' | 'weekday' | 'startTime' | 'endTime' | 'room' | 'validFrom' | 'validTo'>[]) =>
    JSON.stringify(list.map((s) => [s.id, s.weekday, s.startTime, s.endTime, s.room ?? '', s.validFrom ?? '', s.validTo ?? '']))
  const dirty = data ? norm(slots) !== norm(data) : false
  const bad = (s: Draft) => s.endTime <= s.startTime
  const upd = (key: string, p: Partial<Draft>) => setSlots((all) => all.map((s) => (s.key === key ? { ...s, ...p } : s)))
  const add = (weekday: Draft['weekday']) => setSlots((all) => [...all, { key: `n${Date.now()}${weekday}`, id: 0, weekday, startTime: '09:00', endTime: '10:00', room }])
  const showDates = (s: Draft) => !!(s.validFrom || s.validTo) || datesOpen.has(s.key)

  async function save(force = false) {
    setSaving(true); setConflicts([])
    try {
      const out = await saveSchedule(groupId, slots.map(({ key: _k, ...s }) => ({ ...s, groupId })), force)
      setSlots(out.map((s) => ({ ...s, key: String(s.id) })))
      toast.success('Schedule saved'); reload()
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setConflicts((e as ApiError & { conflicts?: string[] }).conflicts ?? [e.message])
      else toast.error((e as Error).message)
    } finally { setSaving(false) }
  }

  if (error) return <ErrorCard title="Couldn't load the schedule" reason={error.message} onRetry={reload} />
  if (!data) return <Skeleton className="h-64 rounded-card" />
  return (
    <div className="flex max-w-4xl flex-col gap-4">
      <section aria-label="Weekly schedule" className="overflow-hidden rounded-card border border-line bg-white shadow-card">
        <p className="border-b border-line px-5 py-3 text-label text-muted">
          {slots.length === 0 ? 'No weekly slots yet. Teachers can still start extra sessions from Today.' : 'Sessions are created from these slots. Times use the class timing for grace and late.'}
        </p>
        <ul className="divide-y divide-line">
          {DAYS.map((d) => {
            const mine = slots.filter((s) => s.weekday === d).sort((a, b) => a.startTime.localeCompare(b.startTime))
            return (
              <li key={d} className="flex gap-4 px-5 py-3 max-sm:flex-col max-sm:gap-2">
                <h3 className={`w-28 shrink-0 pt-2.5 text-sm font-semibold ${mine.length ? '' : 'text-muted'}`}>{WEEKDAY_NAME[d]}</h3>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  {mine.length === 0 && <p className="pt-2.5 text-sm text-faint">No class</p>}
                  {mine.map((s) => (
                    <div key={s.key} className="flex flex-col gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <input aria-label={`${WEEKDAY_NAME[d]} start`} type="time" disabled={readOnly} value={s.startTime} onChange={(e) => upd(s.key, { startTime: e.target.value })} className={field} />
                        <span aria-hidden className="text-muted">–</span>
                        <input aria-label={`${WEEKDAY_NAME[d]} end`} type="time" disabled={readOnly} value={s.endTime} onChange={(e) => upd(s.key, { endTime: e.target.value })} className={`${field} ${bad(s) ? 'border-danger' : ''}`} aria-invalid={bad(s)} />
                        <input aria-label={`${WEEKDAY_NAME[d]} room`} placeholder="Room" disabled={readOnly} value={s.room ?? ''} onChange={(e) => upd(s.key, { room: e.target.value || undefined })} className={`${field} w-28 px-3`} />
                        {!readOnly && !showDates(s) && (
                          <button type="button" onClick={() => setDatesOpen((x) => new Set(x).add(s.key))} className={`${textBtn} text-muted hover:text-primary-dark`}>Dates</button>
                        )}
                        {!readOnly && (
                          <button type="button" aria-label={`Remove ${WEEKDAY_NAME[d]} ${s.startTime} slot`} onClick={() => setSlots((all) => all.filter((x) => x.key !== s.key))}
                            className="ml-auto grid size-9 place-items-center rounded-lg text-muted hover:bg-danger-subtle hover:text-danger focus-visible:outline-3 focus-visible:outline-focus"><Icon name="x" className="size-4" /></button>
                        )}
                      </div>
                      {bad(s) && <p className="text-xs text-danger">End time must be after the start time.</p>}
                      {showDates(s) && (
                        <div className="flex flex-wrap items-center gap-2 text-label text-muted">
                          Only from
                          <input aria-label="Valid from" type="date" disabled={readOnly} value={s.validFrom ?? ''} onChange={(e) => upd(s.key, { validFrom: e.target.value || undefined })} className={`${field} h-9 text-label`} />
                          to
                          <input aria-label="Valid to" type="date" disabled={readOnly} value={s.validTo ?? ''} onChange={(e) => upd(s.key, { validTo: e.target.value || undefined })} className={`${field} h-9 text-label`} />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                {!readOnly && <button type="button" onClick={() => add(d)} className={`${textBtn} shrink-0 self-start max-sm:self-auto`}><Icon name="plus" className="size-3.5" /> Add slot</button>}
              </li>
            )
          })}
        </ul>
      </section>
      {conflicts.length > 0 && (
        <div role="alert" className="rounded-panel border border-warning/40 bg-warning-subtle p-4 text-sm">
          <p className="font-semibold text-warning">Some slots overlap</p>
          <ul className="mt-1 list-disc pl-5 text-ink">{conflicts.map((c) => <li key={c}>{c}</li>)}</ul>
          <Button variant="secondary" block={false} className="mt-3" loading={saving} onClick={() => save(true)}>Save anyway</Button>
        </div>
      )}
      {!readOnly && (
        <div className="flex items-center gap-3">
          <Button block={false} loading={saving} disabled={!dirty || slots.some(bad)} onClick={() => save()}>Save schedule</Button>
          {dirty && <Button variant="secondary" block={false} onClick={() => setSlots(data.map((s) => ({ ...s, key: String(s.id) })))}>Discard changes</Button>}
          {dirty && <span className="text-label text-muted">Unsaved changes</span>}
        </div>
      )}
    </div>
  )
}
