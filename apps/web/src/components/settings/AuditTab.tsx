// Settings → Audit log (plan D14): who changed what, and when. Corrections, kiosk undo, card reissue, timing, device and
// enrollment changes. Read-only; each row shows a before → after pair. Filters are in the URL.
import type { AuditAction, AuditEntry } from '../../api/contracts'
import { auditLog } from '../../api/endpoints/reports'
import { useApi } from '../../lib/useApi'
import { useQuery } from '../../lib/useQuery'
import { DataTable } from '../DataTable'
import { FilterBar, FilterSelect, SearchBox } from '../FilterBar'
import { Pagination } from '../Pagination'
import { EmptyState, ErrorCard } from '../States'

const ACTION: Record<AuditAction, string> = {
  CORRECTION: 'Correction', KIOSK_UNDO: 'Kiosk undo', CARD_REISSUE: 'Card reissue', TIMING_CHANGE: 'Timing change', DEVICE_CHANGE: 'Device change',
  ENROLLMENT_CHANGE: 'Enrollment change', SESSION_CANCEL: 'Session cancelled',
}
const DEFAULTS = { actor: '', action: '', from: '', to: '', page: '1' }

export function AuditTab() {
  const { values: v, set, reset, active } = useQuery(DEFAULTS)
  const { data, error, loading, reload } = useApi(() => auditLog({ actor: v.actor, action: v.action, from: v.from, to: v.to, page: Number(v.page), pageSize: 25 }), [v.actor, v.action, v.from, v.to, v.page])
  const date = 'h-10 rounded-[10px] border border-line-strong bg-white px-2 text-sm tabular-nums outline-none focus:border-primary focus:ring-2 focus:ring-primary/20'
  return (
    <div className="flex flex-col gap-4">
      <FilterBar active={active} onClear={reset}>
        <SearchBox value={v.actor} onChange={(x) => set({ actor: x })} placeholder="Who did it" label="Search by person or device" />
        <FilterSelect label="Action" value={v.action} onChange={(x) => set({ action: x })} any="All actions" options={Object.entries(ACTION).map(([value, label]) => ({ value, label }))} />
        {/* Dates in one row with the other filters (labels for screen readers); empty means "all time" */}
        <div role="group" aria-label="Date range" className="flex items-center gap-2">
          <input type="date" aria-label="From date" title="From" value={v.from} max={v.to || undefined} onChange={(e) => set({ from: e.target.value })} className={date} />
          <span aria-hidden className="text-muted">–</span>
          <input type="date" aria-label="To date" title="To" value={v.to} min={v.from || undefined} onChange={(e) => set({ to: e.target.value })} className={date} />
        </div>
      </FilterBar>
      {error ? <ErrorCard title="Couldn't load the audit log" reason={error.message} onRetry={reload} /> : (
        <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
          <DataTable<AuditEntry> label="Audit log" rows={data?.items ?? []} loading={loading && !data} rowKey={(r) => r.id}
            columns={[
              { key: 'at', header: 'When', render: (r) => <time dateTime={r.at} className="whitespace-nowrap text-[13px] tabular-nums">{new Date(r.at).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })}</time> },
              { key: 'who', header: 'Who', render: (r) => <span>{r.actor.name}<span className="ml-1.5 text-xs text-muted">{r.actor.type === 'DEVICE' ? 'device' : r.actor.type === 'SYSTEM' ? 'system' : ''}</span></span> },
              { key: 'action', header: 'Action', render: (r) => <span className="rounded-xl bg-primary-light px-2.5 py-1 text-xs font-semibold text-primary-deep">{ACTION[r.action] ?? r.action}</span> },
              { key: 'target', header: 'About', render: (r) => <span className="text-sm">{r.target}</span> },
              { key: 'diff', header: 'Before → after', render: (r) => r.before || r.after ? (
                <span className="inline-flex flex-wrap items-center gap-1.5 text-xs"><span className="max-w-48 truncate text-muted line-through" title={r.before}>{r.before ?? '—'}</span><span aria-hidden className="text-faint">→</span><span className="max-w-48 truncate font-medium text-ink" title={r.after}>{r.after ?? '—'}</span></span>) : <span className="text-faint">—</span> },
              { key: 'reason', header: 'Reason', hideBelow: 'lg', render: (r) => <span className="text-[13px] text-muted">{r.reason ?? '—'}</span> },
            ]}
            card={(r) => (
              <div className="flex flex-col gap-1"><div className="flex justify-between gap-2"><span className="text-sm font-semibold">{ACTION[r.action]}</span><time className="text-xs text-muted">{new Date(r.at).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })}</time></div>
                <p className="text-sm">{r.target}</p><p className="text-xs text-muted">{r.actor.name}{r.before || r.after ? ` · ${r.before ?? '—'} → ${r.after ?? '—'}` : ''}</p>{r.reason && <p className="text-xs text-muted">“{r.reason}”</p>}</div>)}
            empty={<EmptyState icon="inbox" title={active ? 'No entries match these filters' : 'Nothing here yet'} help={active ? undefined : 'Corrections, undo, card reissue and timing changes are listed here.'} />} />
          {data && data.total > 0 && <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPage={(p) => set({ page: String(p) })} />}
        </section>
      )}
    </div>
  )
}
