// Line icons in the Figma style (20 px, 1.67 stroke, round caps). Colour follows the text colour (currentColor).
// Use: <Icon name="search" /> ; size with className, e.g. "size-4".
const PATHS = {
  search: 'M9 15.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM17.5 17.5l-3.9-3.9',
  check: 'M4.5 10.5l3.5 3.5 7.5-8',
  x: 'M5 5l10 10M15 5L5 15',
  plus: 'M10 4.5v11M4.5 10h11',
  alert: 'M10 17.5a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15ZM10 6.5v4M10 13.5h.01',
  info: 'M10 17.5a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15ZM10 9.5v4M10 6.5h.01',
  refresh: 'M16.5 10a6.5 6.5 0 0 1-11.6 4M3.5 10A6.5 6.5 0 0 1 15.1 6M15.5 2.5v3.8h-3.8M4.5 17.5v-3.8h3.8',
  users: 'M13.3 17.5v-1.7a3.3 3.3 0 0 0-3.3-3.3H5a3.3 3.3 0 0 0-3.3 3.3v1.7M7.5 9.2a3.3 3.3 0 1 0 0-6.7 3.3 3.3 0 0 0 0 6.7ZM18.3 17.5v-1.7a3.3 3.3 0 0 0-2.5-3.2M13.3 2.6a3.3 3.3 0 0 1 0 6.5',
  clock: 'M10 17.5a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15ZM10 6v4l2.5 1.5',
  calendar: 'M4 4.5h12a1 1 0 0 1 1 1V16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5.5a1 1 0 0 1 1-1ZM13.5 2.5v4M6.5 2.5v4M3 8.5h14',
  chart: 'M3 17h14M5.5 14V9M10 14V5M14.5 14v-3',
  inbox: 'M17.5 10h-4.2l-1.6 2.5H8.3L6.7 10H2.5M4.6 4.3 2.5 10v5a1.7 1.7 0 0 0 1.7 1.7h11.6a1.7 1.7 0 0 0 1.7-1.7v-5l-2.1-5.7a1.7 1.7 0 0 0-1.5-.8H6.1a1.7 1.7 0 0 0-1.5.8Z',
  trendUp: 'M2.5 14.5l5-5 3.3 3.3 6.7-6.6M12.5 6.2h5v5',
  trendDown: 'M2.5 5.5l5 5 3.3-3.3 6.7 6.6M12.5 13.8h5v-5',
  chevronRight: 'M7.5 15l5-5-5-5',
  chevronLeft: 'M12.5 15l-5-5 5-5',
  user: 'M16.7 17.5v-1.7a3.3 3.3 0 0 0-3.4-3.3H6.7a3.3 3.3 0 0 0-3.4 3.3v1.7M10 9.2a3.3 3.3 0 1 0 0-6.7 3.3 3.3 0 0 0 0 6.7Z',
  menu: 'M3 5h14M3 10h14M3 15h14',
  camera: 'M17.5 15a1.7 1.7 0 0 1-1.7 1.7H4.2A1.7 1.7 0 0 1 2.5 15V7.5a1.7 1.7 0 0 1 1.7-1.7h2.5L8.3 3.3h3.4l1.6 2.5h2.5a1.7 1.7 0 0 1 1.7 1.7ZM10 13.8a2.9 2.9 0 1 0 0-5.8 2.9 2.9 0 0 0 0 5.8Z',
  minus: 'M5 10h10',
  send: 'M17.5 2.5 9.2 10.8M17.5 2.5l-5.3 15-3-6.7-6.7-3Z',
  more:'M10 10.8a.8.8 0 1 0 0-1.6.8.8 0 0 0 0 1.6ZM15.8 10.8a.8.8 0 1 0 0-1.6.8.8 0 0 0 0 1.6ZM4.2 10.8a.8.8 0 1 0 0-1.6.8.8 0 0 0 0 1.6Z',
} as const

export type IconName = keyof typeof PATHS

// strokeWidth: thicker lines for tiny icons, e.g. inside a 16 px badge circle.
export function Icon({ name, className = 'size-5', strokeWidth = 1.67 }: { name: IconName; className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round"
      strokeLinejoin="round" className={className} aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  )
}
