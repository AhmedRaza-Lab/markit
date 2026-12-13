// ALL request/response types for the scan-flow screens in one file (plan section F).
// Screens and the mock layer both import from here, so the shapes cannot drift apart.
// The backend will be built to the same shapes (docs/02 Tech/API Endpoints.md, Data Model.md).
// Times are ISO strings. Ids are numbers. "undefined" in a timing field means "inherit from the level above".

export type Role = 'ADMIN' | 'MANAGER' | 'MEMBER'
export type Status = 'PRESENT' | 'LATE' | 'ABSENT' | 'LEAVE'
export type Method = 'QR_SCAN' | 'KIOSK' | 'MANUAL' | 'AUTO_ABSENT' | 'LEAVE'
export type ScanResult = 'ACCEPTED' | 'DUPLICATE' | 'WRONG_CLASS' | 'NO_SESSION' | 'TOO_EARLY' | 'CLOSED' | 'UNKNOWN' | 'REVOKED' | 'INACTIVE'
export type Source = 'PERSON' | 'SESSION' | 'SCHEDULE' | 'GROUP' | 'DEPARTMENT' | 'CAMPUS' | 'ORG'
export type SessionStatus = 'SCHEDULED' | 'LIVE' | 'ENDED' | 'CANCELLED'

export type Page<T> = { items: T[]; page: number; pageSize: number; total: number }

export type PersonRef = { id: number; name: string; code?: string }

export type Org = { id: number; name: string; type: 'SCHOOL' | 'COLLEGE' | 'OFFICE' | 'OTHER'; timezone: string }
export type Department = { id: number; name: string; classCount: number; archived: boolean }

export type ClassGroup = {
  id: number
  name: string
  code?: string // display label like DS-204, never a secret
  departmentId?: number
  departmentName?: string
  parentId?: number
  room?: string
  teachers: PersonRef[]
  studentCount: number
  archived: boolean
  today?: { sessionId?: number; status: SessionStatus | 'NONE'; startsAt?: string; endsAt?: string }
  monthRate: number | null
  timingShort: string
  needsAttention?: string[]
  rules: ClassRules
}
export type ClassRules = { kiosk: boolean; reasonRequired: boolean; markAll: boolean; minPct: number }

export type Student = PersonRef & {
  email?: string
  active: boolean
  classes: { id: number; name: string }[]
  rate: number | null
  lastCheckInAt?: string
  card: { version: number; issuedAt: string; revoked: boolean } | null
  hasCustomTiming: boolean
  custom?: TimingFields // their own timing in every class (empty when only a class sets one)
}

export type Teacher = PersonRef & { email?: string; active: boolean; classes: { id: number; name: string }[] }

export type EnrollmentRow = { user: PersonRef; role: 'MEMBER' | 'MANAGER'; active: boolean; hasCustomTiming: boolean; rate: number | null }

// ---- Timing -------------------------------------------------------------------------------------------
export type Weekday = 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT' | 'SUN'
export const WEEKDAYS: Weekday[] = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']

export type TimingFields = {
  startTime?: string // "09:00"
  endTime?: string
  opensBeforeMin?: number
  graceMin?: number
  lateCutoffMin?: number
  afterCutoff?: 'LATE' | 'ABSENT'
  closesAfterEndMin?: number
  workingDays?: Weekday[]
}
export type TimingKey = keyof TimingFields
export type TimingPolicy = { scopeType: Source; scopeId: number; fields: TimingFields }
export type Effective<V> = { value: V; source: Source; sourceName: string }
export type EffectiveTiming = {
  startTime: Effective<string>
  endTime: Effective<string>
  opensBeforeMin: Effective<number>
  graceMin: Effective<number>
  lateCutoffMin: Effective<number>
  afterCutoff: Effective<'LATE' | 'ABSENT'>
  closesAfterEndMin: Effective<number>
  workingDays: Effective<Weekday[]>
  expectedMinutes: number
}

export type ScheduleSlot = { id: number; groupId: number; weekday: 1 | 2 | 3 | 4 | 5 | 6 | 7; startTime: string; endTime: string; room?: string; validFrom?: string; validTo?: string }

// ---- Sessions and attendance --------------------------------------------------------------------------
export type SessionCounts = { expected: number; present: number; late: number; absent: number; leave: number; notYet: number }
export type Session = {
  id: number
  groupId: number
  groupName: string
  scheduleSlotId?: number
  date: string // 2026-11-29
  startsAt: string
  endsAt: string
  status: SessionStatus
  startedBy?: PersonRef
  isGate: boolean
  room?: string
  teachers: PersonRef[]
  timing: EffectiveTiming
  counts: SessionCounts
  cancelReason?: string
}

export type Correction = { at: string; by: PersonRef; from: Status | null; to: Status; fromTime?: string; toTime?: string; reason: string }
export type RecordEvent = { at: string; text: string; tone: 'ok' | 'warn' | 'bad' | 'info' }
export type AttendanceRecord = {
  id: number
  sessionId: number
  student: PersonRef
  status: Status | null // null = not marked yet
  checkInAt?: string
  lateByMin?: number
  expectedStart: string
  expectedEnd: string
  expectedMinutes: number
  workedMinutes: null // V2: needs check-out
  markedBy?: { name: string; kind: 'USER' | 'DEVICE' | 'SYSTEM' }
  method?: Method
  corrections: Correction[]
  events: RecordEvent[]
  leaveId?: number
  locked: boolean // approved leave
}

export type ScanRequest = { token: string; byCode?: boolean; sessionId?: number; clientEventId: string; scannedAt?: string; deviceKey?: string }
export type ScanResponse = {
  result: ScanResult
  student?: PersonRef
  status?: Status
  checkInAt?: string
  lateByMin?: number
  firstScanAt?: string
  session?: { id: number; groupName: string }
  message: string
  scanEventId?: number
  undoToken?: string
}

export type DemoCard = { label: string; token: string; hint: string }
export type MyQr = { svg: string; token: string; version: number; issuedAt: string; name: string; code: string; orgName: string; classes: string[]; revoked: boolean }
export type MemberToday = {
  classes: { session: Session; record?: AttendanceRecord; timing: EffectiveTiming }[]
  month: { present: number; late: number; absent: number; leave: number; percent: number | null }
}

export type Device = { id: number; name: string; kind: 'KIOSK' | 'FIXED_SCANNER' | 'STAFF_PHONE'; place?: string; boundGroupId?: number; lastSeenAt?: string; online: boolean; revoked: boolean }
export type AuditAction = 'CORRECTION' | 'KIOSK_UNDO' | 'CARD_REISSUE' | 'TIMING_CHANGE' | 'DEVICE_CHANGE' | 'ENROLLMENT_CHANGE' | 'SESSION_CANCEL' | 'SESSION_AUTO_END'
export type AuditEntry = { id: number; at: string; actor: { type: 'USER' | 'DEVICE' | 'SYSTEM'; name: string }; action: AuditAction; target: string; before?: string; after?: string; reason?: string }

// ---- Reports and dashboard ---------------------------------------------------------------------------
export type ReportFilters = { from: string; to: string; departmentId?: number; classId?: number; studentId?: number; status?: Status }
export type OverviewReport = {
  cards: { avgRate: number | null; sessions: number; present: number; late: number; absent: number; leave: number }
  byClass: { classId: number; name: string; rate: number | null }[]
  byWeek: { label: string; rate: number | null }[]
}
export type ByClassRow = { classId: number; name: string; department?: string; sessions: number; rate: number | null; late: number; absent: number; below75: number }
export type ByStudentRow = { studentId: number; name: string; code?: string; present: number; late: number; absent: number; leave: number; rate: number | null; avgLateMin: number | null }
export type LateRow = { recordId: number; student: PersonRef; className: string; date: string; checkInAt: string; lateByMin: number }
export type AbsentRow = { student: PersonRef; className: string; dates: string[]; consecutive: number }
export type LeaveRow = { student: PersonRef; type: string; from: string; to: string; status: 'PENDING' | 'APPROVED' | 'REJECTED' }
export type ReportMap = {
  overview: OverviewReport
  'by-class': ByClassRow[]
  'by-student': ByStudentRow[]
  late: LateRow[]
  absent: AbsentRow[]
  leave: LeaveRow[]
}
export type ReportType = keyof ReportMap

export type DashboardV2 = {
  summary: { present: number; late: number; absent: number; leave: number; notYet: number; expected: number; rate: number | null }
  roster: RosterLine[] // today, one line per (started session, person); late first (max 500)
  activeSessions: Session[]
  attention: { kind: 'NOT_STARTED' | 'LOW_RATE' | 'LEFT_OPEN'; text: string; classId: number; sessionId?: number }[]
  lateToday: { student: PersonRef; className: string; checkInAt: string; lateByMin: number }[]
  absentToday: { student: PersonRef; className: string }[]
  devices: { online: number; offline: number; total: number }
  timeline: Session[] // today's sessions in time order (teacher "My day")
}

// What a request needs to send to create / change things
export type ClassInput = { name: string; code?: string; departmentId?: number; room?: string; parentId?: number | null; teacherIds: number[] }
export type CorrectInput = { status: Status; time?: string; reason: string }
export type StartSessionInput = { groupId: number; scheduleSlotId?: number; override?: TimingFields }

// Dashboard v2: one person in today's roster, and the daily rate for the trend chart
export type RosterStatus = 'PRESENT' | 'LATE' | 'ABSENT' | 'LEAVE' | 'NOT_YET'
export type RosterLine = { key: string; student: PersonRef; className: string; sessionId: number; status: RosterStatus; checkInAt?: string; lateByMin?: number }
export type DashboardTrend = { today: string; target: number; average: number | null; points: { date: string; rate: number | null }[] }
