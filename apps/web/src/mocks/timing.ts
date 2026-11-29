// The timing rules of the new flow (docs/03 Plan/Revised Flow Plan.md §4), written once, in plain functions.
// The mock server uses them now; the real backend will mirror them in apps/api/src/lib/timing.ts.
// Layers, first one that sets a field wins: PERSON → SESSION → SCHEDULE → GROUP → DEPARTMENT → ORG.
import type { EffectiveTiming, Source, TimingFields, TimingKey, Weekday } from '../api/contracts'

export type Layer = { source: Source; name: string; fields: TimingFields }

// Fields a student's own custom timing may change (ADR-006)
export const PERSON_KEYS: TimingKey[] = ['startTime', 'graceMin', 'lateCutoffMin', 'workingDays']

const FALLBACK: Required<TimingFields> = {
  startTime: '09:00', endTime: '17:00', opensBeforeMin: 15, graceMin: 5, lateCutoffMin: 30,
  afterCutoff: 'LATE', closesAfterEndMin: 0, workingDays: ['MON', 'TUE', 'WED', 'THU', 'FRI'] as Weekday[],
}

export const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h! * 60 + m!
}

// layers = highest priority first. Returns each field with its value and where it came from.
export function effectiveTiming(layers: Layer[]): EffectiveTiming {
  const pick = <K extends TimingKey>(key: K) => {
    for (const l of layers) {
      if (l.fields[key] !== undefined) return { value: l.fields[key] as Required<TimingFields>[K], source: l.source, sourceName: l.name }
    }
    return { value: FALLBACK[key], source: 'ORG' as Source, sourceName: 'Organization default' }
  }
  const t = {
    startTime: pick('startTime'), endTime: pick('endTime'), opensBeforeMin: pick('opensBeforeMin'),
    graceMin: pick('graceMin'), lateCutoffMin: pick('lateCutoffMin'), afterCutoff: pick('afterCutoff'),
    closesAfterEndMin: pick('closesAfterEndMin'), workingDays: pick('workingDays'),
  }
  return { ...t, expectedMinutes: Math.max(0, toMin(t.endTime.value) - toMin(t.startTime.value)) }
}

export type StatusAt =
  | { result: 'TOO_EARLY' }
  | { result: 'CLOSED' }
  | { result: 'ACCEPTED'; status: 'PRESENT' | 'LATE' | 'ABSENT'; lateByMin: number }

// t, start, end are all in minutes of the same day (or any shared scale).
export function statusAt(tm: EffectiveTiming, tMin: number): StatusAt {
  const start = toMin(tm.startTime.value)
  const end = toMin(tm.endTime.value)
  if (tMin < start - tm.opensBeforeMin.value) return { result: 'TOO_EARLY' }
  if (tMin >= end + tm.closesAfterEndMin.value) return { result: 'CLOSED' }
  const late = Math.max(0, Math.floor(tMin - start))
  if (tMin <= start + tm.graceMin.value) return { result: 'ACCEPTED', status: 'PRESENT', lateByMin: 0 }
  if (tMin <= start + tm.lateCutoffMin.value) return { result: 'ACCEPTED', status: 'LATE', lateByMin: late }
  return { result: 'ACCEPTED', status: tm.afterCutoff.value, lateByMin: late }
}

export { validateTiming } from '../lib/validate'
