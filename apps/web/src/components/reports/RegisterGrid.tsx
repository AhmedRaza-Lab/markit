// The register grid (spec S16, Figma 04; redesigned 2026-12-13): one row per person, one column per day with sessions,
// tinted squares with a letter, then % and a Regular / Short tag. A thin line starts each new week, and the last row
// shows how many were in on each day. The header row and the name column stay in place (sticky) while you scroll.
// Click Name, ID or % in the header to sort.
import { useMemo, useState } from 'react'
import { Avatar } from '../Avatar'
import { Flag } from '../ds/Flag'
import { CELL, type Register, type RegisterMember } from './register'

type SortKey = 'NAME' | 'CODE' | 'PERCENT'
type Props = {
  data: Register
  members: RegisterMember[] // already filtered by search / "Short only"
  dayIndexes: number[] // which days get a column
  memberLabel: string // "Student" / "Employee" / "Member"
}

export function RegisterGrid({ data, members, dayIndexes, memberLabel }: Props) {
  const [sort, setSort] = useState<{ key: SortKey; asc: boolean }>({ key: 'NAME', asc: true })

  const rows = useMemo(() => {
    const value = (m: RegisterMember) =>
      sort.key === 'PERCENT' ? (m.summary.percent ?? -1) : sort.key === 'CODE' ? (m.code ?? '') : m.name
    return [...members].sort((a, b) => {
      const x = value(a)
      const y = value(b)
      const diff = typeof x === 'number' ? x - (y as number) : x.localeCompare(y as string, undefined, { numeric: true })
      return sort.asc ? diff : -diff
    })
  }, [members, sort])

  // Is "today" inside this month? Then its day number is drawn in the brand colour.
  const now = new Date()
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  const todayDay = data.month === thisMonth ? now.getDate() : null

  // A plain function (not a component), so the button keeps keyboard focus after a click
  function sortButton(k: SortKey, children: string) {
    const active = sort.key === k
    return (
      <button type="button" onClick={() => setSort({ key: k, asc: active ? !sort.asc : k !== 'PERCENT' })}
        className="inline-flex items-center gap-1 uppercase hover:text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus">
        {children}
        <span aria-hidden className={active ? 'text-ink' : 'invisible'}>
          <svg viewBox="0 0 10 10" className={`size-2.5 ${active && !sort.asc ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M2 6.5 5 3.5l3 3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>
    )
  }
  const ariaSort = (k: SortKey) => (sort.key === k ? (sort.asc ? 'ascending' : 'descending') : 'none')

  // A new week starts where the weekday is Monday, or where the days jump (a week with no sessions)
  const weekStart = (i: number) => {
    const at = dayIndexes.indexOf(i)
    if (at <= 0) return false
    return data.days[i]!.weekday.startsWith('Mon') || i - dayIndexes[at - 1]! > 3
  }
  // How many of the people shown were in (Present or Late) on each day, out of those marked that day
  const inOn = (i: number) => {
    let marked = 0, inside = 0
    for (const m of members) { const st = m.cells[i]?.status; if (!st || st === 'LEAVE') continue; marked++; if (st === 'PRESENT' || st === 'LATE') inside++ }
    return marked ? Math.round((inside / marked) * 100) : null
  }
  const head = 'sticky top-0 border-b border-line bg-surface-muted py-2.5 text-xs font-semibold tracking-wide text-muted'

  return (
    <div className="max-h-[70vh] overflow-auto">
      <table className="w-full border-separate border-spacing-0 text-sm tabular-nums">
        <caption className="sr-only">Monthly register for {data.group.name}</caption>
        <thead>
          <tr>
            <th scope="col" aria-sort={ariaSort('NAME')} className={`${head} left-0 z-20 min-w-[220px] px-4 text-left`}>
              <div className="flex gap-3">
                {sortButton('NAME', memberLabel)}
                {sortButton('CODE', 'ID')}
              </div>
            </th>
            {dayIndexes.map((i) => {
              const d = data.days[i]!
              const today = d.day === todayDay
              return (
                <th key={d.day} scope="col" className={`${head} z-10 min-w-[36px] px-0.5 text-center ${weekStart(i) ? 'border-l border-l-line-strong' : ''}`}>
                  <span className={`block ${today ? 'text-primary' : 'text-ink'}`}>{d.day}</span>
                  <span className={`block text-2xs font-normal ${today ? 'text-primary' : 'text-faint'}`}>
                    <abbr title={d.weekday} className="no-underline">{d.weekday[0]}</abbr>
                  </span>
                  {today && <span className="sr-only">(today)</span>}
                </th>
              )
            })}
            <th scope="col" aria-sort={ariaSort('PERCENT')} className={`${head} z-10 px-4 text-right`}>
              {sortButton('PERCENT', '%')}
            </th>
            <th scope="col" className={`${head} z-10 px-4 text-left uppercase`}>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.userId} className="group">
              <th scope="row" className="sticky left-0 z-[5] border-b border-line bg-white px-4 py-2.5 text-left font-normal group-hover:bg-surface-soft">
                <div className="flex items-center gap-3">
                  <Avatar name={m.name} />
                  <div className="min-w-0">
                    <div className="truncate font-medium">{m.name}</div>
                    {m.code && <div className="text-xs text-muted">{m.code}</div>}
                  </div>
                </div>
              </th>
              {dayIndexes.map((i) => {
                const c = m.cells[i]!
                const s = c.status ? CELL[c.status] : null
                return (
                  <td key={i} className={`border-b border-line px-0.5 py-2.5 text-center ${weekStart(i) ? 'border-l border-l-line-strong' : ''} ${c.off ? 'bg-canvas' : 'group-hover:bg-surface-soft'}`}>
                    {s ? (
                      <span role="img" aria-label={`${data.days[i]!.day}: ${s.label}`} title={s.label}
                        className={`mx-auto grid size-7 place-items-center rounded-control text-2xs font-semibold ${s.cls}`}>
                        {s.letter}
                      </span>
                    ) : (
                      <span className="sr-only">{c.off ? 'Day off' : 'No record'}</span>
                    )}
                  </td>
                )
              })}
              <td className={`border-b border-line px-4 py-2.5 text-right font-semibold group-hover:bg-surface-soft ${m.short ? 'text-danger' : ''}`}>
                {m.summary.percent === null ? '—' : `${m.summary.percent}%`}
              </td>
              <td className="border-b border-line px-4 py-2.5 group-hover:bg-surface-soft">
                <StandingTag member={m} />
              </td>
            </tr>
          ))}
        </tbody>
        {rows.length > 1 && (
          <tfoot>
            <tr className="text-2xs text-muted">
              <th scope="row" className="sticky left-0 z-[5] bg-surface-soft px-4 py-2.5 text-left font-semibold">In that day</th>
              {dayIndexes.map((i) => {
                const v = inOn(i)
                return <td key={i} className={`bg-surface-soft px-0.5 py-2.5 text-center font-semibold tabular-nums ${weekStart(i) ? 'border-l border-l-line-strong' : ''} ${v !== null && v < 75 ? 'text-danger-ink' : ''}`}>{v === null ? '' : v}</td>
              })}
              <td className="bg-surface-soft px-4 py-2.5 text-right">% of marked</td>
              <td className="bg-surface-soft" />
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )
}

// Short gets the red badge (it needs action); Regular is plain grey text, so the few Short rows stand out.
export function StandingTag({ member }: { member: RegisterMember }) {
  if (member.summary.percent === null) return <span className="text-xs text-faint">—</span>
  return member.short ? (
    <Flag tone="danger" icon="alert">Short</Flag>
  ) : (
    <span className="text-label text-muted">Regular</span>
  )
}

// The legend in the register card header: P / A / L / Lv
export function RegisterLegend() {
  return (
    <ul aria-label="Legend" className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
      {Object.values(CELL).map((c) => (
        <li key={c.letter} className="flex items-center gap-1.5">
          <span aria-hidden className={`grid size-6 place-items-center rounded-md text-2xs font-semibold ${c.cls}`}>{c.letter}</span>
          {c.label}
        </li>
      ))}
    </ul>
  )
}
