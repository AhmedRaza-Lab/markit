// The MarkIt signature (03 Components → "Visual direction"): one square per CLASS DAY, coloured by result,
// with the day number and a letter (P / L / A / Lv). Only days that had a class are shown, so there are
// no empty weekend or future cells like a full calendar. Oldest on the left, newest on the right.
import type { AnyStatus } from '../StatusBadge'

export type StripDay = { date: string; status: AnyStatus } // date = "2026-11-21"

const CELL: Partial<Record<AnyStatus, { box: string; letter: string; word: string }>> = {
  PRESENT: { box: 'bg-success-subtle text-success border-success/30', letter: 'P', word: 'Present' },
  LATE: { box: 'bg-warning-subtle text-warning border-warning/30', letter: 'L', word: 'Late' },
  ABSENT: { box: 'bg-danger text-white border-danger', letter: 'A', word: 'Absent' },
  LEAVE: { box: 'bg-leave-subtle text-leave border-leave/30', letter: 'Lv', word: 'Leave' },
}

export function RegisterStrip({ days, onPick }: { days: StripDay[]; onPick?: (date: string) => void }) {
  if (days.length === 0) return null
  return (
    <ol aria-label="Class days" className="flex flex-wrap gap-1.5">
      {days.map((d) => {
        const c = CELL[d.status] ?? { box: 'bg-surface-muted text-muted border-line', letter: '–', word: 'No result' }
        const date = new Date(`${d.date}T00:00`)
        const label = `${date.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}, ${c.word}`
        const body = (
          <>
            <span className="text-[10px] leading-none opacity-80 tabular-nums">{date.getDate()}</span>
            <span className="text-xs leading-none font-bold">{c.letter}</span>
          </>
        )
        const cls = `flex size-9 flex-col items-center justify-center gap-0.5 rounded-md border ${c.box}`
        return (
          <li key={d.date}>
            {onPick ? (
              <button type="button" aria-label={label} onClick={() => onPick(d.date)}
                className={`${cls} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`}>{body}</button>
            ) : (
              <span role="img" aria-label={label} className={cls}>{body}</span>
            )}
          </li>
        )
      })}
    </ol>
  )
}
