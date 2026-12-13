// "Attendance" menu item. A student sees their own history; admins and teachers see past sessions (plan D9):
// 2026-12-13 pass: status chips + date range + class up front, department / teacher behind More filters; sessions grouped by
// day with live ones highlighted and finished ones under 75% marked red, so the eye goes to what needs a look first.
import { useNavigate } from 'react-router-dom'
import { RateBadge } from '../components/ds/RateBadge'
import type { Session } from '../api/contracts'
import { listClasses, listDepartments, listTeachers } from '../api/endpoints/classes'
import { listSessions } from '../api/endpoints/sessions'
import { useAuth } from '../auth/AuthContext'
import { dateLong, isoDay, timeOf } from '../lib/format'
import { useApi } from '../lib/useApi'
import { useQuery } from '../lib/useQuery'
import { DemoDataChip } from '../components/DemoDataChip'
import { DateRangePicker, FilterSelect, presetRange } from '../components/FilterBar'
import { FilterMore } from '../components/FilterMore'
import { Chip } from '../components/ds/Controls'
import { Icon } from '../components/Icon'
import { Skeleton } from '../components/States'
import { PageHeader } from '../components/PageHeader'
import { Pagination } from '../components/Pagination'
import { EmptyState, ErrorCard } from '../components/States'
import { StatusBadge } from '../components/StatusBadge'
import MyAttendance from './MyAttendance'

const week = presetRange('week')
const DEFAULTS = { from: week.from, to: week.to, departmentId: '', classId: '', teacherId: '', status: '', page: '1' }

export default function Attendance() {
  const { user } = useAuth()
  return user?.role === 'MEMBER' ? <MyAttendance /> : <SessionsList admin={user?.role === 'ADMIN'} />
}

const started = (s: Session) => s.status === 'LIVE' || s.status === 'ENDED'
const rateOf = (s: Session) => { const a = s.counts.present + s.counts.late, d = a + s.counts.absent; return s.status === 'ENDED' && d ? Math.round((a / d) * 100) : null }
const STATUS_CHIPS = [{ value: '', label: 'All' }, { value: 'LIVE', label: 'Live' }, { value: 'ENDED', label: 'Ended' }, { value: 'CANCELLED', label: 'Cancelled' }]
const today = isoDay(new Date())

function SessionsList({ admin }: { admin: boolean }) {
  const navigate = useNavigate()
  const { values: v, set, reset, active } = useQuery(DEFAULTS)
  const list = useApi(() => listSessions({ from: v.from, to: v.to, departmentId: Number(v.departmentId) || undefined, classId: Number(v.classId) || undefined, teacherId: Number(v.teacherId) || undefined, status: v.status, page: Number(v.page), pageSize: 25 }),
    [v.from, v.to, v.departmentId, v.classId, v.teacherId, v.status, v.page])
  const depts = useApi(listDepartments, [])
  const classes = useApi(() => listClasses({ pageSize: 100, status: 'ALL' }), [])
  const teachers = useApi(listTeachers, [])
  const more = (v.departmentId ? 1 : 0) + (v.teacherId ? 1 : 0)
  const items = list.data?.items ?? []

  // Group the page by day, newest day first (the API already sorts)
  const days: { date: string; sessions: Session[] }[] = []
  for (const s of items) { const last = days[days.length - 1]; if (last && last.date === s.date) last.sessions.push(s); else days.push({ date: s.date, sessions: [s] }) }
  const live = items.filter((s) => s.status === 'LIVE').length
  const low = items.filter((s) => { const r = rateOf(s); return r !== null && r < 75 }).length

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Attendance" subtitle={['Every class session. Open one to see each student and fix mistakes.']} actions={<DemoDataChip />} />

      {/* One row: what kind of session, when, which class. The rest is behind More filters. */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Session status" className="flex flex-wrap gap-2">
            {STATUS_CHIPS.map((c) => <Chip key={c.value} pressed={v.status === c.value} onClick={() => set({ status: c.value })}>{c.label}</Chip>)}
          </div>
          {active && <button type="button" onClick={reset} className="ml-auto cursor-pointer text-sm font-semibold text-primary-dark hover:underline">Reset filters</button>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DateRangePicker value={{ from: v.from, to: v.to }} onChange={(r) => set({ from: r.from, to: r.to })} />
          <FilterSelect label="Class" value={v.classId} onChange={(x) => set({ classId: x })} any="All classes" options={(classes.data?.items ?? []).map((c) => ({ value: String(c.id), label: c.name }))} />
          <FilterMore count={more} onClear={() => set({ departmentId: '', teacherId: '' })}>
            <FilterSelect label="Department" value={v.departmentId} onChange={(x) => set({ departmentId: x })} any="All departments" options={(depts.data ?? []).map((d) => ({ value: String(d.id), label: d.name }))} />
            {admin && <FilterSelect label="Teacher" value={v.teacherId} onChange={(x) => set({ teacherId: x })} any="All teachers" options={(teachers.data ?? []).map((t) => ({ value: String(t.id), label: t.name }))} />}
          </FilterMore>
        </div>
      </div>

      {list.error ? <ErrorCard title="Couldn't load sessions" reason={list.error.message} onRetry={list.reload} /> : !list.data ? (
        <div className="flex flex-col gap-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
      ) : items.length === 0 ? (
        <section className="rounded-2xl border border-teal-line bg-white shadow-card"><EmptyState icon="calendar" title="No sessions in this range" help="Try a longer range or reset the filters." action={active ? <button type="button" onClick={reset} className="text-sm font-semibold text-primary-dark hover:underline">Reset filters</button> : undefined} /></section>
      ) : (
        <>
          {/* What to look at first, counted on this page */}
          {(live > 0 || low > 0) && (
            <div className="flex flex-wrap gap-2" aria-label="Needs a look">
              {live > 0 && <span className="rail inline-flex items-center gap-2 rounded-xl bg-primary-subtle py-2 pr-3.5 pl-4 text-sm font-semibold text-primary-deep [--rail:var(--color-primary)]"><span aria-hidden className="size-2 rounded-full bg-primary" />{live} live now</span>}
              {low > 0 && <span className="rail inline-flex items-center gap-2 rounded-xl bg-danger-subtle py-2 pr-3.5 pl-4 text-sm font-semibold text-danger-ink [--rail:var(--color-danger)]">{low} ended under 75%</span>}
            </div>
          )}
          <section className="table-panel" aria-label="Sessions">
            {days.map((d) => <DayGroup key={d.date} date={d.date} sessions={d.sessions} onOpen={(s) => navigate(s.status === 'LIVE' ? `/today/${s.id}` : `/attendance/${s.id}`)} />)}
            {list.data.total > list.data.pageSize && <Pagination page={list.data.page} pageSize={list.data.pageSize} total={list.data.total} onPage={(p) => set({ page: String(p) })} />}
          </section>
        </>
      )}
    </div>
  )
}

// One day: a header with the day's average, then one strip per session.
function DayGroup({ date, sessions, onOpen }: { date: string; sessions: Session[]; onOpen: (s: Session) => void }) {
  const rates = sessions.map(rateOf).filter((r): r is number => r !== null)
  const avg = rates.length ? Math.round(rates.reduce((a, b) => a + b, 0) / rates.length) : null
  return (
    <div className="px-3 pt-3 pb-1 last:pb-3">
      <h2 className="flex items-baseline gap-3 px-1 pb-2">
        <span className="text-[15px] font-bold">{date === today ? 'Today' : dateLong(date)}</span>
        <span className="text-xs font-medium text-teal-ink tabular-nums">{sessions.length} {sessions.length === 1 ? 'session' : 'sessions'}{avg !== null ? ` · average ${avg}%` : ''}</span>
      </h2>
      <ul className="flex flex-col gap-1.5">{sessions.map((s) => <SessionRow key={s.id} s={s} onOpen={() => onOpen(s)} />)}</ul>
    </div>
  )
}

function SessionRow({ s, onOpen }: { s: Session; onOpen: () => void }) {
  const r = rateOf(s)
  const look = s.status === 'LIVE' ? 'rail border-primary/40 bg-primary-subtle [--rail:var(--color-primary)]'
    : r !== null && r < 75 ? 'rail border-danger/30 bg-white [--rail:var(--color-danger)]'
    : 'border-line bg-white'
  const quiet = s.status === 'SCHEDULED' || s.status === 'CANCELLED'
  return (
    <li>
      <button type="button" onClick={onOpen} aria-label={`${s.groupName}, ${timeOf(s.startsAt)}, ${s.status.toLowerCase()}`}
        className={`group grid w-full cursor-pointer grid-cols-[4.5rem_minmax(0,1fr)_auto_11rem_3.5rem_1rem] items-center gap-4 rounded-xl border py-3 pr-3 pl-5 text-left transition-colors hover:border-teal-line max-lg:grid-cols-[4rem_minmax(0,1fr)_auto_1rem] max-lg:gap-x-3 max-lg:gap-y-2 ${look}`}>
        <span className={`text-[15px] font-bold tabular-nums ${quiet ? 'text-muted' : ''}`}>{timeOf(s.startsAt)}</span>
        <span className="min-w-0">
          <span className={`block truncate text-sm font-semibold ${quiet ? 'text-muted' : ''} ${s.status === 'CANCELLED' ? 'line-through' : ''}`}>{s.groupName}</span>
          <span className="block truncate text-xs text-muted">{[s.teachers.map((t) => t.name).join(', '), s.room].filter(Boolean).join(' · ')}</span>
        </span>
        <StatusBadge status={s.status} />
        <span className="max-lg:col-span-2 max-lg:col-start-2 max-lg:row-start-2"><Mix s={s} /></span>
        <span className="text-right max-lg:col-start-3 max-lg:row-start-2">{r !== null ? <RateBadge rate={r} /> : null}</span>
        <Icon name="chevronRight" className="size-4 text-faint group-hover:text-teal max-lg:col-start-4 max-lg:row-span-2 max-lg:row-start-1" />
      </button>
    </li>
  )
}

// Present / late / absent as one small stacked bar with the head count, or a short note before the class starts.
function Mix({ s }: { s: Session }) {
  if (!started(s)) return <span className="text-xs text-muted">{s.status === 'CANCELLED' ? 'Cancelled' : s.date < today ? 'Never started' : `${s.counts.expected} expected · not started yet`}</span>
  const c = s.counts, total = Math.max(1, c.expected)
  const parts = [{ n: c.present, cls: 'bg-present' }, { n: c.late, cls: 'bg-warning' }, { n: c.absent, cls: 'bg-danger' }, { n: c.leave, cls: 'bg-leave' }]
  return (
    <span className="flex flex-col gap-1">
      <span className="flex h-2 overflow-hidden rounded-full bg-notyet-subtle" role="img" aria-label={`${c.present} present, ${c.late} late, ${c.absent} absent, ${c.leave} on leave, of ${c.expected}`}>
        {parts.map((p, i) => p.n > 0 && <span key={i} className={p.cls} style={{ width: `${(p.n / total) * 100}%` }} />)}
      </span>
      <span className="text-xs text-muted tabular-nums">{c.present + c.late} of {c.expected} in{c.absent ? ` · ${c.absent} absent` : ''}{c.late ? ` · ${c.late} late` : ''}</span>
    </span>
  )
}
