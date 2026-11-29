// Small text helpers for times, dates and durations, so every screen writes them the same way.
export const timeOf = (iso?: string | null) => (iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }) : '—')
export const dateLong = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00` : iso).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })
export const dateShort = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00` : iso).toLocaleDateString([], { day: 'numeric', month: 'short' })
export const rangeText = (from: string, to: string) => (from === to ? dateShort(from) : `${dateShort(from)} – ${dateShort(to)}`)
export const hoursText = (min: number) => `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} m` : ''}`
export const pct = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `${n}%`)
export const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const addDays = (iso: string, n: number) => { const d = new Date(`${iso}T00:00`); d.setDate(d.getDate() + n); return isoDay(d) }
export const METHOD_TEXT: Record<string, string> = { QR_SCAN: 'QR scan', KIOSK: 'Kiosk', MANUAL: 'Manual', AUTO_ABSENT: 'Auto-absent', LEAVE: 'Leave' }
export const STATUS_TEXT: Record<string, string> = { PRESENT: 'Present', LATE: 'Late', ABSENT: 'Absent', LEAVE: 'Leave' }
export const DAY_LABEL: Record<string, string> = { MON: 'Mon', TUE: 'Tue', WED: 'Wed', THU: 'Thu', FRI: 'Fri', SAT: 'Sat', SUN: 'Sun' }
export const WEEKDAY_NAME = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
export const greetingFor = (name: string) => {
  const h = new Date().getHours()
  return `${h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'}, ${name.split(' ')[0]}`
}
