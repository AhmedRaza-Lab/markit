// Shared checks, with the same messages the backend's Zod rules will give (plan section I).
import type { TimingFields, TimingKey } from '../api/contracts'

const toMin = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return h! * 60 + m! }

// Timing rules: end after start, minutes are whole numbers 0–240, grace not longer than the late cutoff, a working day picked.
export function validateTiming(f: TimingFields): Partial<Record<TimingKey, string>> {
  const e: Partial<Record<TimingKey, string>> = {}
  if (f.startTime && f.endTime && toMin(f.endTime) <= toMin(f.startTime)) e.endTime = 'End time must be after the start time.'
  const mins: TimingKey[] = ['opensBeforeMin', 'graceMin', 'lateCutoffMin', 'closesAfterEndMin']
  for (const k of mins) {
    const v = f[k] as number | undefined
    if (v !== undefined && (!Number.isInteger(v) || v < 0 || v > 240)) e[k] = 'Use a whole number from 0 to 240.'
  }
  if (f.graceMin !== undefined && f.lateCutoffMin !== undefined && f.graceMin > f.lateCutoffMin) e.graceMin = "Grace can't be longer than the late cutoff."
  if (f.workingDays && f.workingDays.length === 0) e.workingDays = 'Pick at least one working day.'
  return e
}

export const required = (v: string, message: string) => (v.trim() ? undefined : message)
export const minLen = (v: string, n: number, message: string) => (v.trim().length >= n ? undefined : message)
export const isEmail = (v: string) => /^\S+@\S+\.\S+$/.test(v)
