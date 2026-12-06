// Students (plan D11; "Employees" etc. follow the organization type). Search, filters, sorting, paging (25/50/100),
// bulk actions (assign or remove from a class, print cards, reissue cards, activate / deactivate), add / edit, student report.
// Filters live in the URL. "Import from Excel" adds many people at once; a row's menu can also reset the password.
import { useState } from 'react'
import type { Student } from '../api/contracts'
import { listClasses, listDepartments } from '../api/endpoints/classes'
import { bulkStudents, cardsFor, listStudents, reissueCard } from '../api/endpoints/people'
import { useAuth } from '../auth/AuthContext'
import { pct, timeOf } from '../lib/format'
import { roleLabels } from '../lib/labels'
import { useApi } from '../lib/useApi'
import { useQuery } from '../lib/useQuery'
import { Avatar } from '../components/Avatar'
import { BulkBar, BulkButton } from '../components/BulkBar'
import { Button } from '../components/Button'
import { DataTable, type SortState } from '../components/DataTable'
import { DemoDataChip } from '../components/DemoDataChip'
import { FilterBar, FilterSelect, FilterToggle, SearchBox } from '../components/FilterBar'
import { StatusBadge } from '../components/StatusBadge'
import { Icon } from '../components/Icon'
import { ImportDrawer } from '../components/ImportDrawer'
import { ResetPasswordDialog } from '../components/members/ResetPasswordDialog'
import { RowMenu } from '../components/members/RowMenu'
import { Modal } from '../components/Modal'
import { PageHeader } from '../components/PageHeader'
import { Pagination } from '../components/Pagination'
import { printCards } from '../components/qr/printCards'
import { EmptyState, ErrorCard } from '../components/States'
import { StudentDrawer } from '../components/students/StudentDrawer'
import { StudentReportDrawer } from '../components/students/StudentReportDrawer'
import { useToast } from '../components/Toast'

const DEFAULTS = { search: '', classId: '', departmentId: '', status: '', card: '', custom: '', below: '', sort: 'name:asc', page: '1', pageSize: '25' }

export default function Students() {
  const { user } = useAuth()
  const toast = useToast()
  const labels = roleLabels(user?.org.type ?? 'COLLEGE').MEMBER
  const { values: v, set, reset, active } = useQuery(DEFAULTS)
  const [selected, setSelected] = useState<Set<number | string>>(new Set())
  const [drawer, setDrawer] = useState<Student | 'new' | null>(null)
  const [report, setReport] = useState<Student | null>(null)
  const [confirm, setConfirm] = useState<null | { kind: 'reissue' | 'deactivate'; ids: number[]; names: string }>(null)
  const [assign, setAssign] = useState<null | 'ASSIGN' | 'UNASSIGN'>(null)
  const [busy, setBusy] = useState(false)
  const [importing, setImporting] = useState(false)
  const [password, setPassword] = useState<Student | null>(null)

  const [key, dir] = v.sort.split(':')
  const list = useApi(() => listStudents({ search: v.search, classId: Number(v.classId) || undefined, departmentId: Number(v.departmentId) || undefined, status: (v.status || undefined) as 'ACTIVE', card: (v.card || undefined) as 'REISSUED', customTiming: v.custom === '1', below75: v.below === '1', sort: v.sort, page: Number(v.page), pageSize: Number(v.pageSize) }),
    [v.search, v.classId, v.departmentId, v.status, v.card, v.custom, v.below, v.sort, v.page, v.pageSize])
  const classes = useApi(() => listClasses({ pageSize: 100, status: 'ACTIVE' }), [])
  const depts = useApi(listDepartments, [])
  const ids = [...selected].map(Number)
  const rows = list.data?.items ?? []

  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true)
    try { await fn(); toast.success(ok); setSelected(new Set()); setConfirm(null); setAssign(null); list.reload() } catch (e) { toast.error((e as Error).message) } finally { setBusy(false) }
  }
  async function printSelected(of: number[]) {
    try { const c = await cardsFor(of); printCards(c.map((x) => ({ name: x.name, code: x.code, orgName: x.orgName, classes: x.classes, svg: x.svg }))) } catch (e) { toast.error((e as Error).message) }
  }
  // Offer only what would change something. A selection can include people from another page: then offer both.
  const picked = rows.filter((r) => selected.has(r.id))
  const unseen = picked.length < ids.length
  const names = (of: number[]) => (of.length === 1 ? rows.find((r) => r.id === of[0])?.name ?? 'this student' : `${of.length} students`)

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={labels.many} subtitle={[list.data ? `${list.data.total.toLocaleString()} ${list.data.total === 1 ? labels.one.toLowerCase() : labels.many.toLowerCase()}` : ' ']}
        actions={<><DemoDataChip /><Button variant="secondary" block={false} onClick={() => setImporting(true)}>Import from Excel</Button><Button block={false} onClick={() => setDrawer('new')}><Icon name="plus" className="size-4" /> Add {labels.one.toLowerCase()}</Button></>} />
      {/* Printing many cards: filter by class, select all, then "Print QR cards" in the bar that appears */}
      <FilterBar active={active} onClear={reset}>
        <SearchBox value={v.search} onChange={(s) => set({ search: s })} placeholder="Name, ID or email" label="Search students" />
        <FilterSelect label="Class" value={v.classId} onChange={(x) => set({ classId: x })} any="All classes" options={(classes.data?.items ?? []).map((c) => ({ value: String(c.id), label: c.name }))} />
        <FilterSelect label="Department" value={v.departmentId} onChange={(x) => set({ departmentId: x })} any="All departments" options={(depts.data ?? []).map((d) => ({ value: String(d.id), label: d.name }))} />
        <FilterSelect label="Status" value={v.status} onChange={(x) => set({ status: x })} any="Any status" options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }]} />
        <FilterSelect label="Card" value={v.card} onChange={(x) => set({ card: x })} any="Any card" options={[{ value: 'REISSUED', label: 'Reissued cards' }]} />
        <FilterToggle label="Custom timing" checked={v.custom === '1'} onChange={(on) => set({ custom: on ? '1' : '' })} />
        <FilterToggle label="Below 75%" checked={v.below === '1'} onChange={(on) => set({ below: on ? '1' : '' })} />
      </FilterBar>

      {list.error ? <ErrorCard title={`Couldn't load ${labels.many.toLowerCase()}`} reason={list.error.message} onRetry={list.reload} /> : (
        <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
          <DataTable<Student> label={labels.many} rows={rows} loading={list.loading && !list.data} rowKey={(s) => s.id} sort={{ key: key!, dir: dir as 'asc' | 'desc' } satisfies SortState} onSort={(s) => set({ sort: `${s.key}:${s.dir}` })}
            selected={selected} onSelect={setSelected} onRowClick={setReport}
            columns={[
              { key: 'name', header: labels.one, sort: 'name', render: (s) => <div className="flex items-center gap-3"><Avatar name={s.name} /><div className="min-w-0"><p className="truncate font-medium">{s.name}</p><p className="truncate text-xs text-muted">{s.email}</p></div></div> },
              { key: 'code', header: 'ID', sort: 'code', hideBelow: 'md', render: (s) => <span className="whitespace-nowrap tabular-nums">{s.code}</span> },
              { key: 'classes', header: 'Classes', hideBelow: 'lg', render: (s) => <div className="flex flex-wrap gap-1">{s.classes.slice(0, 2).map((c) => <span key={c.id} className="rounded-xl bg-primary-light px-2 py-0.5 text-xs font-medium text-primary-deep">{c.name}</span>)}{s.classes.length > 2 && <span className="text-xs text-muted">+{s.classes.length - 2}</span>}{s.classes.length === 0 && <span className="text-xs text-muted">None</span>}</div> },
              { key: 'rate', header: 'Rate', sort: 'rate', align: 'right', render: (s) => s.rate === null ? <span className="text-faint">—</span> : <span className={s.rate < 75 ? 'font-semibold text-danger' : ''} title={s.rate < 75 ? 'Below 75%: Short' : undefined}>{s.rate}%</span> },
              { key: 'last', header: 'Last check-in', sort: 'lastSeen', hideBelow: 'xl', render: (s) => <span className="text-[13px] tabular-nums text-muted">{s.lastCheckInAt ? new Date(s.lastCheckInAt).toLocaleDateString([], { day: 'numeric', month: 'short' }) + ' · ' + timeOf(s.lastCheckInAt) : '—'}</span> },
              { key: 'card', header: 'QR card', hideBelow: 'lg', render: (s) => !s.card ? <span className="text-[13px] font-medium text-warning">No card</span> : <span className="text-[13px] text-muted">{s.card.version > 1 ? `Reissued (v${s.card.version})` : 'Issued'}</span> },
              { key: 'status', header: 'Status', hideBelow: 'md', render: (s) => <StatusBadge status={s.active ? 'ACTIVE' : 'INACTIVE'} /> },
              { key: 'menu', header: '', className: 'w-10', render: (s) => <RowMenu label={`Actions for ${s.name}`} items={[
                { label: 'View attendance', onSelect: () => setReport(s) }, { label: 'Edit', onSelect: () => setDrawer(s) }, { label: 'Print QR card', onSelect: () => printSelected([s.id]) },
                { label: 'Reset password', onSelect: () => setPassword(s) },
                { label: 'Reissue QR card', onSelect: () => setConfirm({ kind: 'reissue', ids: [s.id], names: s.name }) },
                { label: s.active ? 'Deactivate' : 'Activate', danger: s.active, onSelect: () => (s.active ? setConfirm({ kind: 'deactivate', ids: [s.id], names: s.name }) : run(() => bulkStudents({ ids: [s.id], action: 'ACTIVATE' }), `${s.name} activated`)) }]} /> },
            ]}
            card={(s) => <div className="flex items-start justify-between gap-2"><div className="flex min-w-0 items-center gap-3"><Avatar name={s.name} /><div className="min-w-0"><p className="truncate font-medium">{s.name}</p><p className="truncate text-xs text-muted tabular-nums">{s.code} · {s.classes.map((c) => c.name).join(', ') || 'No class'}</p></div></div><span className="text-sm tabular-nums">{pct(s.rate)}</span></div>}
            empty={active ? <EmptyState title="No one matches these filters" action={<Button variant="secondary" block={false} onClick={reset}>Clear filters</Button>} />
              : <EmptyState icon="users" title={`No ${labels.many.toLowerCase()} yet`} help="Add one by hand, or import many from an Excel file." action={<Button block={false} onClick={() => setDrawer('new')}>Add {labels.one.toLowerCase()}</Button>} />} />
          {list.data && list.data.total > 0 && <Pagination page={list.data.page} pageSize={list.data.pageSize} total={list.data.total} onPage={(p) => set({ page: String(p) })} onSize={(n) => set({ pageSize: String(n) })} />}
        </section>
      )}

      <BulkBar count={selected.size} onClear={() => setSelected(new Set())}>
        <BulkButton onClick={() => setAssign('ASSIGN')}>Assign to class</BulkButton><BulkButton onClick={() => setAssign('UNASSIGN')}>Remove from class</BulkButton>
        <BulkButton onClick={() => printSelected(ids)}>Print QR cards</BulkButton><BulkButton onClick={() => setConfirm({ kind: 'reissue', ids, names: names(ids) })}>Reissue cards</BulkButton>
        {(unseen || picked.some((s) => !s.active)) && <BulkButton onClick={() => run(() => bulkStudents({ ids, action: 'ACTIVATE' }), 'Activated')}>Activate</BulkButton>}
        {(unseen || picked.some((s) => s.active)) && <BulkButton danger onClick={() => setConfirm({ kind: 'deactivate', ids, names: names(ids) })}>Deactivate</BulkButton>}
      </BulkBar>

      {drawer && <StudentDrawer student={drawer === 'new' ? undefined : drawer} label={labels.one} onClose={() => setDrawer(null)} onSaved={() => { setDrawer(null); list.reload() }} />}
      {importing && <ImportDrawer onClose={() => setImporting(false)} onDone={() => list.reload()} />}
      {password && <ResetPasswordDialog member={password} onClose={() => setPassword(null)} />}
      {report && <StudentReportDrawer student={report} onClose={() => setReport(null)} />}
      <Modal open={confirm?.kind === 'reissue'} danger title={`Reissue the QR card for ${confirm?.names}?`} confirmLabel="Reissue" loading={busy}
        onConfirm={() => confirm && run(async () => { for (const id of confirm.ids) await reissueCard(id) }, 'New card issued. Print it from the row menu.')} onClose={() => setConfirm(null)}>
        The old card stops working at once. Scans with it show “Card replaced”. This is written to the audit log.
      </Modal>
      <Modal open={confirm?.kind === 'deactivate'} danger title={`Deactivate ${confirm?.names}?`} confirmLabel="Deactivate" loading={busy}
        onConfirm={() => confirm && run(() => bulkStudents({ ids: confirm.ids, action: 'DEACTIVATE' }), 'Deactivated')} onClose={() => setConfirm(null)}>
        They can’t be marked and their card is rejected. You can activate them again.
      </Modal>
      <Modal open={!!assign} title={`${assign === 'ASSIGN' ? 'Assign' : 'Remove'} ${names(ids)} ${assign === 'ASSIGN' ? 'to' : 'from'} a class`} confirmLabel="Close" onConfirm={() => setAssign(null)} onClose={() => setAssign(null)}>
        <div className="mt-2 flex max-h-64 flex-col gap-2 overflow-auto">{(classes.data?.items ?? []).map((c) => <Button key={c.id} variant="secondary" loading={busy} onClick={() => run(() => bulkStudents({ ids, action: assign!, classId: c.id }), `${assign === 'ASSIGN' ? 'Assigned to' : 'Removed from'} ${c.name}`)}>{c.name}</Button>)}</div>
      </Modal>
    </div>
  )
}
