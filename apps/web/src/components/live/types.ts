// Shapes shared by the live-session parts (they match GET /sessions/:id/live and /sessions/:id/qr).
export type Status = 'PRESENT' | 'LATE' | 'ABSENT' | 'LEAVE'

export type Row = {
  userId: number
  name: string
  code: string | null
  status: Status | null // null = not checked in yet
  method: string | null
  checkedInAt: string | null
}

export type Snapshot = {
  session: { id: number; classCode: string; status: 'LIVE' | 'ENDED'; isGate: boolean; startsAt: string; endsAt: string | null }
  rows: Row[]
  counts: { total: number; present: number; late: number; absent: number; leave: number; notYet: number }
}

export type Qr = { svg: string; secondsLeft: number; classCode: string }

export const METHOD: Record<string, string> = { QR: 'QR scan', CODE: 'Class code', KIOSK: 'Kiosk', MANUAL: 'Manual' }

// "K7M2QX" → "K7M 2QX" (easier to read from the back of a room, ADR-012)
export const splitCode = (code: string) => `${code.slice(0, 3)} ${code.slice(3)}`
