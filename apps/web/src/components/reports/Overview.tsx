// Reports → Overview (redesign 2026-12-13). Four parts, read top to bottom:
// 1) Summary: the period's attendance rate against the target and how every mark splits into Present, Late, On leave, Absent;
// 2) Needs attention: what a person should act on, worst first, each with a link to the full list;
// 3) Classes on a 50–100% scale with the target marked, lowest first; 4) the week-by-week line.
// With no finished classes it says why and offers the ranges most likely to have data.
import { useState } from 'react'
import type { AbsentRow, ByStudentRow, OverviewReport } from '../../api/contracts'
import { report } from '../../api/endpoints/reports'
import { rangeText } from '../../lib/format'
import { useApi } from '../../lib/useApi'
import { Button } from '../Button'
import { Card } from '../Card'
import { Flag } from '../ds/Flag'
import { presetRange, type Range } from '../FilterBar'
import { Icon } from '../Icon'
import { Skeleton } from '../States'
import { RateScale, ScaleLegend } from './RateScale'
import { WeekChart } from './WeekChart'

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
  if (data.cards.sessions === 0) return <NoSessions q={q} onRange={onRange} />
  return (
    <div className="flex flex-col gap-4">
      <Summary data={data} />
      <NeedsAttention q={q} data={data} memberLabel={memberLabel} onGo={onGo} />
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <ClassList data={data} onOpenClass={onOpenClass} />
        <Card title="Week by week" subtitle="Hover or tab through the weeks for each rate">
          {data.byWeek.length === 0 ? <p className="text-sm text-muted">No weeks to show.</p> : <WeekChart weeks={data.byWeek} target={TARGET} />}
        </Card>
      </div>
    </div>
  )
}

// Present, Late, On leave, Absent: in this order so that no two warm colours sit side by side in the bar.
const SPLIT = [
  { key: 'present', label: 'Present', dot: 'bg-present' },
  { key: 'late', label: 'Late', dot: 'bg-warning' },
  { key: 'leave', label: 'On leave', dot: 'bg-leave' },
  { key: 'absent', label: 'Absent', dot: 'bg-danger' },
] as const

function Summary({ data }: { data: OverviewReport }) {
  const c = data.cards
  const r = c.avgRate
  const total = c.present + c.late + c.leave + c.absent
  const share = (n: number) => (total ? Math.round((n / total) * 100) : 0)
  return (
    <section aria-label="Summary" className="grid items-center gap-6 rounded-card border border-line bg-white p-6 shadow-card max-md:p-4 lg:grid-cols-[minmax(240px,auto)_minmax(0,1fr)]">
      <div>
        <h2 className="text-label font-semibold text-muted">Attendance rate</h2>
        <p className="mt-1 text-5xl leading-none font-display font-semibold tracking-[-0.03em] tabular-nums">{r === null ? '—' : `${r}%`}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {r === null ? <span className="text-sm text-muted">Nobody was marked in these sessions</span>
            : r >= TARGET ? <><Flag tone="present" icon="check">On target</Flag><span className="text-sm text-muted">{r - TARGET} points above {TARGET}%</span></>
            : <><Flag tone="danger" icon="alert">Below target</Flag><span className="text-sm text-muted">{TARGET - r} points under {TARGET}%</span></>}
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-4 lg:border-l lg:border-line lg:pl-6">
        <p className="text-sm text-muted"><strong className="font-semibold text-ink tabular-nums">{total.toLocaleString()}</strong> marks across <strong className="font-semibold text-ink tabular-nums">{c.sessions.toLocaleString()}</strong> finished sessions</p>
        {total > 0 && (
          <div role="img" aria-label={SPLIT.map((s) => `${s.label} ${c[s.key]} (${share(c[s.key])}%)`).join(', ')} className="flex h-3 gap-0.5 overflow-hidden rounded-full">
            {SPLIT.filter((s) => c[s.key] > 0).map((s) => <div key={s.key} className={`min-w-1 ${s.dot}`} style={{ flex: `${c[s.key]} 1 0` }} />)}
          </div>
        )}
        <dl className="grid grid-cols-4 gap-4 max-sm:grid-cols-2">
          {SPLIT.map((s) => (
            <div key={s.key} className="min-w-0">
              <dt className="flex items-center gap-1.5 text-label text-muted"><span aria-hidden className={`size-2 rounded-full ${s.dot}`} />{s.label}</dt>
              <dd className="mt-0.5 flex items-baseline gap-1.5">
                <span className="text-2xl font-bold tabular-nums">{c[s.key].toLocaleString()}</span>
                <span className="text-xs text-muted tabular-nums">{share(c[s.key])}%</span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

// What needs a person to act, worst first. Built from the same report endpoints as the other tabs.
function NeedsAttention({ q, data, memberLabel, onGo }: { q: Props['q']; data: OverviewReport; memberLabel: string; onGo: (t: Go) => void }) {
  const { data: extra, error } = useApi(
    () => Promise.all([report('by-student', q) as Promise<ByStudentRow[]>, report('absent', q) as Promise<AbsentRow[]>]),
    [JSON.stringify(q)],
  )
  const people = memberLabel.toLowerCase() + 's'
  const items = extra ? buildItems(extra[0], extra[1], data, people) : null
  return <AttentionList items={items} error={!!error} subtitle={`${rangeText(q.from ?? '', q.to ?? '')} · worst first`} memberLabel={memberLabel} onGo={onGo} />
}

// The list itself, apart from the loading, so it can be shown with any items (null = still loading).
export function AttentionList({ items, error, subtitle, memberLabel, onGo }: { items: Item[] | null; error?: boolean; subtitle: string; memberLabel: string; onGo: (t: Go) => void }) {
  return (
    <Card title="Needs attention" count={items?.length} subtitle={subtitle}>
      {error ? <p className="text-sm text-muted">Couldn't load this list. The numbers above are still correct.</p>
        : !items ? <Skeleton className="h-32 rounded-panel" />
        : items.length === 0 ? (
          <div className="flex flex-wrap items-center gap-3 rounded-panel bg-surface-soft px-4 py-3.5">
            <Flag tone="success" icon="check">All clear</Flag>
            <p className="text-sm text-muted">Every class and {memberLabel.toLowerCase()} is at or above {TARGET}%, and nobody missed 3 days in a row.</p>
          </div>
        ) : (
          <ul className="-my-1 divide-y divide-line">
            {items.map((it) => (
              <li key={it.key} className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-x-4 py-3 max-sm:grid-cols-[2.5rem_minmax(0,1fr)]">
                <span className={`text-right text-[28px] leading-none font-display font-semibold tabular-nums ${it.tone === 'danger' ? 'text-danger-ink' : 'text-warning-ink'}`}>{it.count}</span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold">{it.title}</p>
                    <Flag tone={it.tone} icon={it.tone === 'danger' ? 'alert' : 'clock'}>{it.tone === 'danger' ? 'Act now' : 'Keep an eye'}</Flag>
                  </div>
                  <p className="mt-0.5 truncate text-label text-muted">{it.who}</p>
                </div>
                <button type="button" onClick={() => onGo(it.go)}
                  className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-control px-3 text-sm font-semibold text-primary-dark transition-colors hover:bg-primary-subtle focus-visible:outline-3 focus-visible:outline-focus max-sm:col-start-2 max-sm:-ml-3 max-sm:justify-self-start">
                  See list<Icon name="chevronRight" className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
    </Card>
  )
}

export type Item = { key: string; count: number; title: string; who: string; tone: 'danger' | 'warning'; go: Go }

export function buildItems(students: ByStudentRow[], absent: AbsentRow[], data: OverviewReport, people: string): Item[] {
  const names = (list: string[]) => list.slice(0, 3).join(', ') + (list.length > 3 ? ` and ${list.length - 3} more` : '')
  const out: Item[] = []
  const low = students.filter((s) => s.rate !== null && s.rate < TARGET).sort((a, b) => a.rate! - b.rate!)
  if (low.length) out.push({ key: 'low', count: low.length, title: `${cap(people)} under ${TARGET}%`, who: names(low.map((s) => `${s.name} ${s.rate}%`)), tone: 'danger', go: 'by-student' })
  const streak = absent.filter((a) => a.consecutive >= 3).sort((a, b) => b.consecutive - a.consecutive)
  if (streak.length) out.push({ key: 'streak', count: streak.length, title: 'Absent 3 or more days in a row', who: names(streak.map((a) => `${a.student.name} (${a.consecutive})`)), tone: 'danger', go: 'absent' })
  const classes = data.byClass.filter((b) => b.rate !== null && b.rate < TARGET)
  if (classes.length) out.push({ key: 'classes', count: classes.length, title: `Classes under ${TARGET}%`, who: names(classes.map((b) => `${b.name} ${b.rate}%`)), tone: 'warning', go: 'by-class' })
  const late = students.filter((s) => s.late >= 3).sort((a, b) => b.late - a.late)
  if (late.length) out.push({ key: 'late', count: late.length, title: 'Late 3 or more times', who: names(late.map((s) => `${s.name} (${s.late})`)), tone: 'warning', go: 'late' })
  return out
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

// Every class on the same 50–100% scale, lowest first, so the ones under the target stand out.
function ClassList({ data, onOpenClass }: { data: OverviewReport; onOpenClass: (id: number) => void }) {
  const [all, setAll] = useState(false)
  const sorted = [...data.byClass].sort((a, b) => (a.rate ?? 101) - (b.rate ?? 101))
  const shown = all ? sorted : sorted.slice(0, 8)
  const row = 'grid grid-cols-[minmax(0,1fr)_minmax(96px,42%)_3.25rem] items-center gap-4'
  return (
    <Card title="Classes" count={sorted.length} subtitle="Lowest first. Pick a class to see its students.">
      <div className={`${row} px-2.5 pb-2`}><span className="text-xs font-semibold text-muted">Class</span><ScaleLegend target={TARGET} /><span className="text-right text-xs font-semibold text-muted">Rate</span></div>
      <ul className="-mx-0 flex flex-col">
        {shown.map((b) => {
          const low = b.rate !== null && b.rate < TARGET
          return (
            <li key={b.classId}>
              <button type="button" onClick={() => onOpenClass(b.classId)} aria-label={`${b.name}, ${b.rate === null ? 'no marks' : `${b.rate}%`}. See its students`}
                className={`${row} w-full cursor-pointer rounded-control px-2.5 py-2.5 text-left text-sm transition-colors hover:bg-surface-soft focus-visible:outline-3 focus-visible:outline-focus`}>
                <span className="truncate font-medium">{b.name}</span>
                <RateScale rate={b.rate} target={TARGET} />
                <span className={`text-right font-semibold tabular-nums ${low ? 'text-danger-ink' : ''}`}>{b.rate === null ? '—' : `${b.rate}%`}</span>
              </button>
            </li>
          )
        })}
      </ul>
      {sorted.length > 8 && (
        <Button variant="ghost" block={false} className="mt-2" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${sorted.length} classes`}</Button>
      )}
    </Card>
  )
}

// No ended session in the range: say why, and offer the ranges most likely to have data.
function NoSessions({ q, onRange }: { q: Props['q']; onRange: (r: Range) => void }) {
  const last = presetRange('last-month')
  const thisMonth = presetRange('month')
  return (
    <section className="flex flex-col items-start gap-3 rounded-card border border-line bg-white p-8 shadow-card max-sm:p-5">
      <span className="grid size-11 place-items-center rounded-panel bg-primary-light text-primary-dark"><Icon name="chart" className="size-6" /></span>
      <h2 className="text-xl font-bold text-balance">No finished classes between {rangeText(q.from ?? '', q.to ?? '')}</h2>
      <p className="max-w-[60ch] text-sm text-muted">Reports count a class once its session has ended. Live and scheduled classes show up after they end, so try a longer range.</p>
      <div className="mt-1 flex flex-wrap gap-2">
        {q.from !== last.from && <Button block={false} onClick={() => onRange(last)}>Show last month</Button>}
        {q.from !== thisMonth.from && <Button variant="secondary" block={false} onClick={() => onRange(thisMonth)}>Show this month</Button>}
      </div>
    </section>
  )
}
