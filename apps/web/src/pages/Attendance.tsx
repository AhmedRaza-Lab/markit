// "Attendance" menu item. A student sees their own history; admins and teachers see past sessions (plan D9):
// filter by date range, department, class, teacher and status; each row shows the counts and rate; click for the records.
import { useNavigate } from 'react-router-dom'
import { RateBadge } from '../components/ds/RateBadge'
import type { Session } from '../api/contracts'
import { listClasses, listDepartments, listTeachers } from '../api/endpoints/classes'
import { listSessions } from '../api/endpoints/sessions'
import { useAuth } from '../auth/AuthContext'
import { dateLong, timeOf } from '../lib/format'
import { useApi } from '../lib/useApi'
import { useQuery } from '../lib/useQuery'
import { DataTable } from '../components/DataTable'
import { DemoDataChip } from '../components/DemoDataChip'
import { DateRangePicker, FilterBar, FilterSelect, presetRange } from '../components/FilterBar'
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
const count = (s: Session, n: number) => (started(s) ? n : <span className="text-faint">—</span>)

function SessionsList({ admin }: { admin: boolean }) {
  const navigate = useNavigate()
  const { values: v, set, reset, active } = useQuery(DEFAULTS)
  const list = useApi(() => listSessions({ from: v.from, to: v.to, departmentId: Number(v.departmentId) || undefined, classId: Number(v.classId) || undefined, teacherId: Number(v.teacherId) || undefined, status: v.status, page: Number(v.page), pageSize: 25 }),
    [v.from, v.to, v.departmentId, v.classId, v.teacherId, v.status, v.page])
  const depts = useApi(listDepartments, [])
  const classes = useApi(() => listClasses({ pageSize: 100, status: 'ALL' }), [])
  const teachers = useApi(listTeachers, [])

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Attendance" subtitle={['Past and live sessions. Open one to see every student and correct mistakes.']} actions={<DemoDataChip />} />
      <FilterBar active={active} onClear={reset}>
        <DateRangePicker value={{ from: v.from, to: v.to }} onChange={(r) => set({ from: r.from, to: r.to })} />
        <FilterSelect label="Department" value={v.departmentId} onChange={(x) => set({ departmentId: x })} any="All departments" options={(depts.data ?? []).map((d) => ({ value: String(d.id), label: d.name }))} />
        <FilterSelect label="Class" value={v.classId} onChange={(x) => set({ classId: x })} any="All classes" options={(classes.data?.items ?? []).map((c) => ({ value: String(c.id), label: c.name }))} />
        {admin && <FilterSelect label="Teacher" value={v.teacherId} onChange={(x) => set({ teacherId: x })} any="All teachers" options={(teachers.data ?? []).map((t) => ({ value: String(t.id), label: t.name }))} />}
        <FilterSelect label="Status" value={v.status} onChange={(x) => set({ status: x })} any="Any status" options={[{ value: 'LIVE', label: 'Live' }, { value: 'ENDED', label: 'Ended' }, { value: 'CANCELLED', label: 'Cancelled' }]} />
      </FilterBar>
      {list.error ? <ErrorCard title="Couldn't load sessions" reason={list.error.message} onRetry={list.reload} /> : (
        <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
          <DataTable<Session> label="Sessions" rows={list.data?.items ?? []} loading={list.loading && !list.data} rowKey={(s) => s.id} onRowClick={(s) => navigate(s.status === 'LIVE' ? `/today/${s.id}` : `/attendance/${s.id}`)}
            columns={[
              { key: 'date', header: 'Date', render: (s) => <span className="whitespace-nowrap font-medium">{dateLong(s.date)}</span> },
              { key: 'time', header: 'Time', hideBelow: 'md', render: (s) => <span className="tabular-nums text-muted">{timeOf(s.startsAt)}–{timeOf(s.endsAt)}</span> },
              { key: 'class', header: 'Class', render: (s) => <div className="min-w-0"><p className="truncate font-medium">{s.groupName}</p><p className="truncate text-xs text-muted">{s.teachers.map((t) => t.name).join(', ')}</p></div> },
              { key: 'status', header: 'Status', render: (s) => <StatusBadge status={s.status} /> },
              // A session that has not started has no counts yet: show a dash, not zeros that read like "nobody came"
              { key: 'p', header: 'Present', align: 'right', hideBelow: 'md', render: (s) => count(s, s.counts.present) },
              { key: 'l', header: 'Late', align: 'right', hideBelow: 'md', render: (s) => count(s, s.counts.late) },
              { key: 'a', header: 'Absent', align: 'right', hideBelow: 'md', render: (s) => count(s, s.counts.absent) },
              { key: 'lv', header: 'Leave', align: 'right', hideBelow: 'lg', render: (s) => count(s, s.counts.leave) },
              { key: 'rate', header: 'Rate', align: 'right', render: (s) => { const a = s.counts.present + s.counts.late, d = a + s.counts.absent; return s.status === 'ENDED' && d ? <RateBadge rate={Math.round((a / d) * 100)} /> : <span className="text-faint">—</span> } },
            ]}
            card={(s) => <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate font-medium">{s.groupName}</p><p className="text-xs text-muted tabular-nums">{dateLong(s.date)} · {timeOf(s.startsAt)}{started(s) ? ` · ${s.counts.present} present · ${s.counts.late} late · ${s.counts.absent} absent` : ''}</p></div><StatusBadge status={s.status} /></div>}
            empty={<EmptyState icon="calendar" title="No sessions in this range" help="Try a wider date range or clear the filters." action={active ? <button type="button" onClick={reset} className="text-sm font-semibold text-primary-dark hover:underline">Clear filters</button> : undefined} />} />
          {list.data && list.data.total > 0 && <Pagination page={list.data.page} pageSize={list.data.pageSize} total={list.data.total} onPage={(p) => set({ page: String(p) })} />}
        </section>
      )}
    </div>
  )
}
