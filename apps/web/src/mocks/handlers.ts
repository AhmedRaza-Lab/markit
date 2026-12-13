// The mock "server": a table of routes. Each route says method + path pattern and answers from the mock db.
// client.ts looks here first when VITE_USE_MOCKS=true. Every answer waits 250–600 ms, and adding ?fail=1 to a
// path makes it fail with 500 so error states can be tried. Shapes come from api/contracts.ts.
import { ApiError } from '../lib/api'
import type {
  AbsentRow, AuditEntry, ByClassRow, ByStudentRow, CorrectInput, DashboardV2, Device, EnrollmentRow, LateRow, LeaveRow, MemberToday,
  MyQr, OverviewReport, Status, Page, ReportType, ScanRequest, ScanResponse, ScheduleSlot, Student, TimingFields,
} from '../api/contracts'
import { getDb, mockUser, nextId, save, todayISO, type MClass, type MRecord, type MSession } from './db'
import { qrSvg } from './qr'
import { isoAt, weekdayOf } from './seed'
import { statusAt, toMin, validateTiming } from './timing'
import {
  classView, cls, countsOf, ensureMe, enroll, hm, layersFor, monthStart, nowMinutes, person, rateOf, recordsOf, recordView, ref, sess, sessionView,
  studentView, timingFor, weekdayName,
} from './views'
import { effectiveTiming } from './timing'

type Ctx = { p: string[]; q: URLSearchParams; body: any }
type Route = { method: string; re: RegExp; fn: (c: Ctx) => unknown }
const routes: Route[] = []
const add = (method: string, path: string, fn: Route['fn']) => routes.push({ method, re: new RegExp(`^${path.replace(/:\w+/g, '([^/?]+)')}$`), fn })

const fail = (status: number, msg: string, fields: Record<string, string> = {}) => { throw new ApiError(status, msg, fields) }
const num = (s: string | null, d?: number) => (s === null || s === '' ? d : Number(s))
const page = <T,>(all: T[], q: URLSearchParams): Page<T> => {
  const pageSize = num(q.get('pageSize'), 25)!, pg = num(q.get('page'), 1)!
  return { items: all.slice((pg - 1) * pageSize, pg * pageSize), page: pg, pageSize, total: all.length }
}
const actor = () => ({ type: 'USER' as const, name: mockUser()?.name ?? 'Staff' })
const audit = (action: string, target: string, before?: string, after?: string, reason?: string, a: AuditEntry['actor'] = actor()) =>
  getDb().audit.unshift({ id: nextId(), at: new Date().toISOString(), actor: a, action, target, before, after, reason })
const isAdmin = () => mockUser()?.role === 'ADMIN'
const myClasses = () => {
  const db = getDb(); const me = ensureMe()
  return db.classes.filter((c) => (isAdmin() ? true : c.teacherIds.includes(me.id)))
}
const canManage = (classId: number) => { const c = cls(classId); return !!c && (isAdmin() || c.teacherIds.includes(ensureMe().id)) }
const mustManage = (classId: number) => { if (!cls(classId)) fail(404, 'Class not found'); if (!canManage(classId)) fail(403, 'You can only manage classes you teach.') }
const label = (s: string | null) => (s ? s[0] + s.slice(1).toLowerCase() : 'Not marked')
const dayRange = (q: URLSearchParams) => ({ from: q.get('from') || monthStart(), to: q.get('to') || todayISO() })

// ============ me ============
add('GET', '/me/qr', () => {
  const p = ensureMe(); const db = getDb()
  const v: MyQr = {
    svg: qrSvg(p.token), token: p.token, version: p.cardVersion, issuedAt: p.cardIssuedAt, name: p.name, code: p.code, orgName: db.org.name,
    classes: db.classes.filter((c) => c.studentIds.includes(p.id)).map((c) => c.name), revoked: false,
  }
  return v
})
add('GET', '/me/today', (): MemberToday => {
  const p = ensureMe(); const db = getDb(); const today = todayISO()
  const mine = db.classes.filter((c) => c.studentIds.includes(p.id)).map((c) => c.id)
  const ss = db.sessions.filter((s) => s.date === today && mine.includes(s.groupId) && s.status !== 'CANCELLED').sort((a, b) => a.startsAt.localeCompare(b.startsAt))
  const recs = recordsOf(p.id, monthStart()).filter((r) => sess(r.sessionId)?.status === 'ENDED' || r.status)
  const n = (st: string) => recs.filter((r) => r.status === st).length
  return {
    classes: ss.map((s) => ({ session: sessionView(s), timing: timingFor(s.groupId, s.id, p.id), record: (() => { const r = db.records.find((x) => x.sessionId === s.id && x.userId === p.id); return r ? recordView(r) : undefined })() })),
    month: { present: n('PRESENT'), late: n('LATE'), absent: n('ABSENT'), leave: n('LEAVE'), percent: rateOf(recs) },
  }
})
add('GET', '/me/records', ({ q }) => {
  const p = ensureMe(); const { from, to } = dayRange(q)
  return recordsOf(p.id, from, to).filter((r) => r.status !== null || sess(r.sessionId)?.status === 'ENDED')
    .map((r) => ({ ...recordView(r), className: cls(sess(r.sessionId)!.groupId)!.name, date: sess(r.sessionId)!.date }))
    .sort((a, b) => b.expectedStart.localeCompare(a.expectedStart))
})

// ============ organization ============
add('GET', '/org', () => getDb().org)
add('PATCH', '/org', ({ body }) => { const o = getDb().org; if (body.name) o.name = String(body.name).trim(); if (body.timezone) o.timezone = body.timezone; audit('TIMING_CHANGE', 'Organization', undefined, 'Details changed'); save(); return o })

// One student's records (student report drawer, reports)
add('GET', '/students/:id/records', ({ p, q }) => {
  const s = person(Number(p[0])); if (!s) fail(404, 'Student not found'); const { from, to } = dayRange(q)
  return recordsOf(s!.id, from, to).filter((r) => r.status !== null)
    .map((r) => ({ ...recordView(r), className: cls(sess(r.sessionId)!.groupId)!.name, date: sess(r.sessionId)!.date }))
    .sort((a, b) => b.expectedStart.localeCompare(a.expectedStart))
})

// ============ departments ============
add('GET', '/departments', () => getDb().departments.map((d) => ({ ...d, classCount: getDb().classes.filter((c) => c.departmentId === d.id && !c.archived).length })))
add('POST', '/departments', ({ body }) => {
  const name = String(body?.name ?? '').trim()
  if (name.length < 2) fail(400, 'Check the name.', { name: 'Enter a department name (2+ characters).' })
  const db = getDb()
  if (db.departments.some((d) => d.name.toLowerCase() === name.toLowerCase())) fail(409, 'Duplicate', { name: `There's already a department called ${name}.` })
  const d = { id: nextId(), name, archived: false }
  db.departments.push(d); save(); return { ...d, classCount: 0 }
})
add('PATCH', '/departments/:id', ({ p, body }) => {
  const d = getDb().departments.find((x) => x.id === Number(p[0])); if (!d) fail(404, 'Department not found')
  if (body.name) d!.name = String(body.name).trim()
  if (body.archived !== undefined) d!.archived = !!body.archived
  save(); return { ...d!, classCount: getDb().classes.filter((c) => c.departmentId === d!.id).length }
})

// ============ classes ============
add('GET', '/classes', ({ q }) => {
  let list = myClasses().map(classView)
  const s = (q.get('search') ?? '').toLowerCase()
  if (s) list = list.filter((c) => c.name.toLowerCase().includes(s) || (c.code ?? '').toLowerCase().includes(s))
  const dep = num(q.get('departmentId')); if (dep) list = list.filter((c) => c.departmentId === dep)
  const t = num(q.get('teacherId')); if (t) list = list.filter((c) => c.teachers.some((x) => x.id === t))
  const status = q.get('status') ?? 'ACTIVE'; if (status !== 'ALL') list = list.filter((c) => (status === 'ARCHIVED') === c.archived)
  if (q.get('attention') === '1') list = list.filter((c) => c.needsAttention)
  const [key, dir] = (q.get('sort') ?? 'name:asc').split(':'); const m = dir === 'desc' ? -1 : 1
  list.sort((a, b) => key === 'students' ? (a.studentCount - b.studentCount) * m : key === 'rate' ? ((a.monthRate ?? -1) - (b.monthRate ?? -1)) * m : a.name.localeCompare(b.name) * m)
  return page(list, q)
})
add('GET', '/classes/:id', ({ p }) => { const c = cls(Number(p[0])); if (!c) fail(404, 'Class not found'); if (!canManage(c!.id)) fail(403, 'Not your class'); return classView(c!) })
const saveClass = (c: MClass, b: any, isNew: boolean) => {
  const db = getDb(); const fields: Record<string, string> = {}
  const name = String(b.name ?? c.name ?? '').trim()
  if (name.length < 2) fields.name = 'Enter a class name (2+ characters).'
  else if (db.classes.some((x) => x.id !== c.id && x.name.toLowerCase() === name.toLowerCase())) fields.name = `There's already a class called ${name}.`
  if (isNew && !b.departmentId) fields.departmentId = 'Pick a department.'
  if (Object.keys(fields).length) fail(400, 'Check the highlighted fields.', fields)
  c.name = name; c.code = b.code ? String(b.code).trim() : undefined; c.room = b.room || undefined
  if (b.departmentId) c.departmentId = Number(b.departmentId)
  if (b.parentId !== undefined) c.parentId = b.parentId || undefined
  if (Array.isArray(b.teacherIds) && isAdmin()) c.teacherIds = b.teacherIds
}
add('POST', '/classes', ({ body }) => {
  const db = getDb(); const me = ensureMe()
  const c: MClass = { id: nextId(), name: '', archived: false, teacherIds: isAdmin() ? [] : [me.id], studentIds: [], customTimings: {}, rules: { kiosk: true, reasonRequired: true, markAll: true, minPct: 75 } }
  saveClass(c, body, true)
  if (!isAdmin() && !c.teacherIds.includes(me.id)) c.teacherIds.push(me.id)
  db.classes.push(c); save(); return classView(c)
})
add('PATCH', '/classes/:id', ({ p, body }) => { mustManage(Number(p[0])); const c = cls(Number(p[0]))!; saveClass(c, body, false); if (body.rules) c.rules = { ...c.rules, ...body.rules }; save(); return classView(c) })
add('POST', '/classes/:id/archive', ({ p, body }) => { mustManage(Number(p[0])); const c = cls(Number(p[0]))!; c.archived = body?.archived !== false; save(); return classView(c) })

// enrollments
add('GET', '/classes/:id/enrollments', ({ p }): EnrollmentRow[] => {
  mustManage(Number(p[0])); const c = cls(Number(p[0]))!
  const rows: EnrollmentRow[] = c.teacherIds.map((id) => ({ user: ref(person(id)!), role: 'MANAGER', active: true, hasCustomTiming: false, rate: null }))
  for (const id of c.studentIds) { const s = person(id)!; const v = studentView(s); rows.push({ user: ref(s), role: 'MEMBER', active: s.active, hasCustomTiming: !!Object.keys(c.customTimings[id] ?? {}).length || Object.keys(s.custom).length > 0, rate: v.rate }) }
  return rows
})
add('PATCH', '/classes/:id/enrollments', ({ p, body }) => {
  mustManage(Number(p[0])); const db = getDb(); const c = cls(Number(p[0]))!
  const add_: number[] = body.add ?? [], rem: number[] = body.remove ?? []
  for (const id of add_) { const s = person(id); if (s) enroll(db, s, c.id) }
  c.studentIds = c.studentIds.filter((id) => !rem.includes(id))
  if (body.moveTo) { const to = cls(Number(body.moveTo)); if (to) for (const id of rem) { const s = person(id); if (s) enroll(db, s, to.id) } }
  if (body.teachers) c.teacherIds = body.teachers
  audit('ENROLLMENT_CHANGE', c.name, undefined, `+${add_.length} / −${rem.length}${body.moveTo ? ` (moved to ${cls(Number(body.moveTo))?.name})` : ''}`)
  save(); return { ok: true, studentCount: c.studentIds.length }
})

// schedule
const slotView = (s: any): ScheduleSlot => s
add('GET', '/classes/:id/schedule', ({ p }) => { mustManage(Number(p[0])); return getDb().slots.filter((s) => s.groupId === Number(p[0])).map(slotView) })
add('PUT', '/classes/:id/schedule', ({ p, body }) => {
  mustManage(Number(p[0])); const db = getDb(); const id = Number(p[0])
  const slots: ScheduleSlot[] = body.slots ?? []
  const fields: Record<string, string> = {}
  for (const s of slots) if (toMin(s.endTime) <= toMin(s.startTime)) fields.slots = 'Each slot must end after it starts.'
  // overlap in the same class (same weekday)
  const conflicts: string[] = []
  slots.forEach((a, i) => slots.forEach((b, j) => { if (i < j && a.weekday === b.weekday && toMin(a.startTime) < toMin(b.endTime) && toMin(b.startTime) < toMin(a.endTime)) conflicts.push(`${weekdayName(a.weekday)} ${a.startTime}–${a.endTime} overlaps ${b.startTime}–${b.endTime}`) }))
  // overlap with another class of the same teacher
  const c = cls(id)!
  for (const a of slots) for (const o of db.slots.filter((x) => x.groupId !== id && x.weekday === a.weekday)) {
    const oc = cls(o.groupId)!
    if (oc.teacherIds.some((t) => c.teacherIds.includes(t)) && toMin(a.startTime) < toMin(o.endTime) && toMin(o.startTime) < toMin(a.endTime))
      conflicts.push(`${weekdayName(a.weekday)} ${a.startTime}: your teacher also has ${oc.name} at ${o.startTime}–${o.endTime}`)
  }
  if (Object.keys(fields).length) fail(400, 'Check the schedule.', fields)
  if (conflicts.length && !body.force) throw Object.assign(new ApiError(409, 'Some slots overlap.'), { conflicts })
  db.slots = db.slots.filter((s) => s.groupId !== id)
  for (const s of slots) db.slots.push({ ...s, id: nextId(), groupId: id })
  save(); return db.slots.filter((s) => s.groupId === id)
})
add('GET', '/classes/:id/sessions', ({ p }) => {
  mustManage(Number(p[0]))
  return getDb().sessions.filter((s) => s.groupId === Number(p[0])).sort((a, b) => b.startsAt.localeCompare(a.startsAt)).slice(0, 60).map(sessionView)
})

// custom timings (per student, inside a class)
add('GET', '/classes/:id/custom-timings', ({ p }) => {
  mustManage(Number(p[0])); const c = cls(Number(p[0]))!
  return Object.entries(c.customTimings).filter(([, f]) => Object.keys(f).length).map(([uid, fields]) => ({ student: ref(person(Number(uid))!), fields }))
})
add('PUT', '/classes/:id/custom-timings/:uid', ({ p, body }) => {
  mustManage(Number(p[0])); const f = body as TimingFields; const e = validateTiming(f)
  if (Object.keys(e).length) fail(400, 'Check the timing.', e as Record<string, string>)
  const c = cls(Number(p[0]))!; const before = JSON.stringify(c.customTimings[Number(p[1])] ?? {})
  c.customTimings[Number(p[1])] = f; audit('TIMING_CHANGE', `${person(Number(p[1]))?.name} · ${c.name}`, before, JSON.stringify(f)); save(); return { ok: true }
})
add('DELETE', '/classes/:id/custom-timings/:uid', ({ p }) => { mustManage(Number(p[0])); delete cls(Number(p[0]))!.customTimings[Number(p[1])]; save(); return { ok: true } })

// ============ timing ============
add('GET', '/timing/effective', ({ q }) => {
  const g = num(q.get('groupId')); if (!g) fail(400, 'groupId is required')
  return timingFor(g!, num(q.get('sessionId')), num(q.get('userId')), (q.get('exclude') ?? '').split(',').filter(Boolean))
})
// What applies from the levels ABOVE one scope (shown as the "Inherit" value in the timing editor)
add('GET', '/timing/inherited/:type/:id', ({ p }) => {
  const type = p[0]!, id = Number(p[1])
  if (type === 'ORG') return effectiveTiming([])
  if (type === 'DEPARTMENT') return effectiveTiming([{ source: 'ORG', name: 'Organization default', fields: getDb().policies['ORG:1'] ?? {} }])
  return timingFor(id, undefined, undefined, ['GROUP'])
})
add('GET', '/teachers', () => getDb().people.filter((x) => x.role === 'MANAGER').map(ref))
// Teachers page
const teacherView = (p: NonNullable<ReturnType<typeof person>>) => ({
  id: p.id, name: p.name, code: p.code || undefined, email: p.email || undefined, active: p.active,
  classes: getDb().classes.filter((c) => !c.archived && c.teacherIds.includes(p.id)).map((c) => ({ id: c.id, name: c.name })),
})
add('GET', '/teachers/list', ({ q }) => {
  const s = (q.get('search') ?? '').toLowerCase(); const st = q.get('status')
  const l = getDb().people.filter((p) => p.role === 'MANAGER' && (!s || `${p.name} ${p.code} ${p.email}`.toLowerCase().includes(s)) && (!st || p.active === (st === 'ACTIVE')))
  return page(l.map(teacherView).sort((a, b) => a.name.localeCompare(b.name)), q)
})
const saveTeacher = (p: NonNullable<ReturnType<typeof person>>, b: any) => {
  const name = String(b.name ?? p.name).trim()
  if (name.length < 2) fail(400, 'Check the highlighted fields.', { name: 'Enter a full name (2+ characters).' })
  const email = String(b.email ?? p.email ?? ''), code = String(b.code ?? p.code ?? '')
  if (!email && !code) fail(400, 'Check the highlighted fields.', { email: 'Enter an email or an ID code.' })
  Object.assign(p, { name, email, code, active: b.active ?? p.active })
  if (b.classIds) for (const c of getDb().classes) c.teacherIds = b.classIds.includes(c.id) ? [...new Set([...c.teacherIds, p.id])] : c.teacherIds.filter((x) => x !== p.id)
}
add('POST', '/teachers', ({ body }) => {
  const p = { id: nextId(), name: '', code: '', email: '', role: 'MANAGER' as const, active: true, token: 'mk_' + Math.random().toString(36).slice(2, 18), cardVersion: 1, cardIssuedAt: new Date().toISOString(), oldTokens: [], custom: {} }
  saveTeacher(p, body); getDb().people.push(p); saveTeacher(p, body); save(); return teacherView(p)
})
add('PATCH', '/teachers/:id', ({ p, body }) => { const t = person(Number(p[0])); if (!t) fail(404, 'Teacher not found'); saveTeacher(t!, body); save(); return teacherView(t!) })
add('GET', '/timing/policies/:type/:id', ({ p }) => ({ scopeType: p[0], scopeId: Number(p[1]), fields: getDb().policies[`${p[0]}:${p[1]}`] ?? {} }))
add('PUT', '/timing/policies/:type/:id', ({ p, body }) => {
  const type = p[0]!, id = Number(p[1])
  if ((type === 'ORG' || type === 'DEPARTMENT') && !isAdmin()) fail(403, 'Only an admin can change this level.')
  if (type === 'GROUP') mustManage(id)
  const f = body as TimingFields; const e = validateTiming(f)
  if (Object.keys(e).length) fail(400, 'Check the timing.', e as Record<string, string>)
  const key = `${type}:${id}`; const before = JSON.stringify(getDb().policies[key] ?? {})
  getDb().policies[key] = f
  audit('TIMING_CHANGE', key === 'ORG:1' ? 'Organization default' : type === 'GROUP' ? cls(id)!.name : getDb().departments.find((d) => d.id === id)?.name ?? key, before, JSON.stringify(f))
  save(); return { scopeType: type, scopeId: id, fields: f }
})

// ============ sessions ============
add('GET', '/sessions/today', () => {
  const ids = new Set(myClasses().map((c) => c.id))
  return getDb().sessions.filter((s) => s.date === todayISO() && ids.has(s.groupId)).sort((a, b) => a.startsAt.localeCompare(b.startsAt)).map(sessionView)
})
add('GET', '/sessions/:id', ({ p }) => { const s = sess(Number(p[0])); if (!s) fail(404, 'Session not found'); mustManage(s!.groupId); return sessionView(s!) })
add('POST', '/sessions', ({ body }) => {
  const db = getDb(); const me = ensureMe(); const gid = Number(body.groupId); mustManage(gid)
  if (db.sessions.some((s) => s.groupId === gid && s.status === 'LIVE')) fail(409, 'This class already has a live session.')
  let s = body.sessionId ? sess(Number(body.sessionId)) : db.sessions.find((x) => x.date === todayISO() && x.groupId === gid && x.slotId === body.scheduleSlotId && x.status === 'SCHEDULED' && body.scheduleSlotId)
  if (!s) {
    const start = new Date(); start.setSeconds(0, 0)
    const end = new Date(start.getTime() + 60 * 60000)
    s = { id: nextId(), groupId: gid, date: todayISO(), startsAt: start.toISOString(), endsAt: end.toISOString(), status: 'SCHEDULED', isGate: false }
    db.sessions.push(s)
  }
  if (body.override && Object.keys(body.override).length) {
    const e = validateTiming(body.override); if (Object.keys(e).length) fail(400, 'Check the timing.', e as Record<string, string>)
    db.policies[`SESSION:${s.id}`] = body.override
    if (body.override.startTime) s.startsAt = isoAt(s.date, body.override.startTime)
    if (body.override.endTime) s.endsAt = isoAt(s.date, body.override.endTime)
  }
  s.status = 'LIVE'; s.startedById = me.id
  save(); return sessionView(s)
})
add('POST', '/sessions/:id/end', ({ p }) => {
  const s = sess(Number(p[0])); if (!s) fail(404, 'Session not found'); mustManage(s!.groupId)
  const db = getDb(); const c = cls(s!.groupId)!
  for (const uid of c.studentIds) {
    let r = db.records.find((x) => x.sessionId === s!.id && x.userId === uid)
    if (!r) { r = { id: nextId(), sessionId: s!.id, userId: uid, status: null, corrections: [], events: [] }; db.records.push(r) }
    if (r.status === null) { r.status = 'ABSENT'; r.method = 'AUTO_ABSENT'; r.markedBy = { name: 'MarkIt', kind: 'SYSTEM' }; r.events.push({ at: new Date().toISOString(), text: 'Marked Absent when the session ended', tone: 'bad' }) }
  }
  s!.status = 'ENDED'; save(); return sessionView(s!)
})
add('POST', '/sessions/:id/cancel', ({ p, body }) => {
  const s = sess(Number(p[0])); if (!s) fail(404, 'Session not found')
  if (!isAdmin()) fail(403, 'Only an admin can cancel a session.')
  const reason = String(body?.reason ?? '').trim(); if (reason.length < 3) fail(400, 'A reason is required.', { reason: 'Write a reason (3+ characters).' })
  s!.status = 'CANCELLED'; s!.cancelReason = reason; audit('SESSION_CANCEL', `${cls(s!.groupId)!.name} · ${s!.date}`, 'Scheduled', 'Cancelled', reason); save(); return sessionView(s!)
})
add('GET', '/attendance/sessions', ({ q }) => {
  const ids = new Set(myClasses().map((c) => c.id)); const { from, to } = dayRange({ get: (k: string) => q.get(k) } as any)
  let l = getDb().sessions.filter((s) => ids.has(s.groupId) && s.date >= from && s.date <= to && s.date <= todayISO())
  const dep = num(q.get('departmentId')); if (dep) l = l.filter((s) => cls(s.groupId)?.departmentId === dep)
  const g = num(q.get('classId')); if (g) l = l.filter((s) => s.groupId === g)
  const t = num(q.get('teacherId')); if (t) l = l.filter((s) => cls(s.groupId)?.teacherIds.includes(t))
  const st = q.get('status'); if (st) l = l.filter((s) => s.status === st)
  return page(l.sort((a, b) => b.startsAt.localeCompare(a.startsAt)).map(sessionView), q)
})

// ============ scans ============
add('POST', '/scans', ({ body }): ScanResponse => {
  const b = body as ScanRequest; const db = getDb(); const now = new Date()
  const dev = b.deviceKey ? db.devices.find((d) => d.key === b.deviceKey) : undefined
  if (b.deviceKey && (!dev || dev.revoked)) fail(401, 'Device key not accepted.')
  if (dev) dev.lastSeenAt = now.toISOString()
  const token = b.token.trim()
  const holder = b.byCode ? db.people.find((p) => p.code.toLowerCase() === token.toLowerCase()) : db.people.find((p) => p.token === token)
  const old = !holder && !b.byCode ? db.people.find((p) => p.oldTokens.includes(token)) : undefined
  const ev = (r: ScanResponse['result'], message: string, extra: Partial<ScanResponse> = {}): ScanResponse => ({ result: r, message, ...extra })
  if (old) return ev('REVOKED', 'Card replaced. See the office.', { student: ref(old) })
  if (!holder) return ev('UNKNOWN', 'Not a MarkIt card.')
  if (!holder.active) return ev('INACTIVE', 'Account inactive. See the office.', { student: ref(holder) })

  // which session?
  let s: MSession | undefined
  const nowMin = nowMinutes()
  if (b.sessionId) {
    s = sess(b.sessionId)
    if (!s) return ev('NO_SESSION', 'That session no longer exists.')
    if (!isAdmin() && !canManage(s.groupId)) fail(403, 'You can only scan in your own classes.')
  } else {
    const cands = db.sessions.filter((x) => x.date === todayISO() && (x.status === 'LIVE' || x.status === 'SCHEDULED') && cls(x.groupId)!.studentIds.includes(holder.id) && cls(x.groupId)!.rules.kiosk
      && (!dev?.boundGroupId || dev.boundGroupId === x.groupId)
      && (() => { const t = timingFor(x.groupId, x.id); return nowMin >= toMin(hm(x.startsAt)) - t.opensBeforeMin.value && nowMin < toMin(hm(x.endsAt)) + t.closesAfterEndMin.value })())
    s = cands.sort((a, c2) => Math.abs(toMin(hm(a.startsAt)) - nowMin) - Math.abs(toMin(hm(c2.startsAt)) - nowMin))[0]
    if (!s) return ev('NO_SESSION', 'No class for you right now.', { student: ref(holder) })
    if (s.status === 'SCHEDULED') { s.status = 'LIVE' } // the kiosk opens the session from the schedule
  }
  const sessionRef = { id: s.id, groupName: cls(s.groupId)!.name }
  if (!cls(s.groupId)!.studentIds.includes(holder.id)) return ev('WRONG_CLASS', `Not in ${sessionRef.groupName}.`, { student: ref(holder), session: sessionRef })
  if (s.status === 'ENDED' || s.status === 'CANCELLED') return ev('CLOSED', 'This session is closed.', { student: ref(holder), session: sessionRef })

  let rec = db.records.find((r) => r.sessionId === s!.id && r.userId === holder.id)
  if (rec && (rec.status === 'PRESENT' || rec.status === 'LATE')) return ev('DUPLICATE', `Already marked ${label(rec.status)} at ${hm(rec.checkInAt!)}.`, { student: ref(holder), status: rec.status, firstScanAt: rec.checkInAt, session: sessionRef })

  const tm = timingFor(s.groupId, s.id, holder.id)
  const at = statusAt(tm, nowMin)
  if (at.result === 'TOO_EARLY') return ev('TOO_EARLY', `Too early. Scans open at ${hm(new Date(new Date(s.startsAt).getTime() - tm.opensBeforeMin.value * 60000).toISOString())}.`, { student: ref(holder), session: sessionRef })
  if (at.result === 'CLOSED') return ev('CLOSED', 'This session is closed.', { student: ref(holder), session: sessionRef })

  const me = mockUser()
  if (!rec) { rec = { id: nextId(), sessionId: s.id, userId: holder.id, status: null, corrections: [], events: [] }; db.records.push(rec) }
  rec.status = at.status; rec.checkInAt = now.toISOString(); rec.lateByMin = at.lateByMin; rec.method = dev ? 'KIOSK' : 'QR_SCAN'
  rec.markedBy = dev ? { name: dev.name, kind: 'DEVICE' } : { name: me?.name ?? 'Staff', kind: 'USER' }
  rec.events.push({ at: rec.checkInAt, text: `Scanned ${at.status === 'PRESENT' ? 'on time' : at.status === 'LATE' ? `late by ${at.lateByMin} min` : 'after the cutoff'}`, tone: at.status === 'PRESENT' ? 'ok' : 'warn' })
  const scan = { id: nextId(), sessionId: s.id, userId: holder.id, recordId: rec.id, deviceId: dev?.id, at: rec.checkInAt, undone: false, undoToken: Math.random().toString(36).slice(2) }
  db.scans.push(scan); save()
  return ev('ACCEPTED', at.status === 'PRESENT' ? 'Present' : at.status === 'LATE' ? `Late by ${at.lateByMin} min` : 'Counted as Absent (after the cutoff)',
    { student: ref(holder), status: at.status, checkInAt: rec.checkInAt, lateByMin: at.lateByMin, session: sessionRef, scanEventId: scan.id, undoToken: dev ? scan.undoToken : undefined })
})
add('POST', '/kiosk/undo', ({ body }) => {
  const db = getDb(); const sc = db.scans.find((x) => x.id === body.scanEventId)
  if (!sc || sc.undoToken !== body.undoToken || sc.undone) fail(404, 'Nothing to undo.')
  if (Date.now() - new Date(sc!.at).getTime() > 11000) fail(409, 'Too late to undo. Ask your teacher.')
  const r = db.records.find((x) => x.id === sc!.recordId)!; const before = label(r.status)
  r.status = null; r.checkInAt = undefined; r.lateByMin = undefined; r.method = undefined; r.markedBy = undefined
  r.events.push({ at: new Date().toISOString(), text: 'Check-in undone at the kiosk', tone: 'info' }); sc!.undone = true
  const dev = db.devices.find((d) => d.id === sc!.deviceId)
  audit('KIOSK_UNDO', `${person(sc!.userId)?.name} · ${cls(sess(sc!.sessionId)!.groupId)!.name}`, before, 'Not marked', undefined, { type: 'DEVICE', name: dev?.name ?? 'Kiosk' })
  save(); return { ok: true }
})

// Demo helper: a few card tokens to try in the scanner (enrolled, late-looking, other class, replaced card, unknown card)
add('GET', '/demo/cards', ({ q }) => {
  const db = getDb(); const s = sess(num(q.get('sessionId')) ?? -1); if (!s) return []
  const c = cls(s.groupId)!
  const open = c.studentIds.map((id) => person(id)!).filter((p) => p.active && !db.records.some((r) => r.sessionId === s.id && r.userId === p.id && r.status))
  const other = db.people.find((p) => p.role === 'MEMBER' && p.active && !c.studentIds.includes(p.id))
  const old = db.people.find((p) => p.oldTokens.length)
  const out: { label: string; token: string; hint: string }[] = open.slice(0, 5).map((p) => ({ label: p.name, token: p.token, hint: 'In this class, not marked yet' }))
  const done = db.records.find((r) => r.sessionId === s.id && (r.status === 'PRESENT' || r.status === 'LATE'))
  if (done) out.push({ label: person(done.userId)!.name, token: person(done.userId)!.token, hint: 'Already marked (shows blue)' })
  if (other) out.push({ label: other.name, token: other.token, hint: 'Not in this class' })
  if (old) out.push({ label: old.name + ' (old card)', token: old.oldTokens[0]!, hint: 'Replaced card' })
  out.push({ label: 'Unknown card', token: 'not-a-markit-card', hint: 'Not a MarkIt card' })
  return out
})

// ============ attendance records ============
const mustManageRecord = (r: MRecord) => mustManage(sess(r.sessionId)!.groupId)
add('GET', '/attendance/records', ({ q }) => {
  const sid = num(q.get('sessionId')); const s = sess(sid ?? -1); if (!s) fail(404, 'Session not found'); mustManage(s!.groupId)
  const db = getDb(); const c = cls(s!.groupId)!
  return c.studentIds.map((uid) => db.records.find((r) => r.sessionId === s!.id && r.userId === uid) ?? ({ id: -uid, sessionId: s!.id, userId: uid, status: null, corrections: [], events: [] } as MRecord))
    .map((r) => recordView(r))
})
const applyCorrection = (r: MRecord, input: CorrectInput) => {
  const reason = (input.reason ?? '').trim()
  if (reason.length < 3) fail(400, 'A reason is required.', { reason: 'Write a reason (3+ characters).' })
  const view = recordView(r); if (view.locked && input.status !== 'LEAVE') fail(409, 'This student has approved leave for the day.')
  const me = ensureMe(); const s = sess(r.sessionId)!
  const from = r.status; const fromTime = r.checkInAt
  r.status = input.status
  if (input.time) { r.checkInAt = isoAt(s.date, input.time); r.lateByMin = input.status === 'LATE' ? Math.max(0, toMin(input.time) - toMin(hm(view.expectedStart))) : 0 }
  else if (!r.checkInAt && (input.status === 'PRESENT' || input.status === 'LATE')) { r.checkInAt = new Date().toISOString() }
  if (input.status === 'ABSENT' || input.status === 'LEAVE') { r.checkInAt = undefined; r.lateByMin = undefined }
  r.method = 'MANUAL'; r.markedBy = { name: me.name, kind: 'USER' }
  r.corrections.push({ at: new Date().toISOString(), by: { id: me.id, name: me.name }, from, to: input.status, fromTime, toTime: r.checkInAt, reason })
  r.events.push({ at: new Date().toISOString(), text: `${me.name} changed ${label(from)} → ${label(input.status)}`, tone: 'info' })
  audit('CORRECTION', `${person(r.userId)?.name} · ${cls(s.groupId)!.name}`, label(from), label(input.status), reason)
}
add('POST', '/attendance/records/:id/correct', ({ p, body }) => {
  const db = getDb(); let r = db.records.find((x) => x.id === Number(p[0]))
  if (!r && body.sessionId && body.userId) { r = { id: nextId(), sessionId: body.sessionId, userId: body.userId, status: null, corrections: [], events: [] }; db.records.push(r) }
  if (!r) fail(404, 'Record not found'); mustManageRecord(r!); applyCorrection(r!, body); save(); return recordView(r!)
})
add('POST', '/attendance/records/bulk-correct', ({ body }) => {
  const db = getDb(); const items: { userId: number; sessionId: number }[] = body.items ?? []
  if (String(body.reason ?? '').trim().length < 3) fail(400, 'A reason is required.', { reason: 'Write a reason (3+ characters).' })
  let n = 0
  for (const it of items) {
    let r = db.records.find((x) => x.sessionId === it.sessionId && x.userId === it.userId)
    if (!r) { r = { id: nextId(), sessionId: it.sessionId, userId: it.userId, status: null, corrections: [], events: [] }; db.records.push(r) }
    mustManageRecord(r); if (recordView(r).locked) continue
    if (r.status === body.status) continue
    applyCorrection(r, { status: body.status, reason: body.reason }); n++
  }
  save(); return { changed: n }
})

// ============ students ============
const studentsAll = () => getDb().people.filter((p) => p.role === 'MEMBER')
add('GET', '/students', ({ q }): Page<Student> => {
  const db = getDb(); let l = studentsAll()
  if (!isAdmin()) { const mine = new Set(myClasses().flatMap((c) => c.studentIds)); l = l.filter((p) => mine.has(p.id)) }
  const s = (q.get('search') ?? '').toLowerCase(); if (s) l = l.filter((p) => p.name.toLowerCase().includes(s) || p.code.toLowerCase().includes(s) || p.email.toLowerCase().includes(s))
  const c = num(q.get('classId')); if (c) l = l.filter((p) => cls(c)?.studentIds.includes(p.id))
  const d = num(q.get('departmentId')); if (d) l = l.filter((p) => db.classes.some((x) => x.departmentId === d && x.studentIds.includes(p.id)))
  const st = q.get('status'); if (st === 'ACTIVE') l = l.filter((p) => p.active); if (st === 'INACTIVE') l = l.filter((p) => !p.active)
  let v = l.map(studentView)
  const card = q.get('card'); if (card === 'REISSUED') v = v.filter((x) => x.card!.version > 1)
  if (q.get('customTiming') === '1') v = v.filter((x) => x.hasCustomTiming)
  if (q.get('below75') === '1') v = v.filter((x) => x.rate !== null && x.rate < 75)
  const [key, dir] = (q.get('sort') ?? 'name:asc').split(':'); const m = dir === 'desc' ? -1 : 1
  v.sort((a, b) => key === 'code' ? (a.code ?? '').localeCompare(b.code ?? '') * m : key === 'rate' ? ((a.rate ?? -1) - (b.rate ?? -1)) * m : key === 'lastSeen' ? ((a.lastCheckInAt ?? '').localeCompare(b.lastCheckInAt ?? '')) * m : a.name.localeCompare(b.name) * m)
  return page(v, q)
})
const saveStudent = (p: any, b: any, isNew: boolean) => {
  const db = getDb(); const f: Record<string, string> = {}
  const name = String(b.name ?? p.name ?? '').trim(); const code = String(b.code ?? p.code ?? '').trim(); const email = String(b.email ?? p.email ?? '').trim()
  if (name.length < 2) f.name = 'Enter a full name (2+ characters).'
  if (!code) f.code = 'Enter the roll number or ID.'
  else if (db.people.some((x) => x.id !== p.id && x.code.toLowerCase() === code.toLowerCase())) f.code = `${code} is already used by ${db.people.find((x) => x.code.toLowerCase() === code.toLowerCase())!.name}.`
  if (email && !/^\S+@\S+\.\S+$/.test(email)) f.email = 'Enter a valid email address.'
  if (Object.keys(f).length) fail(400, 'Check the highlighted fields.', f)
  Object.assign(p, { name, code, email: email || p.email || `${code.toLowerCase()}@student.example` })
  if (b.active !== undefined) p.active = !!b.active
  if (b.custom === null) p.custom = {}
  if (b.custom) { const e = validateTiming(b.custom); if (Object.keys(e).length) fail(400, 'Check the timing.', e as Record<string, string>); p.custom = b.custom }
  if (isNew) db.people.push(p)
  if (Array.isArray(b.classIds)) {
    for (const c of db.classes) if (!b.classIds.includes(c.id) && c.studentIds.includes(p.id)) c.studentIds = c.studentIds.filter((x) => x !== p.id)
    for (const id of b.classIds) enroll(db, p, id)
  }
}
add('POST', '/students', ({ body }) => {
  const p = { id: nextId(), name: '', code: '', email: '', role: 'MEMBER', active: true, token: 'mk_' + Math.random().toString(36).slice(2, 18), cardVersion: 1, cardIssuedAt: new Date().toISOString(), oldTokens: [], custom: {} }
  saveStudent(p, body, true); save(); return studentView(p as any)
})
add('PATCH', '/students/:id', ({ p, body }) => { const s = person(Number(p[0])); if (!s) fail(404, 'Student not found'); saveStudent(s, body, false); save(); return studentView(s!) })
add('POST', '/students/bulk', ({ body }) => {
  const ids: number[] = body.ids ?? []; const db = getDb()
  for (const id of ids) {
    const s = person(id); if (!s) continue
    if (body.action === 'ACTIVATE') s.active = true
    if (body.action === 'DEACTIVATE') s.active = false
    if (body.action === 'ASSIGN') enroll(db, s, body.classId)
    if (body.action === 'UNASSIGN') { const c = cls(body.classId); if (c) c.studentIds = c.studentIds.filter((x) => x !== id) }
    if (body.action === 'REISSUE') reissue(s)
  }
  save(); return { changed: ids.length }
})
const reissue = (s: ReturnType<typeof person> & {}) => {
  s.oldTokens.push(s.token); s.token = 'mk_' + Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 8); s.cardVersion++; s.cardIssuedAt = new Date().toISOString()
  audit('CARD_REISSUE', s.name, `Card v${s.cardVersion - 1}`, `Card v${s.cardVersion}`, 'Reissued by admin')
}
add('POST', '/members/:id/credential/reissue', ({ p }) => { if (!isAdmin()) fail(403, 'Only an admin can reissue cards.'); const s = person(Number(p[0])); if (!s) fail(404, 'Student not found'); reissue(s!); save(); return { version: s!.cardVersion } })
add('GET', '/members/qr', ({ q }) => (q.get('ids') ?? '').split(',').map(Number).filter(Boolean).map((id) => {
  const p = person(id)!; const db = getDb()
  return { id, name: p.name, code: p.code, orgName: db.org.name, svg: qrSvg(p.token), classes: db.classes.filter((c) => c.studentIds.includes(id)).map((c) => c.name).slice(0, 2).join(', ') }
}))

// ============ devices & audit ============
const deviceView = (d: ReturnType<typeof getDb>['devices'][number]): Device => ({ id: d.id, name: d.name, kind: d.kind, place: d.place, boundGroupId: d.boundGroupId, lastSeenAt: d.lastSeenAt, online: !d.revoked && !!d.lastSeenAt && Date.now() - new Date(d.lastSeenAt).getTime() < 10 * 60000, revoked: d.revoked })
add('GET', '/devices', () => getDb().devices.map(deviceView))
add('GET', '/devices/lookup', ({ q }) => { const d = getDb().devices.find((x) => x.key === q.get('key')); if (!d || d.revoked) fail(404, 'Device key not accepted.'); d!.lastSeenAt = new Date().toISOString(); return deviceView(d!) })
add('POST', '/devices', ({ body }) => {
  const f: Record<string, string> = {}; if (String(body.name ?? '').trim().length < 2) f.name = 'Enter a device name.'
  if (Object.keys(f).length) fail(400, 'Check the highlighted fields.', f)
  const key = 'dk_' + Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10)
  const d = { id: nextId(), name: body.name.trim(), kind: body.kind ?? 'KIOSK', place: body.place || undefined, boundGroupId: body.boundGroupId || undefined, key, lastSeenAt: undefined as string | undefined, revoked: false }
  getDb().devices.push(d); audit('DEVICE_CHANGE', d.name, undefined, 'Registered'); save(); return { device: deviceView(d), key }
})
add('POST', '/devices/:id/revoke', ({ p }) => { const d = getDb().devices.find((x) => x.id === Number(p[0])); if (!d) fail(404, 'Device not found'); d!.revoked = true; audit('DEVICE_CHANGE', d!.name, 'Active', 'Revoked'); save(); return deviceView(d!) })
add('GET', '/audit-log', ({ q }) => {
  let l = getDb().audit as unknown as AuditEntry[]
  const a = q.get('action'); if (a) l = l.filter((x) => x.action === a)
  const actorQ = (q.get('actor') ?? '').toLowerCase(); if (actorQ) l = l.filter((x) => x.actor.name.toLowerCase().includes(actorQ))
  const from = q.get('from'); if (from) l = l.filter((x) => x.at.slice(0, 10) >= from)
  const to = q.get('to'); if (to) l = l.filter((x) => x.at.slice(0, 10) <= to)
  return page(l, q)
})

// ============ dashboard ============
add('GET', '/dashboard/v2', (): DashboardV2 => {
  const db = getDb(); const ids = new Set(myClasses().map((c) => c.id)); const today = todayISO()
  const ss = db.sessions.filter((s) => s.date === today && ids.has(s.groupId) && s.status !== 'CANCELLED')
  const recs = db.records.filter((r) => ss.some((s) => s.id === r.sessionId))
  const n = (st: string) => recs.filter((r) => r.status === st).length
  const expected = ss.filter((s) => s.status !== 'SCHEDULED').reduce((a, s) => a + cls(s.groupId)!.studentIds.length, 0)
  const attention: DashboardV2['attention'] = []
  for (const s of ss) {
    const c = cls(s.groupId)!
    if (s.status === 'SCHEDULED' && Date.now() - new Date(s.startsAt).getTime() > 10 * 60000) attention.push({ kind: 'NOT_STARTED', text: `${c.name} has not started (was due ${hm(s.startsAt)})`, classId: c.id, sessionId: s.id })
    if (s.status === 'LIVE' && Date.now() > new Date(s.endsAt).getTime()) attention.push({ kind: 'LEFT_OPEN', text: `${c.name} is still open after its end time (${hm(s.endsAt)})`, classId: c.id, sessionId: s.id })
  }
  for (const c of db.classes.filter((x) => ids.has(x.id) && !x.archived)) { const v = classView(c); if (v.monthRate !== null && v.monthRate < c.rules.minPct) attention.push({ kind: 'LOW_RATE', text: `${c.name}: ${v.monthRate}% this month`, classId: c.id }) }
  const late = recs.filter((r) => r.status === 'LATE').sort((a, b) => b.lateByMin! - a.lateByMin!).slice(0, 10).map((r) => ({ student: ref(person(r.userId)!), className: cls(sess(r.sessionId)!.groupId)!.name, checkInAt: r.checkInAt!, lateByMin: r.lateByMin! }))
  const absent = recs.filter((r) => r.status === 'ABSENT').slice(0, 10).map((r) => ({ student: ref(person(r.userId)!), className: cls(sess(r.sessionId)!.groupId)!.name }))
  const dv = db.devices.filter((d) => !d.revoked).map(deviceView)
  const sorted = ss.sort((a, b) => a.startsAt.localeCompare(b.startsAt))
  return {
    summary: { present: n('PRESENT'), late: n('LATE'), absent: n('ABSENT'), leave: n('LEAVE'), notYet: Math.max(0, expected - recs.filter((r) => r.status).length), expected, rate: rateOf(recs) },
    roster: [], // mocks are off (real API); the v2 roster only comes from /dashboard/v2
    activeSessions: sorted.filter((s) => s.status === 'LIVE').map(sessionView), attention, lateToday: late, absentToday: absent,
    devices: { online: dv.filter((d) => d.online).length, offline: dv.filter((d) => !d.online).length, total: dv.length }, timeline: sorted.map(sessionView),
  }
})

// ============ reports ============
add('GET', '/reports/v2/:type', ({ p, q }) => {
  const type = p[0] as ReportType; const db = getDb(); const { from, to } = dayRange(q)
  const classIds = new Set(myClasses().map((c) => c.id))
  let sessions = db.sessions.filter((s) => s.status === 'ENDED' && s.date >= from && s.date <= to && classIds.has(s.groupId))
  const dep = num(q.get('departmentId')); if (dep) sessions = sessions.filter((s) => cls(s.groupId)?.departmentId === dep)
  const cid = num(q.get('classId')); if (cid) sessions = sessions.filter((s) => s.groupId === cid)
  const sid = num(q.get('studentId'))
  const sset = new Set(sessions.map((s) => s.id))
  let recs = db.records.filter((r) => sset.has(r.sessionId)); if (sid) recs = recs.filter((r) => r.userId === sid)
  const status = q.get('status'); const search = (q.get('search') ?? '').toLowerCase()
  const nm = (r: MRecord) => person(r.userId)!
  const rec_ = recs.filter((r) => !search || nm(r).name.toLowerCase().includes(search) || nm(r).code.toLowerCase().includes(search))
  const count = (l: MRecord[], st: string) => l.filter((r) => r.status === st).length
  if (type === 'overview') {
    const classes = [...new Set(sessions.map((s) => s.groupId))]
    const weeks = new Map<string, MRecord[]>()
    for (const r of recs) { const d = new Date(sess(r.sessionId)!.date + 'T00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); const k = d.toISOString().slice(5, 10); weeks.set(k, [...(weeks.get(k) ?? []), r]) }
    const out: OverviewReport = {
      cards: { avgRate: rateOf(recs), sessions: sessions.length, present: count(recs, 'PRESENT'), late: count(recs, 'LATE'), absent: count(recs, 'ABSENT'), leave: count(recs, 'LEAVE') },
      byClass: classes.map((id) => ({ classId: id, name: cls(id)!.name, rate: rateOf(recs.filter((r) => sess(r.sessionId)!.groupId === id)) })).sort((a, b) => (a.rate ?? 101) - (b.rate ?? 101)),
      byWeek: [...weeks.entries()].sort().map(([k, l]) => ({ label: `Week of ${k.slice(3)}/${k.slice(0, 2)}`, rate: rateOf(l) })),
    }
    return out
  }
  if (type === 'by-class') {
    const rows: ByClassRow[] = [...new Set(sessions.map((s) => s.groupId))].map((id) => {
      const c = cls(id)!; const rs = recs.filter((r) => sess(r.sessionId)!.groupId === id)
      const below = c.studentIds.filter((u) => { const x = rateOf(rs.filter((r) => r.userId === u)); return x !== null && x < c.rules.minPct }).length
      return { classId: id, name: c.name, department: db.departments.find((d) => d.id === c.departmentId)?.name, sessions: sessions.filter((s) => s.groupId === id).length, rate: rateOf(rs), late: count(rs, 'LATE'), absent: count(rs, 'ABSENT'), below75: below }
    })
    return rows.sort((a, b) => a.name.localeCompare(b.name))
  }
  if (type === 'by-student') {
    const ids = [...new Set(rec_.map((r) => r.userId))]
    const rows: ByStudentRow[] = ids.map((u) => {
      const rs = rec_.filter((r) => r.userId === u); const lates = rs.filter((r) => r.status === 'LATE')
      return { studentId: u, name: person(u)!.name, code: person(u)!.code, present: count(rs, 'PRESENT'), late: lates.length, absent: count(rs, 'ABSENT'), leave: count(rs, 'LEAVE'), rate: rateOf(rs), avgLateMin: lates.length ? Math.round(lates.reduce((a, r) => a + (r.lateByMin ?? 0), 0) / lates.length) : null }
    })
    return rows.filter((r) => !status || (status === 'ABSENT' ? r.absent > 0 : status === 'LATE' ? r.late > 0 : status === 'LEAVE' ? r.leave > 0 : r.present > 0)).sort((a, b) => (a.rate ?? 101) - (b.rate ?? 101))
  }
  if (type === 'late') {
    const rows: LateRow[] = rec_.filter((r) => r.status === 'LATE').map((r) => ({ recordId: r.id, student: ref(nm(r)), className: cls(sess(r.sessionId)!.groupId)!.name, date: sess(r.sessionId)!.date, checkInAt: r.checkInAt!, lateByMin: r.lateByMin ?? 0 }))
    return rows.sort((a, b) => b.lateByMin - a.lateByMin).slice(0, 300)
  }
  if (type === 'absent') {
    const byStudent = new Map<number, MRecord[]>()
    for (const r of rec_.filter((x) => x.status === 'ABSENT')) byStudent.set(r.userId, [...(byStudent.get(r.userId) ?? []), r])
    const rows: AbsentRow[] = [...byStudent.entries()].map(([u, rs]) => {
      const dates = rs.map((r) => sess(r.sessionId)!.date).sort()
      // consecutive = longest run of this student's class days that are all absent
      const all = db.records.filter((r) => r.userId === u && sset.has(r.sessionId)).sort((a, b) => sess(a.sessionId)!.startsAt.localeCompare(sess(b.sessionId)!.startsAt))
      let best = 0, run = 0; for (const r of all) { run = r.status === 'ABSENT' ? run + 1 : 0; best = Math.max(best, run) }
      return { student: ref(person(u)!), className: cls(sess(rs[0]!.sessionId)!.groupId)!.name, dates, consecutive: best }
    })
    return rows.sort((a, b) => b.consecutive - a.consecutive || b.dates.length - a.dates.length)
  }
  // leave
  const rows: LeaveRow[] = db.leaves.filter((l) => l.to >= from && l.from <= to).map((l) => ({ student: ref(person(l.userId)!), type: l.type, from: l.from, to: l.to, status: l.status }))
  const fromRecs = [...new Set(recs.filter((r) => r.status === 'LEAVE').map((r) => r.userId))].filter((u) => !rows.some((x) => x.student.id === u)).map((u) => { const ds = recs.filter((r) => r.userId === u && r.status === 'LEAVE').map((r) => sess(r.sessionId)!.date).sort(); return { student: ref(person(u)!), type: 'Casual', from: ds[0]!, to: ds[ds.length - 1]!, status: 'APPROVED' as const } })
  return [...rows, ...fromRecs]
})

// The monthly register (same shape as the real GET /reports/register), for one class and month
add('GET', '/reports/register-v2', ({ q }) => {
  const c = cls(num(q.get('classId')) ?? -1); if (!c) fail(404, 'Class not found'); mustManage(c!.id)
  const db = getDb(); const month = q.get('month') || todayISO().slice(0, 7)
  const [y, m] = month.split('-').map(Number); const n = new Date(y!, m!, 0).getDate()
  const wd = timingFor(c!.id).workingDays.value
  const letters = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
  const days = Array.from({ length: n }, (_, i) => ({ day: i + 1, weekday: letters[new Date(y!, m! - 1, i + 1).getDay()]! }))
  const sess_ = db.sessions.filter((s) => s.groupId === c!.id && s.status === 'ENDED' && s.date.startsWith(month))
  const members = c!.studentIds.map((uid) => {
    const p = person(uid)!
    const cells = days.map((d) => {
      const date = `${month}-${String(d.day).padStart(2, '0')}`
      const s = sess_.find((x) => x.date === date)
      const r = s ? db.records.find((x) => x.sessionId === s.id && x.userId === uid) : undefined
      return { status: (r?.status ?? null) as Status | null, off: !wd.includes(weekdayName(weekdayOf(date))) }
    })
    const cnt = (st: string) => cells.filter((x) => x.status === st).length
    const att = cnt('PRESENT') + cnt('LATE'), den = att + cnt('ABSENT')
    const percent = den ? Math.round((att / den) * 100) : null
    return { userId: uid, name: p.name, code: p.code, cells, summary: { present: cnt('PRESENT'), late: cnt('LATE'), absent: cnt('ABSENT'), leave: cnt('LEAVE'), percent }, short: percent !== null && percent < c!.rules.minPct }
  })
  return { group: { id: c!.id, name: c!.name }, month, shortBelow: c!.rules.minPct, days, members }
})

// ============ the matcher ============
export function matchMock(method: string, path: string): ((body: unknown) => Promise<unknown>) | null {
  const [clean, qs = ''] = path.split('?')
  const route = routes.find((r) => r.method === method && r.re.test(clean!))
  if (!route) return null
  return async (body) => {
    const delay = 250 + Math.random() * 350
    await new Promise((r) => setTimeout(r, delay))
    const q = new URLSearchParams(qs)
    if (q.get('fail') === '1') throw new ApiError(500, 'Simulated server error (?fail=1).')
    const m = route.re.exec(clean!)!
    return structuredClone(route.fn({ p: m.slice(1), q, body: body ?? {} }))
  }
}
export { effectiveTiming, layersFor, countsOf, enroll }
