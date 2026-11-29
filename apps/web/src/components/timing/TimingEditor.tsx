// Edits the timing rules saved at ONE level (organization, department, class, session or one person).
// Every field is either "Inherit" (shows the value from the level above and where it comes from) or "Override" (your own value).
// Saving sends only the overridden fields; an inherited field is sent as "not set" (spec: docs/06 Design/02 Screens.md S19, S22).
import { useMemo, useState } from 'react'
import type { EffectiveTiming, Source, TimingFields, TimingKey } from '../../api/contracts'
import { validateTiming } from '../../lib/validate'
import { Button } from '../Button'
import { NumberField, SelectField, TimeField } from '../form'
import { WorkingDays } from '../WorkingDays'
import { SourceChip } from './EffectiveTimingSummary'
import { TimingTimeline } from './TimingTimeline'

type Props = {
  scope: Source
  title?: string
  own: TimingFields // what is saved at this level now
  inherited: EffectiveTiming | null // what applies from the levels above (null while loading)
  keys?: TimingKey[] // which fields to show (people only get a few, ADR-006)
  readOnly?: boolean
  saveLabel?: string
  onSave: (fields: TimingFields) => Promise<void>
  serverErrors?: Partial<Record<TimingKey, string>>
}

const ALL: TimingKey[] = ['startTime', 'endTime', 'opensBeforeMin', 'graceMin', 'lateCutoffMin', 'afterCutoff', 'closesAfterEndMin', 'workingDays']
const LABEL: Record<TimingKey, string> = {
  startTime: 'Starts at', endTime: 'Ends at', opensBeforeMin: 'Scans open before start', graceMin: 'Grace (counts as Present)',
  lateCutoffMin: 'Late cutoff', afterCutoff: 'After the cutoff, a scan counts as', closesAfterEndMin: 'Scans close after the end', workingDays: 'Working days',
}
const HINT: Partial<Record<TimingKey, string>> = {
  graceMin: 'Minutes after the start that still count as Present.', lateCutoffMin: 'Minutes after the start that count as Late.',
  opensBeforeMin: 'How early a scan is accepted.', closesAfterEndMin: 'Scans stop this long after the end.',
}

export function TimingEditor({ scope, title, own, inherited, keys = ALL, readOnly, saveLabel = 'Save timing', onSave, serverErrors }: Props) {
  const [draft, setDraft] = useState<TimingFields>(own)
  const [saving, setSaving] = useState(false)
  const errors = useMemo(() => ({ ...validateTiming(draft), ...serverErrors }), [draft, serverErrors])
  const dirty = JSON.stringify(clean(draft)) !== JSON.stringify(clean(own))
  const hasErrors = Object.keys(validateTiming(draft)).length > 0

  const valueOf = (k: TimingKey) => (draft[k] !== undefined ? draft[k] : inherited?.[k].value)
  const set = <K extends TimingKey>(k: K, v: TimingFields[K] | undefined) => setDraft((d) => { const n = { ...d }; if (v === undefined) delete n[k]; else n[k] = v; return n })
  const toggle = (k: TimingKey, on: boolean) => (on ? set(k, inherited?.[k].value as never) : set(k, undefined))

  async function save() {
    setSaving(true)
    try { await onSave(clean(draft)) } finally { setSaving(false) }
  }

  // The timeline previews the values that would apply (own ones over inherited ones).
  const preview = inherited ? {
    start: String(valueOf('startTime')), end: String(valueOf('endTime')), opens: Number(valueOf('opensBeforeMin')), grace: Number(valueOf('graceMin')),
    cutoff: Number(valueOf('lateCutoffMin')), closes: Number(valueOf('closesAfterEndMin')), after: valueOf('afterCutoff') as 'LATE' | 'ABSENT',
  } : null

  return (
    <div className="flex flex-col gap-5">
      {title && <h3 className="text-base font-semibold">{title}</h3>}
      {preview && <TimingTimeline {...preview} />}
      <div className="grid gap-x-6 gap-y-5 md:grid-cols-2">
        {keys.map((k) => {
          // The organization default is the top level: nothing to inherit, so every field is simply editable
          const top = scope === 'ORG'
          const overridden = top || draft[k] !== undefined
          const src = inherited?.[k]
          return (
            <div key={k} className={`flex flex-col gap-2 ${k === 'workingDays' ? 'md:col-span-2' : ''}`}>
              {k === 'workingDays' ? (
                <WorkingDays label={LABEL[k]} value={(valueOf(k) as string[]) ?? []} onChange={(v) => set(k, v as never)} error={errors[k]} />
              ) : k === 'startTime' || k === 'endTime' ? (
                <TimeField label={LABEL[k]} value={valueOf(k) as string | undefined} onChange={(v) => set(k, v)} error={errors[k]} disabled={!overridden || readOnly} />
              ) : k === 'afterCutoff' ? (
                <SelectField label={LABEL[k]} value={String(valueOf(k) ?? 'LATE')} onChange={(v) => set(k, v as 'LATE' | 'ABSENT')} disabled={!overridden || readOnly}
                  options={[{ value: 'LATE', label: 'Late' }, { value: 'ABSENT', label: 'Absent' }]} error={errors[k]} />
              ) : (
                <NumberField label={LABEL[k]} value={valueOf(k) as number | undefined} onChange={(v) => set(k, v as never)} error={errors[k]} hint={HINT[k]} disabled={!overridden || readOnly} />
              )}
              {/* Lower levels: say where the value comes from, and name the action ("Change here" / "Use inherited") */}
              {!readOnly && !top && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {src && (overridden
                    ? <span className="text-muted">Set here. Inherited value: {fmt(src.value)} from {src.sourceName}</span>
                    : <span className="flex items-center gap-1.5 text-muted">From <SourceChip source={src.source} name={src.sourceName} /></span>)}
                  <button type="button" aria-pressed={overridden} onClick={() => toggle(k, !overridden)}
                    className="rounded-md px-2 py-1 font-semibold text-primary hover:bg-primary-subtle focus-visible:outline-2 focus-visible:outline-primary">
                    {overridden ? 'Use inherited' : 'Change here'}
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-3">
          <Button block={false} onClick={save} loading={saving} disabled={!dirty || hasErrors}>{saveLabel}</Button>
          {dirty && <Button block={false} variant="secondary" onClick={() => setDraft(own)}>Discard</Button>}
          {scope === 'ORG' && <p className="text-xs text-muted">These are the defaults for everyone who has no other setting.</p>}
        </div>
      )}
    </div>
  )
}

const fmt = (v: unknown) => (Array.isArray(v) ? v.join(', ') : String(v))
const clean = (f: TimingFields): TimingFields => Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined).sort(([a], [b]) => a.localeCompare(b))) as TimingFields
