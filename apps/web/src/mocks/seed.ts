// Builds the demo data: 1 college, 2 departments, 9 classes (one with sections), 4 teachers, 120 students,
// weekly schedules, 4 weeks of ended sessions with attendance, and a "today" that always has classes in it
// (one ended, one live, a few coming up) no matter what time you open the app.
// Names and IDs look real on purpose, but they are demo data: the app shows a "Demo data" chip while mocks are on.
import type { MClass, MockDb, MPerson, MRecord, MSession, MSlot } from './db'
import { toMin } from './timing'

// Small seeded random generator, so the same day always builds the same data.
function rng(seed: number) {
  let a = seed
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const pad = (n: number) => String(n).padStart(2, '0')
export const dateISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const hhmm = (min: number) => `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`
export const isoAt = (date: string, time: string) => {
  const [y, m, d] = date.split('-').map(Number)
  const [h, mi] = time.split(':').map(Number)
  return new Date(y!, m! - 1, d!, h!, mi!).toISOString()
}
// 1 = Monday ... 7 = Sunday
export const weekdayOf = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  const w = new Date(y!, m! - 1, d!).getDay()
  return (w === 0 ? 7 : w) as 1 | 2 | 3 | 4 | 5 | 6 | 7
}

const FIRST = ['Ali', 'Ayesha', 'Hassan', 'Fatima', 'Usman', 'Zainab', 'Bilal', 'Hira', 'Omar', 'Maryam', 'Hamza', 'Sana', 'Danish', 'Noor', 'Talha', 'Iqra', 'Saad', 'Areeba', 'Faizan', 'Mahnoor', 'Rayyan', 'Laiba', 'Shahzaib', 'Anum', 'Junaid', 'Kinza', 'Waleed', 'Rabia', 'Adeel', 'Sadia']
const LAST = ['Raza', 'Khan', 'Malik', 'Siddiqui', 'Javed', 'Ahmed', 'Sheikh', 'Qureshi', 'Butt', 'Mirza', 'Ansari', 'Chaudhry', 'Hussain', 'Farooq', 'Iqbal', 'Rashid']

const TEACHERS = ['Prof. Imran Shah', 'Dr. Sana Malik', 'Prof. Bilal Ahmed', 'Ms. Hira Qureshi']
const CLASSES: { name: string; code: string; dept: 1 | 2; room: string; parent?: string }[] = [
  { name: 'BSCS 5th', code: 'CS-5', dept: 1, room: '—' },
  { name: 'BSCS 5th – A', code: 'DS-204', dept: 1, room: 'Room 204', parent: 'BSCS 5th' },
  { name: 'BSCS 5th – B', code: 'DS-205', dept: 1, room: 'Room 205', parent: 'BSCS 5th' },
  { name: 'BSCS 3rd – A', code: 'DB-112', dept: 1, room: 'Room 112', },
  { name: 'BBA 1st – A', code: 'MG-301', dept: 2, room: 'Room 301' },
  { name: 'BBA 3rd – A', code: 'MG-302', dept: 2, room: 'Room 302' },
  { name: 'Mathematics Foundation', code: 'MT-101', dept: 1, room: 'Hall 1' },
  { name: 'English Communication', code: 'EN-110', dept: 2, room: 'Hall 2' },
  { name: 'Statistics', code: 'ST-220', dept: 2, room: 'Room 220' },
]

const token = (r: () => number) => 'mk_' + Array.from({ length: 16 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(r() * 31)]).join('')

export function buildSeed(): MockDb {
  const today = dateISO(new Date())
  const r = rng(Number(today.replace(/-/g, '')))
  let id = 1000
  const db: MockDb = {
    day: today, nextId: 0,
    org: { id: 1, name: 'Al-Noor College of Science', type: 'COLLEGE', timezone: 'Asia/Karachi' },
    departments: [{ id: 1, name: 'Computer Science', archived: false }, { id: 2, name: 'Business Administration', archived: false }],
    people: [], classes: [], slots: [], sessions: [], records: [],
    policies: {
      'ORG:1': { startTime: '09:00', endTime: '17:00', opensBeforeMin: 15, graceMin: 5, lateCutoffMin: 30, afterCutoff: 'LATE', closesAfterEndMin: 0, workingDays: ['MON', 'TUE', 'WED', 'THU', 'FRI'] },
      'DEPARTMENT:1': { graceMin: 10, lateCutoffMin: 30 },
      'DEPARTMENT:2': { graceMin: 5, lateCutoffMin: 20, afterCutoff: 'ABSENT' },
    },
    devices: [], audit: [], scans: [], leaves: [],
  }

  // People
  TEACHERS.forEach((name, i) => {
    db.people.push({ id: id++, name, code: `T-00${i + 1}`, email: `${name.toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '')}@alnoor.example`, role: 'MANAGER', active: true, token: token(r), cardVersion: 1, cardIssuedAt: isoAt('2026-08-20', '10:00'), oldTokens: [], custom: {} })
  })
  const students: MPerson[] = []
  for (let i = 0; i < 120; i++) {
    const cs = i < 70
    const name = `${FIRST[i % FIRST.length]} ${LAST[(i * 7 + Math.floor(i / FIRST.length) * 3) % LAST.length]}`
    const p: MPerson = {
      id: id++, name, code: `${cs ? 'BSCS-21' : 'BBA-22'}-${pad(cs ? i + 1 : i - 69)}`.replace(/-(\d)$/, '-0$1'),
      email: `${name.toLowerCase().replace(/\s+/g, '.')}@student.alnoor.example`, role: 'MEMBER', active: i !== 17, token: token(r),
      cardVersion: i % 23 === 0 ? 2 : 1, cardIssuedAt: isoAt(i % 23 === 0 ? '2026-11-12' : '2026-08-25', '09:30'),
      oldTokens: i % 23 === 0 ? [token(r)] : [], custom: i % 29 === 0 ? { startTime: '10:00', graceMin: 15 } : {},
    }
    students.push(p); db.people.push(p)
  }

  // Classes, enrollments, schedules
  const idByName: Record<string, number> = {}
  CLASSES.forEach((c, i) => {
    const cls: MClass = {
      id: i + 1, name: c.name, code: c.code, departmentId: c.dept, room: c.room === '—' ? undefined : c.room, archived: false,
      parentId: c.parent ? idByName[c.parent] : undefined, teacherIds: [db.people[i % 4]!.id], studentIds: [], customTimings: {},
      rules: { kiosk: true, reasonRequired: true, markAll: true, minPct: 75 },
    }
    if (i % 3 === 1) cls.teacherIds.push(db.people[(i + 1) % 4]!.id)
    idByName[c.name] = cls.id
    db.classes.push(cls)
  })
  const home = (_s: MPerson, i: number) => (i < 70 ? [2, 3, 4][i % 3]! : [5, 6, 9][i % 3]!) // class ids: 2 BSCS 5A, 3 BSCS 5B, 4 BSCS 3A, 5 BBA 1A, 6 BBA 3A, 9 Statistics
  students.forEach((s, i) => {
    const cl = db.classes.find((c) => c.id === home(s, i))!
    cl.studentIds.push(s.id)
    if (i % 3 === 0) db.classes.find((c) => c.id === (i < 70 ? 7 : 8))!.studentIds.push(s.id) // electives
  })
  for (const c of db.classes) if (c.id === 1) c.studentIds = [] // the parent class only groups sections
  db.classes[0]!.customTimings = {}
  students.filter((s) => Object.keys(s.custom).length).forEach((s) => {
    const cl = db.classes.find((c) => c.studentIds.includes(s.id))
    if (cl) cl.customTimings[s.id] = s.custom
  })

  // Fixed weekly slots: Mon/Wed and Tue/Thu, 09:00 / 10:30 / 12:00 / 14:00 by class
  let slotId = 1
  const times: [string, string][] = [['09:00', '10:00'], ['10:30', '11:30'], ['12:00', '13:00'], ['14:00', '15:00']]
  db.classes.filter((c) => c.id !== 1).forEach((c, i) => {
    const [st, en] = times[i % 4]!
    const days: (1 | 2 | 3 | 4 | 5)[] = i % 2 === 0 ? [1, 3] : [2, 4]
    for (const w of [...days, 5] as (1 | 2 | 3 | 4 | 5)[]) {
      if (w === 5 && i % 3 !== 0) continue
      db.slots.push({ id: slotId++, groupId: c.id, weekday: w, startTime: st, endTime: en, room: c.room })
    }
  })

  // Today: make sure every real class meets today, with times around "now" (one ended, one live, rest upcoming)
  const now = new Date()
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const todayW = weekdayOf(today)
  const teaching = db.classes.filter((c) => c.id !== 1)
  teaching.forEach((c, i) => {
    db.slots = db.slots.filter((s) => !(s.groupId === c.id && s.weekday === todayW))
    // spread around "now" (one class is already running), kept inside the day even at midnight
    const startMin = Math.min(23 * 60 - 45, Math.max(i * 5, Math.round((nowMin + (i - 2) * 50) / 5) * 5 - (i === 2 ? 12 : 0)))
    db.slots.push({ id: slotId++, groupId: c.id, weekday: todayW, startTime: hhmm(startMin), endTime: hhmm(startMin + 45), room: c.room })
  })

  // Past 28 days: ended sessions with attendance. Today: sessions from the slots above.
  let sessionId = 1
  let recordId = 1
  const made = (c: MClass, slot: MSlot, date: string, status: MSession['status']): MSession => {
    const s: MSession = { id: sessionId++, groupId: c.id, slotId: slot.id, date, startsAt: isoAt(date, slot.startTime), endsAt: isoAt(date, slot.endTime), status, startedById: c.teacherIds[0], isGate: false }
    db.sessions.push(s)
    return s
  }
  for (let back = 28; back >= 0; back--) {
    const d = new Date(now); d.setDate(d.getDate() - back)
    const date = dateISO(d)
    const w = weekdayOf(date)
    for (const slot of db.slots.filter((x) => x.weekday === w)) {
      const c = db.classes.find((x) => x.id === slot.groupId)!
      if (back === 0) {
        const start = toMin(slot.startTime), end = toMin(slot.endTime)
        const status: MSession['status'] = nowMin >= end ? 'ENDED' : 'SCHEDULED'
        const s = made(c, slot, date, status)
        if (status === 'ENDED') db.records.push(...makeRecords(s, c, db, r, () => recordId++, true))
        // the class that is in progress right now is already LIVE with half the room scanned in
        if (status === 'SCHEDULED' && nowMin >= start) {
          s.status = 'LIVE'
          db.records.push(...makeRecords(s, c, db, r, () => recordId++, false, 0.55))
        }
      } else if (w <= 6) {
        const s = made(c, slot, date, 'ENDED')
        if (back % 11 === 5 && c.id === 6) { s.status = 'CANCELLED'; s.cancelReason = 'Teacher on leave'; continue }
        db.records.push(...makeRecords(s, c, db, r, () => recordId++, true))
      }
    }
  }

  // Devices
  db.devices.push(
    { id: 1, name: 'Main gate kiosk', kind: 'KIOSK', place: 'Main gate', key: 'dk_demo_main_gate_2026', lastSeenAt: new Date(now.getTime() - 2 * 60000).toISOString(), revoked: false },
    { id: 2, name: 'Library entrance', kind: 'FIXED_SCANNER', place: 'Library', key: 'dk_demo_library_2026', lastSeenAt: new Date(now.getTime() - 3 * 3600000).toISOString(), revoked: false },
    { id: 3, name: 'Old front desk', kind: 'KIOSK', place: 'Front desk', key: 'dk_demo_old_2025', lastSeenAt: '2026-10-02T08:10:00.000Z', revoked: true },
  )
  db.audit.push({ id: 1, at: new Date(now.getTime() - 26 * 3600000).toISOString(), actor: { type: 'USER', name: TEACHERS[0]! }, action: 'CORRECTION', target: `${students[3]!.name} · BSCS 5th – A`, before: 'Absent', after: 'Present', reason: 'Arrived late after the scan window' })
  db.audit.push({ id: 2, at: new Date(now.getTime() - 50 * 3600000).toISOString(), actor: { type: 'USER', name: 'Admin' }, action: 'CARD_REISSUE', target: students[0]!.name, before: 'Card v1', after: 'Card v2', reason: 'Lost card' })
  db.nextId = Math.max(id, sessionId, recordId, 10) + 1000
  return db
}

// One record per enrolled student. `ended` marks the rest absent; `fill` < 1 leaves some "not yet" (a live class).
export function makeRecords(s: MSession, c: MClass, db: MockDb, r: () => number, newId: () => number, ended: boolean, fill = 1, only?: number[]): MRecord[] {
  const teacher = db.people.find((p) => p.id === c.teacherIds[0])
  const by = { name: teacher?.name ?? 'Teacher', kind: 'USER' as const }
  const out: MRecord[] = []
  for (const uid of c.studentIds) {
    if (only && !only.includes(uid)) continue
    const p = db.people.find((x) => x.id === uid)
    if (!p || !p.active) continue
    const rec: MRecord = { id: newId(), sessionId: s.id, userId: uid, status: null, corrections: [], events: [] }
    const roll = r()
    if (r() > fill) { out.push(rec); continue } // not scanned yet (live class)
    const start = new Date(s.startsAt).getTime()
    if (roll < 0.78) { const m = Math.floor(r() * 9) - 6; set(rec, 'PRESENT', start + m * 60000, 0, r() < 0.15 ? 'KIOSK' : 'QR_SCAN', by) }
    else if (roll < 0.9) { const m = 6 + Math.floor(r() * 24); set(rec, 'LATE', start + m * 60000, m, 'QR_SCAN', by) }
    else if (roll < 0.97) { if (ended) { rec.status = 'ABSENT'; rec.method = 'AUTO_ABSENT'; rec.markedBy = { name: 'MarkIt', kind: 'SYSTEM' }; rec.events.push({ at: s.endsAt, text: 'Marked Absent when the session ended', tone: 'bad' }) } }
    else { rec.status = 'LEAVE'; rec.method = 'LEAVE'; rec.markedBy = { name: 'Approved leave', kind: 'SYSTEM' }; rec.events.push({ at: s.startsAt, text: 'Approved leave covers this day', tone: 'info' }) }
    out.push(rec)
  }
  return out
}

function set(rec: MRecord, status: 'PRESENT' | 'LATE', at: number, lateBy: number, method: 'QR_SCAN' | 'KIOSK', by: { name: string; kind: 'USER' }) {
  rec.status = status
  rec.checkInAt = new Date(at).toISOString()
  rec.lateByMin = lateBy
  rec.method = method
  rec.markedBy = method === 'KIOSK' ? { name: 'Main gate kiosk', kind: 'DEVICE' } : by
  rec.events.push({ at: rec.checkInAt, text: `Scanned ${status === 'LATE' ? `· late by ${lateBy} min` : '· on time'}`, tone: status === 'LATE' ? 'warn' : 'ok' })
}
