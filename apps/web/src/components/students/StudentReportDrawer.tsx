// One student's attendance at a glance: the register strip and every record of the last 60 days, each with check-in time and
// how late. Opened from Students (row menu) and Reports (by student). The student's own page is History.
import { useMemo } from 'react'
import { studentRecords } from '../../api/endpoints/people'
import { addDays, isoDay, METHOD_TEXT, pct, timeOf } from '../../lib/format'
import { useApi } from '../../lib/useApi'
import { Avatar } from '../Avatar'
import { Drawer } from '../Drawer'
import { RegisterStrip, type StripDay } from '../member/RegisterStrip'
import { EmptyState, ErrorCard, Skeleton } from '../States'
import { StatusBadge, type AnyStatus } from '../StatusBadge'

export function StudentReportDrawer({ student, onClose }: { student: { id: number; name: string; code?: string }; onClose: () => void }) {
  const from = useMemo(() => addDays(isoDay(new Date()), -60), [])
  const { data, error, reload } = useApi(() => studentRecords(student.id, from), [student.id])
  const counts = useMemo(() => {
    const n = (s: string) => (data ?? []).filter((r) => r.status === s).length
    const a = n('PRESENT') + n('LATE'), d = a + n('ABSENT')
    return { present: n('PRESENT'), late: n('LATE'), absent: n('ABSENT'), leave: n('LEAVE'), rate: d ? Math.round((a / d) * 100) : null }
  }, [data])
  const days: StripDay[] = useMemo(() => {
    const worst: Record<string, AnyStatus> = {}, rank: Record<string, number> = { ABSENT: 4, LATE: 3, LEAVE: 2, PRESENT: 1 }
    for (const r of data ?? []) if (r.status && rank[r.status]! > (rank[worst[r.date] ?? ''] ?? 0)) worst[r.date] = r.status
    return Object.entries(worst).sort(([a], [b]) => a.localeCompare(b)).slice(-24).map(([date, status]) => ({ date, status }))
  }, [data])

  return (
    <Drawer title={student.name} subtitle={`${student.code ?? ''} · last 60 days`} onClose={onClose}>
      {error ? <ErrorCard title="Couldn't load the records" reason={error.message} onRetry={reload} /> : !data ? <Skeleton className="h-64" /> : data.length === 0 ? <EmptyState title="No records yet" help="Records appear after the first scan." /> : (
        <>
          <div className="flex items-center gap-4"><Avatar name={student.name} size="lg" /><div><p className="text-3xl font-bold tabular-nums">{pct(counts.rate)}</p><p className="text-xs text-muted">attendance in this period</p></div></div>
          <RegisterStrip days={days} />
          <p className="text-label tabular-nums text-muted">Present {counts.present} · Late {counts.late} · Absent {counts.absent} · Leave {counts.leave}</p>
          <ul className="divide-y divide-line rounded-panel border border-line">
            {data.slice(0, 40).map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-3 px-3 py-2.5 text-sm">
                <div className="min-w-0"><p className="truncate font-medium">{r.className}</p>
                  <p className="text-xs text-muted tabular-nums">{new Date(`${r.date}T00:00`).toLocaleDateString([], { day: 'numeric', month: 'short' })} · {r.checkInAt ? timeOf(r.checkInAt) : 'no check-in'}{r.lateByMin ? ` · ${r.lateByMin} min late` : ''}{r.method ? ` · ${METHOD_TEXT[r.method]}` : ''}</p></div>
                <StatusBadge status={r.status!} />
              </li>
            ))}
          </ul>
        </>
      )}
    </Drawer>
  )
}
