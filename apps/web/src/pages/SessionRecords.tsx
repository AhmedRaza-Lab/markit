// Attendance records of one session (plan D9): one row per student with status, check-in time, how late, expected start/end,
// expected hours, worked hours (a "—" until check-out exists in V2), who marked it, how, and how often it was corrected.
// Click a row for its history. "Correct" (one or many) needs a reason.
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { AttendanceRecord, Status } from '../api/contracts'
import { bulkCorrect, correctRecord, getSession, sessionRecords } from '../api/endpoints/sessions'
import { dateLong, METHOD_TEXT, timeOf } from '../lib/format'
import { useApi } from '../lib/useApi'
import { Avatar } from '../components/Avatar'
import { CorrectionModal } from '../components/attendance/CorrectionModal'
import { RecordDrawer } from '../components/attendance/RecordDrawer'
import { BulkBar, BulkButton } from '../components/BulkBar'
import { DataTable, type SortState } from '../components/DataTable'
import { DemoDataChip } from '../components/DemoDataChip'
import { SearchBox } from '../components/FilterBar'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { EmptyState, ErrorCard, Skeleton } from '../components/States'
import { StatusBadge } from '../components/StatusBadge'
import { Button } from '../components/Button'
import { useToast } from '../components/Toast'
import { print } from '../lib/sessionPrint'

type Filter = 'ALL' | 'NOT_YET' | Status

export default function SessionRecords() {
  const id = Number(useParams().sessionId)
  const toast = useToast()
  const sess = useApi(() => getSession(id), [id])
  const recs = useApi(() => sessionRecords(id), [id])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('ALL')
  const [sort, setSort] = useState<SortState>({ key: 'name', dir: 'asc' })
  const [selected, setSelected] = useState<Set<number | string>>(new Set())
  const [open, setOpen] = useState<AttendanceRecord | null>(null)
  const [correct, setCorrect] = useState<AttendanceRecord[] | null>(null)

  const rows = useMemo(() => {
    const q = search.toLowerCase(), m = sort.dir === 'asc' ? 1 : -1
    return (recs.data ?? [])
      .filter((r) => (!q || r.student.name.toLowerCase().includes(q) || (r.student.code ?? '').toLowerCase().includes(q)) && (filter === 'ALL' ? true : filter === 'NOT_YET' ? r.status === null : r.status === filter))
      .sort((a, b) => (sort.key === 'checkin' ? (a.checkInAt ?? '~').localeCompare(b.checkInAt ?? '~') : sort.key === 'late' ? ((a.lateByMin ?? 0) - (b.lateByMin ?? 0)) : sort.key === 'status' ? (a.status ?? '~').localeCompare(b.status ?? '~') : a.student.name.localeCompare(b.student.name)) * m)
  }, [recs.data, search, filter, sort])

  async function submit(items: AttendanceRecord[], v: { status: Status; time?: string; reason: string }) {
    if (items.length === 1) await correctRecord(items[0]!.id, { sessionId: id, userId: items[0]!.student.id, ...v })
    else await bulkCorrect(items.map((r) => ({ sessionId: id, userId: r.student.id })), v.status, v.reason)
    toast.success(items.length === 1 ? 'Correction saved' : `${items.length} records corrected`)
    setCorrect(null); setSelected(new Set()); setOpen(null); recs.reload(); sess.reload()
  }

  if (sess.error) return <ErrorCard title="Couldn't open this session" reason={sess.error.message} onRetry={sess.reload} />
  const s = sess.data
  if (!s) return <Skeleton className="h-96 rounded-2xl" />
  const all = recs.data ?? []
  const n = (f: Filter) => all.filter((r) => (f === 'ALL' ? true : f === 'NOT_YET' ? r.status === null : r.status === f)).length
  const chosen = all.filter((r) => selected.has(r.student.id))
  return (
    <div className="flex flex-col gap-5">
      <Link to="/attendance" className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"><Icon name="chevronLeft" className="size-4" /> Attendance</Link>
      {/* Date, time and the rule that decided Late in one line; the source of each rule lives on the class Timing tab */}
      <PageHeader title={s.groupName}
        subtitle={[`${dateLong(s.date)} · ${timeOf(s.startsAt)}–${timeOf(s.endsAt)}${s.room ? ` · ${s.room}` : ''} · grace ${s.timing.graceMin.value} min · late until ${s.timing.lateCutoffMin.value} min`, s.startedBy ? `Started by ${s.startedBy.name}` : '']}
        actions={<><DemoDataChip /><StatusBadge status={s.status} /><Button variant="secondary" block={false} onClick={() => print(s, rows)}>Print</Button></>} />

      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={search} onChange={setSearch} placeholder="Search name or ID" label="Search students" />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
          {([['ALL', 'All'], ['NOT_YET', 'Not marked'], ['PRESENT', 'Present'], ['LATE', 'Late'], ['ABSENT', 'Absent'], ['LEAVE', 'Leave']] as [Filter, string][]).map(([f, label]) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={`rounded-full px-3 py-1.5 text-[13px] font-semibold tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${filter === f ? 'bg-ink text-white' : 'border border-line bg-white text-muted hover:text-ink'}`}>{label} {n(f)}</button>
          ))}
        </div>
      </div>

      {recs.error ? <ErrorCard title="Couldn't load the records" reason={recs.error.message} onRetry={recs.reload} /> : (
        <section className="overflow-hidden rounded-2xl border border-line bg-white">
          <DataTable<AttendanceRecord> label="Attendance records" rows={rows} loading={recs.loading && !recs.data} rowKey={(r) => r.student.id} sort={sort} onSort={setSort}
            selected={s.status === 'CANCELLED' ? undefined : selected} onSelect={setSelected} onRowClick={setOpen}
            columns={[
              { key: 'name', header: 'Student', sort: 'name', render: (r) => <div className="flex items-center gap-3"><Avatar name={r.student.name} /><div className="min-w-0"><p className="truncate font-medium">{r.student.name}</p><p className="text-xs text-muted tabular-nums">{r.student.code}</p></div></div> },
              { key: 'status', header: 'Status', sort: 'status', render: (r) => <StatusBadge status={r.status ?? 'NOT_YET'} /> },
              { key: 'checkin', header: 'Check-in', sort: 'checkin', render: (r) => <span className="tabular-nums">{timeOf(r.checkInAt)}</span> },
              { key: 'late', header: 'Late by', sort: 'late', hideBelow: 'md', render: (r) => (r.lateByMin ? <span className="font-medium text-warning tabular-nums">{r.lateByMin} min</span> : <span className="text-muted">—</span>) },
              { key: 'exp', header: 'Expected', hideBelow: 'lg', render: (r) => <span className="text-muted tabular-nums">{timeOf(r.expectedStart)}–{timeOf(r.expectedEnd)}</span> },
              // "Hours" was removed: worked hours need check-out, which is V2, so the column only ever showed "—".
              { key: 'by', header: 'Marked by', hideBelow: 'lg', render: (r) => <span className="text-[13px]">{r.markedBy?.name ?? '—'}</span> },
              { key: 'method', header: 'Method', hideBelow: 'md', render: (r) => <span className="text-[13px] text-muted">{r.method ? METHOD_TEXT[r.method] : '—'}</span> },
              { key: 'corr', header: 'Corrected', hideBelow: 'xl', align: 'right', render: (r) => (r.corrections.length ? <span className="text-[13px] font-medium text-primary">{r.corrections.length}×</span> : <span className="text-faint">—</span>) },
            ]}
            card={(r) => <div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate font-medium">{r.student.name}</p><p className="text-xs text-muted tabular-nums">{r.student.code} · {timeOf(r.checkInAt)}{r.lateByMin ? ` · ${r.lateByMin} min late` : ''}</p></div><StatusBadge status={r.status ?? 'NOT_YET'} /></div>}
            empty={<EmptyState icon="users" title="No students match" help={search || filter !== 'ALL' ? 'Try another search or filter.' : 'No one is enrolled in this class.'} />} />
        </section>
      )}
      <BulkBar count={selected.size} onClear={() => setSelected(new Set())}><BulkButton onClick={() => setCorrect(chosen)}>Correct selected</BulkButton></BulkBar>
      {open && !correct && <RecordDrawer record={open} className={s.groupName} onClose={() => setOpen(null)} onCorrect={open.locked || s.status === 'CANCELLED' ? undefined : () => setCorrect([open])} />}
      {correct && <CorrectionModal title={correct.length === 1 ? `Correct ${correct[0]!.student.name}` : `Correct ${correct.length} records`} initial={correct.length === 1 ? correct[0]!.status : undefined} withTime={correct.length === 1} onClose={() => setCorrect(null)} onSubmit={(v) => submit(correct, v)} />}
    </div>
  )
}
