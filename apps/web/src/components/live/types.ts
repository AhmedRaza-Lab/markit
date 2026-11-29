// Shapes shared by the live-session parts (the roster rows on the live session screen).
export type Status = 'PRESENT' | 'LATE' | 'ABSENT' | 'LEAVE'

export type Row = {
  userId: number
  name: string
  code: string | null
  status: Status | null // null = not checked in yet
  method: string | null
  checkedInAt: string | null
  lateByMin?: number | null
  locked?: boolean // approved leave: the row cannot be changed here
}

export const METHOD: Record<string, string> = { QR_SCAN: 'QR scan', KIOSK: 'Kiosk', MANUAL: 'Manual', AUTO_ABSENT: 'Auto-absent', LEAVE: 'Leave' }
