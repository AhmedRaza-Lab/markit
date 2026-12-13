// Reports → Overview (2026-12-13 pass). Leads with what to act on instead of a wall of equal numbers:
// 1) a blue hero with the average rate and the period's totals, 2) "Act on these": students under 75%, absences in a row,
// classes under target and frequent late arrivals, each with a coloured rail and a link to the full list,
// 3) the ranked class list and the week-by-week list. With no finished classes it says why and offers other ranges.
import type { AbsentRow, ByStudentRow, OverviewReport } from '../../api/contracts'
import { report } from '../../api/endpoints/reports'
import { rangeText } from '../../lib/format'
import { useApi } from '../../lib/useApi'
import { Button } from '../Button'
import { Card } from '../Card'
import { RateBadge } from '../ds/RateBadge'
import { presetRange, type Range } from '../FilterBar'
import { Icon } from '../Icon'
import { Skeleton } from '../States'

const TARGET = 75
type Go = 'by-student' | 'absent' | 'by-class' | 'late'
type Props = {
  data: OverviewReport
  q: Parameters<typeof report>[1]
  memberLabel: string // "Student" / "Employee"
  onOpenClass: (id: number) => void
  onRange: (r: Range) => void
  onGo: (tab: Go) => void
}

export function ReportOverview({ data, q, memberLabel, onOpenClass, onRange, onGo }: Props) {
  const c = data.cards
  if (c.sessions === 0) return <NoSessions q={q} onRange={onRange} />
  return (
    <div className="flex flex-col gap-6">
      <div className="grid items-stretch gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Hero data={data} />
        <ActOn q={q} data={data} memberLabel={memberLabel} onGo={onGo} />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card title="Classes, lowest rate first" subtitle="Click a class to see its students">
          <ul className="-mx-2.5 -my-1 flex flex-col gap-0.5">
            {[...data.byClass].sort((a, b) => (a.rate ?? 101) - (b.rate ?? 101)).map((b) => (
              <li key={b.classId}>
                <button type="button" onClick={() => onOpenClass(b.classId)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-2.5 py-2.5 text-left text-sm transition-colors hover:bg-teal-tint ${b.rate !== null && b.rate < TARGET ? 'rail [--rail:var(--color-danger)] pl-4' : ''}`}>
                  <span className="truncate font-medium">{b.name}</span>
                  <RateBadge rate={b.rate} />
                </button>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Week by week" subtitle="Change from the week before">
          <ul className="-my-1 flex flex-col divide-y divide-line">
            {data.byWeek.map((w, i) => {
              const prev = i > 0 ? data.byWeek[i - 1]!.rate : null
              const diff = w.rate !== null && prev !== null ? w.rate - prev : null
              return (
                <li key={w.label} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span>{w.label}</span>
                  <span className="flex items-center gap-3 tabular-nums">
                    {diff !== null && diff !== 0 && (
                      <span className={`text-xs font-semibold ${diff < 0 ? 'text-danger' : 'text-teal-ink'}`}>{diff > 0 ? '▲' : '▼'} {Math.abs(diff)} pts</span>
                    )}
                    <RateBadge rate={w.rate} />
                  </span>
                </li>
              )
            })}
          </ul>
        </Card>
      </div>
    </div>
  )
}

// The rate in big type and the totals of the period, all on one blue panel.
function Hero({ data }: { data: OverviewReport }) {
  const c = data.cards
  const r = c.avgRate
  const facts = [
    { label: 'Sessions held', value: c.sessions },
    { label: 'Late arrivals', value: c.late, dot: '#FCD34D' },
    { label: 'Absences', value: c.absent, dot: '#FCA5A5' },
    { label: 'On leave', value: c.leave, dot: '#67E8F9' },
  ]
  return (
    <section aria-label="Average attendance" className="bg-hero-gradient flex flex-col justify-between gap-6 rounded-[20px] p-7 text-white shadow-hero max-sm:p-5">
      <div>
        <p className="text-sm font-medium text-on-hero">Average attendance</p>
        <p className="text-7xl leading-[1.05] font-extrabold tracking-[-0.03em] tabular-nums max-sm:text-[56px]">{r === null ? '—' : `${r}%`}</p>
        <p className="mt-1 text-sm text-on-hero">
          {r === null ? 'Nobody was marked in these sessions' : r >= TARGET ? `${r - TARGET} points above the ${TARGET}% target` : `${TARGET - r} points below the ${TARGET}% target`}
        </p>
      </div>
      <dl className="grid grid-cols-4 gap-3 border-t border-white/20 pt-5 max-sm:grid-cols-2">
        {facts.map((f) => (
          <div key={f.label}>
            <dt className="flex items-center gap-1.5 text-xs text-on-hero">
              {f.dot && <span aria-hidden className="size-2 rounded-full" style={{ background: f.dot }} />}{f.label}
            </dt>
            <dd className="text-2xl font-extrabold tabular-nums">{f.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

// What needs a person to act, worst first. Built from the same report endpoints as the other tabs.
function ActOn({ q, data, memberLabel, onGo }: { q: Props['q']; data: OverviewReport; memberLabel: string; onGo: (t: Go) => void }) {
  const { data: extra, error } = useApi(
    () => Promise.all([report('by-student', q) as Promise<ByStudentRow[]>, report('absent', q) as Promise<AbsentRow[]>]),
    [JSON.stringify(q)],
  )
  const people = memberLabel.toLowerCase() + 's'
  const items = extra ? buildItems(extra[0], extra[1], data, people) : []

  return (
    <section aria-label="Act on these" className="flex flex-col gap-3 rounded-[20px] border border-teal-line bg-white p-6 shadow-card max-sm:p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-bold">Act on these</h2>
        <span className="text-xs text-muted">{rangeText(q.from ?? '', q.to ?? '')}</span>
      </div>
      {error ? <p className="text-sm text-muted">Couldn't load the details. The numbers on the left are still correct.</p>
        : !extra ? <Skeleton className="h-40 rounded-xl" />
        : items.length === 0 ? (
          <div className="rail flex items-center gap-3 rounded-xl bg-teal-tint py-4 pr-4 pl-5">
            <span className="grid size-9 place-items-center rounded-full bg-teal text-white"><Icon name="check" className="size-5" /></span>
            <div>
              <p className="text-sm font-semibold text-teal-ink">Nothing needs attention</p>
              <p className="text-xs text-teal-ink/80">Every class and {memberLabel.toLowerCase()} is at or above {TARGET}%.</p>
            </div>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {items.map((it) => (
              <li key={it.key} className={`rail flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl py-3 pr-3 pl-5 ${it.tone === 'bad' ? 'bg-danger-subtle/60 [--rail:var(--color-danger)]' : 'bg-warning-subtle/70 [--rail:var(--color-warning)]'}`}>
                <span className={`w-10 text-3xl leading-none font-extrabold tabular-nums ${it.tone === 'bad' ? 'text-danger-ink' : 'text-warning-ink'}`}>{it.count}</span>
                <div className="min-w-0 flex-1 basis-48">
                  <p className="text-sm font-semibold">{it.title}</p>
                  <p className="truncate text-xs text-muted">{it.who}</p>
                </div>
                <Button variant="secondary" block={false} className="h-9 bg-white" onClick={() => onGo(it.go)}>See list</Button>
              </li>
            ))}
          </ul>
        )}
    </section>
  )
}

type Item = { key: string; count: number; title: string; who: string; tone: 'bad' | 'warn'; go: Go }

function buildItems(students: ByStudentRow[], absent: AbsentRow[], data: OverviewReport, people: string): Item[] {
  const names = (list: string[]) => list.slice(0, 3).join(', ') + (list.length > 3 ? ` and ${list.length - 3} more` : '')
  const out: Item[] = []
  const low = students.filter((s) => s.rate !== null && s.rate < TARGET).sort((a, b) => a.rate! - b.rate!)
  if (low.length) out.push({ key: 'low', count: low.length, title: `${cap(people)} under ${TARGET}%`, who: names(low.map((s) => `${s.name} ${s.rate}%`)), tone: 'bad', go: 'by-student' })
  const streak = absent.filter((a) => a.consecutive >= 3).sort((a, b) => b.consecutive - a.consecutive)
  if (streak.length) out.push({ key: 'streak', count: streak.length, title: 'Absent 3 or more days in a row', who: names(streak.map((a) => `${a.student.name} (${a.consecutive})`)), tone: 'bad', go: 'absent' })
  const classes = data.byClass.filter((b) => b.rate !== null && b.rate < TARGET)
  if (classes.length) out.push({ key: 'classes', count: classes.length, title: `Classes under ${TARGET}%`, who: names(classes.map((b) => `${b.name} ${b.rate}%`)), tone: 'warn', go: 'by-class' })
  const late = students.filter((s) => s.late >= 3).sort((a, b) => b.late - a.late)
  if (late.length) out.push({ key: 'late', count: late.length, title: 'Late 3 or more times', who: names(late.map((s) => `${s.name} (${s.late})`)), tone: 'warn', go: 'late' })
  return out
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

// No ended session in the range: say why, and offer the ranges most likely to have data.
function NoSessions({ q, onRange }: { q: Props['q']; onRange: (r: Range) => void }) {
  const last = presetRange('last-month')
  const thisMonth = presetRange('month')
  return (
    <section className="rail flex flex-col items-start gap-3 rounded-[20px] border border-teal-line bg-white py-8 pr-8 pl-9 shadow-card max-sm:p-5 max-sm:pl-6">
      <span className="grid size-11 place-items-center rounded-xl bg-teal-soft text-teal-ink"><Icon name="chart" className="size-6" /></span>
      <h2 className="text-xl font-bold">No finished classes between {rangeText(q.from ?? '', q.to ?? '')}</h2>
      <p className="max-w-[60ch] text-sm text-muted">Reports count a class once its session has ended. Live and scheduled classes show up after they end, so try a longer range.</p>
      <div className="mt-1 flex flex-wrap gap-2">
        {q.from !== last.from && <Button block={false} onClick={() => onRange(last)}>Show last month</Button>}
        {q.from !== thisMonth.from && <Button variant="secondary" block={false} onClick={() => onRange(thisMonth)}>Show this month</Button>}
      </div>
    </section>
  )
}
