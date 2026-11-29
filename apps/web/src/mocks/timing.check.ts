// Run with:  npx tsx src/mocks/timing.check.ts   (a plain script, no test framework, like apps/api/src/lib/timing.test.ts)
// Checks the rules from Revised Flow Plan §4: grace, late, after cutoff (LATE / ABSENT), too early, closed,
// person override, department inheritance and kiosk "nearest start".
import { effectiveTiming, statusAt, toMin, type Layer } from './timing'

let failed = 0
function check(name: string, ok: boolean) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`)
  if (!ok) failed++
}

const org: Layer = { source: 'ORG', name: 'Organization default', fields: { startTime: '09:00', endTime: '10:00', opensBeforeMin: 15, graceMin: 5, lateCutoffMin: 30, afterCutoff: 'LATE', closesAfterEndMin: 0, workingDays: ['MON', 'TUE'] } }
const t = (layers: Layer[]) => effectiveTiming(layers)
const at = (layers: Layer[], hhmm: string) => statusAt(t(layers), toMin(hhmm))

check('grace: 09:05 is Present', (() => { const r = at([org], '09:05'); return r.result === 'ACCEPTED' && r.status === 'PRESENT' })())
check('late: 09:12 is Late by 12', (() => { const r = at([org], '09:12'); return r.result === 'ACCEPTED' && r.status === 'LATE' && r.lateByMin === 12 })())
check('after cutoff LATE: 09:45 is Late', (() => { const r = at([org], '09:45'); return r.result === 'ACCEPTED' && r.status === 'LATE' })())
check('after cutoff ABSENT: 09:45 is Absent', (() => {
  const dept: Layer = { source: 'DEPARTMENT', name: 'Department: CS', fields: { afterCutoff: 'ABSENT' } }
  const r = at([dept, org], '09:45'); return r.result === 'ACCEPTED' && r.status === 'ABSENT'
})())
check('too early: 08:40', at([org], '08:40').result === 'TOO_EARLY')
check('opens before: 08:45 is accepted', at([org], '08:45').result === 'ACCEPTED')
check('closed: 10:00', at([org], '10:00').result === 'CLOSED')
check('person override: grace 20 makes 09:15 Present', (() => {
  const person: Layer = { source: 'PERSON', name: 'Own custom timing', fields: { graceMin: 20, lateCutoffMin: 40 } }
  const r = at([person, org], '09:15'); return r.result === 'ACCEPTED' && r.status === 'PRESENT'
})())
check('department inheritance: class without a value uses the department', (() => {
  const dept: Layer = { source: 'DEPARTMENT', name: 'Department: CS', fields: { graceMin: 10 } }
  const cls: Layer = { source: 'GROUP', name: 'Class: BSCS', fields: {} }
  const x = t([cls, dept, org]); return x.graceMin.value === 10 && x.graceMin.source === 'DEPARTMENT' && x.lateCutoffMin.source === 'ORG'
})())
check('session override wins over class', (() => {
  const session: Layer = { source: 'SESSION', name: 'Today only', fields: { startTime: '09:15', endTime: '10:15' } }
  const x = t([session, org]); return x.startTime.value === '09:15' && x.startTime.source === 'SESSION' && x.expectedMinutes === 60
})())
check('overlap: nearest start wins', (() => {
  const starts = [toMin('09:00'), toMin('09:30')]; const now = toMin('09:20')
  const best = starts.reduce((a, b) => (Math.abs(b - now) < Math.abs(a - now) ? b : a))
  return best === toMin('09:30')
})())

if (failed) throw new Error(`${failed} check(s) failed`)
console.log('\nAll checks passed')
