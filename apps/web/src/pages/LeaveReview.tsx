// Admin / teacher: review leave requests (spec S17, Figma 15). A teacher only sees members of their own classes;
// the server decides. Tabs Pending / Approved / Rejected show counts from the lists we load (up to 200 each).
// Pending cards can be approved or rejected one by one or together (bulk), always after a confirm dialog.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { api } from '../lib/api'
import { roleLabels } from '../lib/labels'
import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { Modal } from '../components/Modal'
import { PageHeader } from '../components/PageHeader'
import { EmptyState, ErrorCard, Skeleton } from '../components/States'
import { Tabs } from '../components/Tabs'
import { useToast } from '../components/Toast'
import { RequestCard } from '../components/leave/RequestCard'
import { dayCount, daysText, LEAVE_TYPES, rangeText, type LeaveItem, type LeaveType } from '../components/leave/leaveShared'

const STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const
type Tab = (typeof STATUSES)[number]
type Lists = Record<Tab, LeaveItem[]>
type Confirm = { action: 'approve' | 'reject'; items: LeaveItem[] }

const EMPTY: Record<Tab, { title: string; help: string }> = {
  PENDING: { title: 'No requests waiting', help: 'New leave requests appear here for you to review.' },
  APPROVED: { title: 'No approved requests yet', help: 'Requests you approve are listed here.' },
  REJECTED: { title: 'No rejected requests', help: 'Requests you reject are listed here.' },
}

export default function LeaveReview() {
  const { user } = useAuth()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('PENDING')
  const [lists, setLists] = useState<Lists | null>(null)
  const [failed, setFailed] = useState('')
  const [search, setSearch] = useState('')
  const [type, setType] = useState<LeaveType | ''>('')
  const [sort, setSort] = useState<'NEWEST' | 'START'>('NEWEST')
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [confirm, setConfirm] = useState<Confirm | null>(null)
  const [busy, setBusy] = useState(false)

  // Load the three lists together, so every tab can show its count
  const load = useCallback(() => {
    setFailed('')
    return Promise.all(STATUSES.map((s) => api<{ leaves: LeaveItem[] }>(`/leaves?status=${s}`)))
      .then(([p, a, r]) => setLists({ PENDING: p!.leaves, APPROVED: a!.leaves, REJECTED: r!.leaves }))
      .catch((e: Error) => setFailed(e.message))
  }, [])
  useEffect(() => {
    load()
  }, [load])

  // Search + type filter + sort, done in the browser on the loaded list
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = (lists?.[tab] ?? []).filter(
      (l) => (!type || l.type === type) && (!q || l.user.name.toLowerCase().includes(q) || (l.user.code ?? '').toLowerCase().includes(q)),
    )
    return sort === 'START' ? [...list].sort((a, b) => a.fromDate.localeCompare(b.fromDate)) : list // the API sends newest first
  }, [lists, tab, search, type, sort])

  if (!user) return null
  const memberLabel = roleLabels(user.org.type).MEMBER.one

  function changeTab(t: Tab) {
    setTab(t)
    setSelected(new Set())
  }

  function toggle(id: number) {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelected(next)
  }

  // Send approve / reject for each request in the dialog, one after another (no bulk endpoint in the API)
  async function decide() {
    if (!confirm) return
    const { action, items } = confirm
    setBusy(true)
    let done = 0
    let lastError = ''
    for (const l of items) {
      try {
        await api(`/leaves/${l.id}/${action}`, 'POST')
        done++
      } catch (e) {
        lastError = (e as Error).message
      }
    }
    setBusy(false)
    setConfirm(null)
    setSelected(new Set())
    await load()
    window.dispatchEvent(new Event('leaves-changed')) // tells the sidebar badge to refresh

    if (done > 0) {
      const one = items[0]!
      if (items.length === 1)
        toast.success(action === 'approve'
          ? `Approved — ${one.user.name} is on leave ${rangeText(one.fromDate, one.toDate)}`
          : `Rejected leave request from ${one.user.name}`)
      else toast.success(`${action === 'approve' ? 'Approved' : 'Rejected'} ${done} of ${items.length} requests`)
    }
    if (lastError) toast.error(lastError)
  }

  const pendingVisible = tab === 'PENDING' ? visible : []
  const allSelected = pendingVisible.length > 0 && pendingVisible.every((l) => selected.has(l.id))
  const selectedItems = pendingVisible.filter((l) => selected.has(l.id))
  const anyFilter = search.trim() !== '' || type !== ''

  return (
    <div className="flex max-w-4xl flex-col">
      <PageHeader title="Leave requests" subtitle={['Review and approve leave applications']} />

      {failed && <ErrorCard title="Couldn't load leave requests" reason={failed} onRetry={load} />}

      {!failed && (
        <div className="flex flex-col gap-4">
          <Tabs style="pill" label="Leave status" value={tab} onChange={changeTab}
            items={STATUSES.map((s) => ({ value: s, label: s.charAt(0) + s.slice(1).toLowerCase(), count: lists?.[s].length }))} />

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-48 flex-1">
              <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" />
              <label htmlFor="leave-search" className="sr-only">Search by name or ID</label>
              <input id="leave-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or ID"
                className="h-10 w-full rounded-[10px] border border-line-strong bg-white pr-3 pl-9 text-sm outline-none placeholder:text-faint focus:border-primary focus:ring-2 focus:ring-primary/20 max-md:h-11" />
            </div>
            <label className="flex items-center gap-2 text-sm text-muted">
              Type
              <select value={type} onChange={(e) => setType(e.target.value as LeaveType | '')}
                className="h-10 rounded-[10px] border border-line-strong bg-white px-2 text-sm text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 max-md:h-11">
                <option value="">All types</option>
                {LEAVE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm text-muted">
              Sort
              <select value={sort} onChange={(e) => setSort(e.target.value as 'NEWEST' | 'START')}
                className="h-10 rounded-[10px] border border-line-strong bg-white px-2 text-sm text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 max-md:h-11">
                <option value="NEWEST">Newest first</option>
                <option value="START">Start date</option>
              </select>
            </label>
          </div>

          {/* Bulk bar (pending tab only) */}
          {tab === 'PENDING' && pendingVisible.length > 1 && (
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white px-4 py-2.5 text-sm">
              <label className="flex items-center gap-2 font-medium">
                <input type="checkbox" className="size-4 accent-primary" checked={allSelected}
                  onChange={() => setSelected(allSelected ? new Set() : new Set(pendingVisible.map((l) => l.id)))} />
                Select all shown
              </label>
              {selectedItems.length > 0 && (
                <>
                  <span className="text-muted tabular-nums">{selectedItems.length} selected</span>
                  <div className="ml-auto flex gap-2">
                    <Button variant="secondary" block={false} className="h-9" onClick={() => setConfirm({ action: 'reject', items: selectedItems })}>
                      Reject selected
                    </Button>
                    <Button variant="success" block={false} className="h-9" onClick={() => setConfirm({ action: 'approve', items: selectedItems })}>
                      Approve selected
                    </Button>
                  </div>
                </>
              )}
            </div>
          )}

          {!lists && <CardsSkeleton />}
          {lists && visible.length === 0 && (
            <div className="rounded-2xl border border-line bg-white px-4">
              {anyFilter
                ? <EmptyState icon="search" title="No requests match" help="Try another name or type." />
                : <EmptyState icon="inbox" title={EMPTY[tab].title} help={EMPTY[tab].help} />}
            </div>
          )}
          {visible.map((l) => (
            <RequestCard key={l.id} leave={l} memberLabel={memberLabel} selected={selected.has(l.id)}
              onSelect={() => toggle(l.id)}
              onApprove={() => setConfirm({ action: 'approve', items: [l] })}
              onReject={() => setConfirm({ action: 'reject', items: [l] })} />
          ))}
        </div>
      )}

      <Modal open={!!confirm} onClose={() => !busy && setConfirm(null)} loading={busy}
        danger={confirm?.action === 'reject'} success={confirm?.action === 'approve'}
        confirmLabel={confirm?.action === 'approve' ? 'Approve' : 'Reject'}
        title={confirmTitle(confirm)} onConfirm={decide}>
        {confirm?.action === 'approve'
          ? 'Absent days inside these dates will become Leave.'
          : `${confirm && confirm.items.length > 1 ? 'They' : 'The person'} will see the request as Rejected.`}
      </Modal>
    </div>
  )
}

// "Approve 2 days for Ali Raza?" / "Reject 3 requests?"
function confirmTitle(c: Confirm | null) {
  if (!c) return ''
  const verb = c.action === 'approve' ? 'Approve' : 'Reject'
  if (c.items.length > 1) return `${verb} ${c.items.length} requests?`
  const l = c.items[0]!
  return c.action === 'approve'
    ? `Approve ${daysText(dayCount(l.fromDate, l.toDate))} for ${l.user.name}?`
    : `Reject leave for ${l.user.name}?`
}

function CardsSkeleton() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-4">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-5">
          <div className="flex items-center gap-3">
            <Skeleton className="size-10 rounded-full" />
            <Skeleton className="h-4 w-40" />
          </div>
          <Skeleton className="h-4 w-56" />
          <Skeleton className="h-4 w-full" />
        </div>
      ))}
    </div>
  )
}
