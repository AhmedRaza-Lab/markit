// Turns the raw mock rows into the shapes of api/contracts.ts (what the real backend will send).
// Also holds the small rules every handler shares: which timing layers apply, rates, and "who am I in the mock world".
import type {
  AttendanceRecord, ClassGroup, EffectiveTiming, Session, SessionCounts, Student, Weekday,
} from '../api/contracts'
import { getDb, mockUser, nextId, todayISO, type MClass, type MPerson, type MRecord, type MSession, type MockDb } from './db'
import { dateISO, isoAt, makeRecords, weekdayOf } from './seed'
import { effectiveTiming, toMin, type Layer } from './timing'

const DAY: Weekday[] = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']
export const weekdayName = (n: number) => DAY[n - 1]!

export const person = (id: number) => getDb().people.find((p) => p.id === id)
export const cls = (id: number) => getDb().classes.find((c) => c.id === id)
export const sess = (id: number) => getDb().sessions.find((s) => s.id === id)
export const ref = (p: MPerson) => ({ id: p.id, name: p.name, code: p.code })

// Layers for one class, optionally one session and one person (highest priority first).
export function layersFor(classId: number, sessionId?: number, personId?: number, exclude: string[] = []): Layer[] {
  const db = getDb()
  const c = cls(classId)!
  const dept = db.departments.find((d) => d.id === c.departmentId)
  const out: Layer[] = []
  if (personId) {
    const p = person(personId)
    const own = { ...(p?.custom ?? {}), ...(c.customTimings[personId] ?? {}) }
    if (Object.keys(own).length) out.push({ source: 'PERSON', name: 'Own custom timing', fields: own })
  }
  if (sessionId) {
    const s = sess(sessionId)!
    if (db.policies[`SESSION:${sessionId}`]) out.push({ source: 'SESSION', name: 'Today only', fields: db.policies[`SESSION:${sessionId}`]! })
    const slot = db.slots.find((x) => x.id === s.slotId)
    if (slot) out.push({ source: 'SCHEDULE', name: 'Weekly schedule', fields: { startTime: slot.startTime, endTime: slot.endTime } })
    else out.push({ source: 'SCHEDULE', name: 'Extra session', fields: { startTime: hm(s.startsAt), endTime: hm(s.endsAt) } })
  }
  if (db.policies[`GROUP:${classId}`]) out.push({ source: 'GROUP', name: `Class: ${c.name}`, fields: db.policies[`GROUP:${classId}`]! })
  if (c.parentId && db.policies[`GROUP:${c.parentId}`]) out.push({ source: 'GROUP', name: `Class: ${cls(c.parentId)?.name}`, fields: db.policies[`GROUP:${c.parentId}`]! })
  if (dept && db.policies[`DEPARTMENT:${dept.id}`]) out.push({ source: 'DEPARTMENT', name: `Department: ${dept.name}`, fields: db.policies[`DEPARTMENT:${dept.id}`]! })
  out.push({ source: 'ORG', name: 'Organization default', fields: db.policies['ORG:1'] ?? {} })
  return out.filter((l) => !exclude.includes(l.source))
}

export const hm = (iso: string) => {
  const d = new Date(iso)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
export const timingFor = (classId: number, sessionId?: number, personId?: number, exclude: string[] = []): EffectiveTiming => effectiveTiming(layersFor(classId, sessionId, personId, exclude))

export function countsOf(s: MSession): SessionCounts {
  const db = getDb()
  const recs = db.records.filter((r) => r.sessionId === s.id)
  const c = cls(s.groupId)!
  const n = (st: string) => recs.filter((r) => r.status === st).length
  const marked = recs.filter((r) => r.status !== null).length
  return { expected: c.studentIds.length, present: n('PRESENT'), late: n('LATE'), absent: n('ABSENT'), leave: n('LEAVE'), notYet: Math.max(0, c.studentIds.length - marked) }
}

export function sessionView(s: MSession): Session {
  const c = cls(s.groupId)!
  const starter = s.startedById ? person(s.startedById) : undefined
  return {
    id: s.id, groupId: s.groupId, groupName: c.name, scheduleSlotId: s.slotId, date: s.date, startsAt: s.startsAt, endsAt: s.endsAt,
    status: s.status, startedBy: starter ? ref(starter) : undefined, isGate: s.isGate, room: c.room,
    teachers: c.teacherIds.map((id) => ref(person(id)!)), timing: timingFor(s.groupId, s.id), counts: countsOf(s), cancelReason: s.cancelReason,
  }
}

export function recordView(r: MRecord, withPerson = true): AttendanceRecord {
  const s = sess(r.sessionId)!
  const p = person(r.userId)!
  const t = withPerson ? timingFor(s.groupId, s.id, r.userId) : timingFor(s.groupId, s.id)
  const date = s.date
  const leave = getDb().leaves.find((l) => l.userId === r.userId && l.status === 'APPROVED' && l.from <= date && l.to >= date)
  return {
    id: r.id, sessionId: r.sessionId, student: ref(p), status: r.status, checkInAt: r.checkInAt,
    lateByMin: r.status === 'LATE' || (r.status === 'ABSENT' && r.checkInAt) ? r.lateByMin : undefined,
    expectedStart: isoAt(date, t.startTime.value), expectedEnd: isoAt(date, t.endTime.value), expectedMinutes: t.expectedMinutes,
    workedMinutes: null, markedBy: r.markedBy, method: r.method,
    corrections: r.corrections.map((c) => ({ ...c, by: { id: c.by.id, name: c.by.name } })), events: r.events,
    leaveId: leave?.id, locked: !!leave,
  }
}

// Attendance % like ADR-010: (present + late) / (present + late + absent); leave and unmarked are left out.
export function rateOf(recs: MRecord[]): number | null {
  const att = recs.filter((r) => r.status === 'PRESENT' || r.status === 'LATE').length
  const abs = recs.filter((r) => r.status === 'ABSENT').length
  return att + abs === 0 ? null : Math.round((att / (att + abs)) * 100)
}
export const recordsOf = (userId: number, from?: string, to?: string) => {
  const db = getDb()
  return db.records.filter((r) => {
    if (r.userId !== userId) return false
    const s = sess(r.sessionId)
    return !!s && s.status !== 'CANCELLED' && (!from || s.date >= from) && (!to || s.date <= to)
  })
}
export const monthStart = () => todayISO().slice(0, 8) + '01'

export function timingShort(classId: number) {
  const t = timingFor(classId)
  return `${t.startTime.value}–${t.endTime.value} · late ${t.lateCutoffMin.value}`
}

export function classView(c: MClass): ClassGroup {
  const db = getDb()
  const dept = db.departments.find((d) => d.id === c.departmentId)
  const today = todayISO()
  const ts = db.sessions.filter((s) => s.groupId === c.id && s.date === today).sort((a, b) => a.startsAt.localeCompare(b.startsAt))
  const next = ts.find((s) => s.status === 'LIVE') ?? ts.find((s) => s.status === 'SCHEDULED') ?? ts[ts.length - 1]
  const ids = db.sessions.filter((s) => s.groupId === c.id && s.date >= monthStart() && s.status === 'ENDED').map((s) => s.id)
  const rate = rateOf(db.records.filter((r) => ids.includes(r.sessionId)))
  const attention: string[] = []
  if (rate !== null && rate < c.rules.minPct) attention.push(`Rate ${rate}% is below ${c.rules.minPct}%`)
  if (ts.some((s) => s.status === 'SCHEDULED' && Date.now() - new Date(s.startsAt).getTime() > 10 * 60000)) attention.push('Not started 10 minutes after its start time')
  return {
    id: c.id, name: c.name, code: c.code, departmentId: c.departmentId, departmentName: dept?.name, parentId: c.parentId, room: c.room,
    teachers: c.teacherIds.map((id) => ref(person(id)!)), studentCount: c.studentIds.length, archived: c.archived,
    today: next ? { sessionId: next.id, status: next.status, startsAt: next.startsAt, endsAt: next.endsAt } : { status: 'NONE' },
    monthRate: rate, timingShort: timingShort(c.id), needsAttention: attention.length ? attention : undefined, rules: c.rules,
  }
}

export function studentView(p: MPerson): Student {
  const db = getDb()
  const classes = db.classes.filter((c) => c.studentIds.includes(p.id))
  const recs = recordsOf(p.id, monthStart())
  const last = recs.filter((r) => r.checkInAt).sort((a, b) => b.checkInAt!.localeCompare(a.checkInAt!))[0]
  return {
    id: p.id, name: p.name, code: p.code, email: p.email, active: p.active, classes: classes.map((c) => ({ id: c.id, name: c.name })),
    rate: rateOf(recs.filter((r) => sess(r.sessionId)?.status === 'ENDED')), lastCheckInAt: last?.checkInAt,
    card: { version: p.cardVersion, issuedAt: p.cardIssuedAt, revoked: false }, custom: p.custom,
    hasCustomTiming: Object.keys(p.custom).length > 0 || classes.some((c) => Object.keys(c.customTimings[p.id] ?? {}).length > 0),
  }
}

// ---- the logged-in user inside the mock world --------------------------------------------------------
export function ensureMe(): MPerson {
  const db = getDb()
  const u = mockUser()
  if (!u) throw new Error('No user')
  const found = db.people.find((p) => (u.code && p.code.toLowerCase() === u.code.toLowerCase()) || (u.email && p.email.toLowerCase() === u.email.toLowerCase()))
  if (found) return found
  const token = 'mk_' + Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10)
  const p: MPerson = {
    id: nextId(), name: u.name, code: u.code ?? `U-${u.id}`, email: u.email ?? `user${u.id}@demo.example`, role: u.role, active: true, token,
    cardVersion: 1, cardIssuedAt: new Date().toISOString(), oldTokens: [], custom: {},
  }
  db.people.push(p)
  if (u.role === 'MANAGER') for (const id of [2, 4, 6]) cls(id)?.teacherIds.push(p.id)
  if (u.role === 'MEMBER') for (const id of [2, 4, 7]) enroll(db, p, id)
  return p
}

// Put a student in a class and give them a (random) history for its past sessions, so reports and history have data.
export function enroll(db: MockDb, p: MPerson, classId: number) {
  const c = cls(classId)
  if (!c || c.studentIds.includes(p.id)) return
  c.studentIds.push(p.id)
  let seed = p.id
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  for (const s of db.sessions.filter((x) => x.groupId === classId && x.status !== 'CANCELLED')) {
    const ended = s.status === 'ENDED'
    if (!ended && s.status !== 'LIVE') continue
    db.records.push(...makeRecords(s, c, db, r, () => nextId(), ended, ended ? 1 : 0, [p.id]))
  }
}

export const isWorkingDay = (date: string, classId: number) => timingFor(classId).workingDays.value.includes(weekdayName(weekdayOf(date)))
export const nowMinutes = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes() }
export { dateISO, toMin }
