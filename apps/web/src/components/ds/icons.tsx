// Line icons copied from the v2 design (24 px grid, round caps, colour = current text colour).
// Use: <DsIcon name="today" /> ; size with className, e.g. "size-[18px]". `stroke` is 1.8 like the nav.
const PATHS = {
  dashboard: 'M3 11l9-8 9 8v10a1 1 0 01-1 1h-5v-7H9v7H4a1 1 0 01-1-1z',
  today: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 20h2M20 14h-2',
  classes: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  students: 'M16 20v-1a4 4 0 00-4-4H7a4 4 0 00-4 4v1M9.5 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM21 20v-1a4 4 0 00-3-3.9M16 4.1a3.5 3.5 0 010 6.8',
  teachers: 'M15 20v-1a4 4 0 00-4-4H6a4 4 0 00-4 4v1M8.5 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM16 11l2 2 4-4',
  calendar: 'M5 5h14a1 1 0 011 1v13a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1zM4 10h16M8 3v4M16 3v4',
  reports: 'M5 20V11M12 20V4M19 20v-6',
  leave: 'M21 3L3 11l7 3 3 7z',
  settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M6 14v6',
  signOut: 'M9 21H5a1 1 0 01-1-1V4a1 1 0 011-1h4M16 17l5-5-5-5M21 12H9',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  panel: 'M5 4h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1zM9.5 4v16',
} as const

export type DsIconName = keyof typeof PATHS

export function DsIcon({ name, className = 'size-5', stroke = 1.8 }: { name: DsIconName; className?: string; stroke?: number }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round"
      strokeLinejoin="round" className={`shrink-0 ${className}`} aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  )
}
