// Student leave page (spec S18), rebuilt 2026-11-28 after the owner's critique.
// Students open this page mostly to see "was my leave approved?", so the requests come first with a
// Pending / Approved / Rejected summary, and the form opens only when they press "New request"
// (or by itself when they have never asked). File attachments, balances and Cancel need API changes.
import { useCallback, useEffect, useState } from 'react'
import { api } from '../lib/api'
import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { EmptyState, ErrorCard, TableSkeleton } from '../components/States'
import { StatusBadge } from '../components/StatusBadge'
import { ApplyLeaveForm } from '../components/leave/ApplyLeaveForm'
import { dayCount, daysText, rangeText, TypeChip, type LeaveItem } from '../components/leave/leaveShared'

export default function MyLeaves() {
  const [leaves, setLeaves] = useState<LeaveItem[] | null>(null)
  const [failed, setFailed] = useState('')
  const [formOpen, setFormOpen] = useState(false)

  const load = useCallback(() => {
    setFailed('')
    api<{ leaves: LeaveItem[] }>('/leaves?mine=1')
      .then((r) => {
        setLeaves(r.leaves)
        if (r.leaves.length === 0) setFormOpen(true) // nothing to look at yet: show the form straight away
      })
      .catch((e: Error) => setFailed(e.message))
  }, [])
  useEffect(load, [load])

  const n = (s: string) => leaves?.filter((l) => l.status === s).length ?? 0

  return (
    <div className="mx-auto flex max-w-[760px] flex-col gap-5">
      <PageHeader title="Leave" subtitle={['Ask for leave and see the answer here.']}
        actions={!formOpen && (
          <Button block={false} onClick={() => setFormOpen(true)}><Icon name="plus" className="size-4" /> New request</Button>
        )} />

      {formOpen && (
        <ApplyLeaveForm
          onSent={() => { setFormOpen(false); load() }}
          onCancel={leaves && leaves.length > 0 ? () => setFormOpen(false) : undefined} />
      )}

      {failed && <ErrorCard title="Couldn't load your requests" reason={failed} onRetry={load} />}
      {!failed && !leaves && <section className="rounded-card border border-line bg-white shadow-card"><TableSkeleton rows={3} /></section>}

      {leaves && leaves.length > 0 && (
        <section aria-labelledby="my-requests" className="rounded-card border border-line bg-white shadow-card">
          <div className="border-b border-line px-5 py-4">
            <h2 id="my-requests" className="text-lg font-bold">My requests</h2>
            {/* Three counts in one hairline row */}
            <dl className="mt-3 grid grid-cols-3 divide-x divide-line">
              {[
                { label: 'Pending', value: n('PENDING'), cls: 'text-warning' },
                { label: 'Approved', value: n('APPROVED'), cls: 'text-success' },
                { label: 'Rejected', value: n('REJECTED'), cls: 'text-danger' },
              ].map((c) => (
                <div key={c.label} className="px-3 first:pl-0">
                  <dt className="text-xs text-muted">{c.label}</dt>
                  <dd className={`text-xl font-bold tabular-nums ${c.value ? c.cls : 'text-faint'}`}>{c.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <MyLeaveList leaves={leaves} />
        </section>
      )}

      {leaves?.length === 0 && !formOpen && (
        <section className="rounded-card border border-line bg-white shadow-card px-4">
          <EmptyState icon="calendar" title="You haven't asked for leave yet" help="Requests you send appear here with their status." />
        </section>
      )}
    </div>
  )
}

// One row per request: the answer (status) is on the right where the eye lands; dates and type on the left.
export function MyLeaveList({ leaves }: { leaves: LeaveItem[] }) {
  return (
    <ul className="divide-y divide-line">
      {leaves.map((l) => (
        <li key={l.id} className="flex items-start gap-4 px-5 py-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold tabular-nums">
              {rangeText(l.fromDate, l.toDate)}
              <span className="ml-2 font-normal text-muted">{daysText(dayCount(l.fromDate, l.toDate))}</span>
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted">
              <TypeChip type={l.type} />
              {l.reviewedBy && <span>by {l.reviewedBy.name}</span>}
            </div>
            {l.reason && <p className="mt-2 text-label text-muted">“{l.reason}”</p>}
          </div>
          <StatusBadge status={l.status} />
        </li>
      ))}
    </ul>
  )
}
