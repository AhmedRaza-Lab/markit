// The in-browser "database" used while the backend for the new flow is not ready (plan section C2).
// It holds plain arrays, is saved to localStorage ("markit.mockdb.v1") so changes survive a reload, and is
// rebuilt each new day so "today" always has classes in it. Reset it with the "Demo data" chip in any page header.
import type { Status, TimingFields } from '../api/contracts'
import { buildSeed } from './seed'

export type MPerson = {
  id: number
  name: string
  code: string
  email: string
  role: 'ADMIN' | 'MANAGER' | 'MEMBER'
  active: boolean
  token: string // what the QR holds (the real backend stores only a hash)
  cardVersion: number
  cardIssuedAt: string
  oldTokens: string[] // revoked cards: scanning one gives REVOKED
  custom: TimingFields // person-level timing (ADR-006); empty object = none
  lastSeenIn?: string
}
export type MClass = {
  id: number; name: string; code?: string; departmentId?: number; parentId?: number; room?: string; archived: boolean
  teacherIds: number[]; studentIds: number[]; customTimings: Record<number, TimingFields>
  rules: { kiosk: boolean; reasonRequired: boolean; markAll: boolean; minPct: number }
}
export type MSlot = { id: number; groupId: number; weekday: 1 | 2 | 3 | 4 | 5 | 6 | 7; startTime: string; endTime: string; room?: string; validFrom?: string; validTo?: string }
export type MSession = { id: number; groupId: number; slotId?: number; date: string; startsAt: string; endsAt: string; status: 'SCHEDULED' | 'LIVE' | 'ENDED' | 'CANCELLED'; startedById?: number; isGate: boolean; cancelReason?: string }
export type MRecord = {
  id: number; sessionId: number; userId: number; status: Status | null; checkInAt?: string; lateByMin?: number
  markedBy?: { name: string; kind: 'USER' | 'DEVICE' | 'SYSTEM' }; method?: 'QR_SCAN' | 'KIOSK' | 'MANUAL' | 'AUTO_ABSENT' | 'LEAVE'
  corrections: { at: string; by: { id: number; name: string }; from: Status | null; to: Status; fromTime?: string; toTime?: string; reason: string }[]
  events: { at: string; text: string; tone: 'ok' | 'warn' | 'bad' | 'info' }[]
}
export type MDevice = { id: number; name: string; kind: 'KIOSK' | 'FIXED_SCANNER' | 'STAFF_PHONE'; place?: string; boundGroupId?: number; key: string; lastSeenAt?: string; revoked: boolean }
export type MAudit = { id: number; at: string; actor: { type: 'USER' | 'DEVICE' | 'SYSTEM'; name: string }; action: string; target: string; before?: string; after?: string; reason?: string }
export type MScan = { id: number; sessionId: number; userId: number; recordId: number; deviceId?: number; at: string; undone: boolean; undoToken: string }

export type MockDb = {
  day: string
  nextId: number
  org: { id: number; name: string; type: 'SCHOOL' | 'COLLEGE' | 'OFFICE' | 'OTHER'; timezone: string }
  departments: { id: number; name: string; archived: boolean }[]
  people: MPerson[]
  classes: MClass[]
  slots: MSlot[]
  sessions: MSession[]
  records: MRecord[]
  policies: Record<string, TimingFields> // "ORG:1", "DEPARTMENT:3", "GROUP:5", "SESSION:12"
  devices: MDevice[]
  audit: MAudit[]
  scans: MScan[]
  leaves: { id: number; userId: number; type: string; from: string; to: string; status: 'PENDING' | 'APPROVED' | 'REJECTED' }[]
}

const KEY = 'markit.mockdb.v1'
let db: MockDb | null = null

export const todayISO = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function getDb(): MockDb {
  if (db) return db
  try {
    const saved = localStorage.getItem(KEY)
    if (saved) {
      const parsed = JSON.parse(saved) as MockDb
      if (parsed.day === todayISO()) return (db = parsed)
    }
  } catch { /* a broken save is simply rebuilt */ }
  db = buildSeed()
  save()
  return db
}

let timer: ReturnType<typeof setTimeout> | undefined
export function save() {
  clearTimeout(timer)
  timer = setTimeout(() => {
    try { localStorage.setItem(KEY, JSON.stringify(db)) } catch { /* storage full: keep working in memory */ }
  }, 150)
}

export function resetDb() {
  localStorage.removeItem(KEY)
  db = null
  getDb()
}

export const nextId = () => {
  const d = getDb()
  return d.nextId++
}

// ---- the logged-in user, mapped into the mock world --------------------------------------------------
let me: { id: number; name: string; code: string | null; email: string | null; role: 'ADMIN' | 'MANAGER' | 'MEMBER' } | null = null
export function setMockUser(u: typeof me) {
  me = u
}
export const mockUser = () => me
