// Types and small helpers for the monthly register (GET /reports/register).
// The four stat cards on the Reports page are computed here from the register itself; nothing is invented.
export type RegisterStatus = 'PRESENT' | 'LATE' | 'ABSENT' | 'LEAVE'

export type RegisterMember = {
  userId: number
  name: string
  code: string | null
  cells: { status: RegisterStatus | null; off: boolean }[] // one per day of the month
  summary: { present: number; late: number; absent: number; leave: number; percent: number | null }
  short: boolean
}

export type Register = {
  group: { id: number; name: string }
  month: string // "2026-11"
  shortBelow: number // 75
  days: { day: number; weekday: string }[]
  members: RegisterMember[]
}

// Letter + tint per status (colour-blind safe: the letter is always there)
export const CELL: Record<RegisterStatus, { letter: string; label: string; cls: string }> = {
  PRESENT: { letter: 'P', label: 'Present', cls: 'bg-present-subtle text-present-ink' },
  ABSENT: { letter: 'A', label: 'Absent', cls: 'bg-danger-subtle text-danger-ink' },
  LATE: { letter: 'L', label: 'Late', cls: 'bg-warning-subtle text-warning-ink' },
  LEAVE: { letter: 'Lv', label: 'On leave', cls: 'bg-leave-subtle text-leave-ink' },
}

// "2026-11" -> "November 2026"
export function monthLabel(month: string, style: 'long' | 'short' = 'long') {
  const [y, m] = month.split('-').map(Number)
  return new Date(y!, m! - 1, 1).toLocaleDateString('en-GB', { month: style, year: 'numeric' })
}

// Indexes of the days on which at least one person has a result (= days with sessions)
export function sessionDayIndexes(data: Register) {
  return data.days.map((_, i) => i).filter((i) => data.members.some((m) => m.cells[i]?.status))
}

// Numbers for the four stat cards
export function registerStats(data: Register) {
  const withPercent = data.members.filter((m) => m.summary.percent !== null)
  const average = withPercent.length
    ? withPercent.reduce((sum, m) => sum + m.summary.percent!, 0) / withPercent.length
    : null
  const days = sessionDayIndexes(data)
  return {
    average, // mean of everyone's %, or null when nobody has a counted day
    sessionDays: days.length,
    firstDay: days.length ? data.days[days[0]!]!.day : null,
    lastDay: days.length ? data.days[days[days.length - 1]!]!.day : null,
    short: data.members.filter((m) => m.short).length,
    perfect: withPercent.filter((m) => m.summary.absent === 0 && m.summary.late === 0).length,
  }
}
