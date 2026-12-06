// Teachers (admin; "Managers" in offices). Same pattern as the Students page: search and status filter, a table,
// paging, and a row menu to edit, reset the password or deactivate.
import { useState } from 'react'
import type { Teacher } from '../api/contracts'
import { listTeacherAccounts, updateTeacher } from '../api/endpoints/people'
import { useAuth } from '../auth/AuthContext'
import { roleLabels } from '../lib/labels'
import { useApi } from '../lib/useApi'
import { useQuery } from '../lib/useQuery'
import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { DataTable } from '../components/DataTable'
import { DemoDataChip } from '../components/DemoDataChip'
import { FilterBar, FilterSelect, SearchBox } from '../components/FilterBar'
import { Icon } from '../components/Icon'
import { ResetPasswordDialog } from '../components/members/ResetPasswordDialog'
import { RowMenu } from '../components/members/RowMenu'
import { Modal } from '../components/Modal'
import { PageHeader } from '../components/PageHeader'
import { Pagination } from '../components/Pagination'
import { EmptyState, ErrorCard } from '../components/States'
import { StatusBadge } from '../components/StatusBadge'
import { TeacherDrawer } from '../components/teachers/TeacherDrawer'
import { useToast } from '../components/Toast'

const DEFAULTS = { search: '', status: '', page: '1', pageSize: '25' }

export default function Teachers() {
  const { user } = useAuth()
  const toast = useToast()
  const labels = roleLabels(user?.org.type ?? 'COLLEGE').MANAGER
  const { values: v, set, reset, active } = useQuery(DEFAULTS)
  const [drawer, setDrawer] = useState<Teacher | 'new' | null>(null)
  const [password, setPassword] = useState<Teacher | null>(null)
  const [off, setOff] = useState<Teacher | null>(null)
  const [busy, setBusy] = useState(false)
  const list = useApi(() => listTeacherAccounts({ search: v.search, status: (v.status || undefined) as 'ACTIVE', page: Number(v.page), pageSize: Number(v.pageSize) }), [v.search, v.status, v.page, v.pageSize])

  async function setActive(t: Teacher, on: boolean) {
    setBusy(true)
    try { await updateTeacher(t.id, { active: on }); toast.success(`${t.name} ${on ? 'activated' : 'deactivated'}`); setOff(null); list.reload() }
    catch (e) { toast.error((e as Error).message) } finally { setBusy(false) }
  }

  const menu = (t: Teacher) => <RowMenu label={`Actions for ${t.name}`} items={[
    { label: 'Edit', onSelect: () => setDrawer(t) },
    { label: 'Reset password', onSelect: () => setPassword(t) },
    { label: t.active ? 'Deactivate' : 'Activate', danger: t.active, onSelect: () => (t.active ? setOff(t) : setActive(t, true)) },
  ]} />
  const classNames = (t: Teacher) => t.classes.map((c) => c.name).join(', ') || 'No class'

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={labels.many} subtitle={[list.data ? `${list.data.total.toLocaleString()} ${(list.data.total === 1 ? labels.one : labels.many).toLowerCase()}` : ' ']}
        actions={<><DemoDataChip /><Button block={false} onClick={() => setDrawer('new')}><Icon name="plus" className="size-4" /> Add {labels.one.toLowerCase()}</Button></>} />
      <FilterBar active={active} onClear={reset}>
        <SearchBox value={v.search} onChange={(s) => set({ search: s })} placeholder="Name, ID or email" label={`Search ${labels.many.toLowerCase()}`} />
        <FilterSelect label="Status" value={v.status} onChange={(x) => set({ status: x })} any="Any status" options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'INACTIVE', label: 'Inactive' }]} />
      </FilterBar>

      {list.error ? <ErrorCard title={`Couldn't load ${labels.many.toLowerCase()}`} reason={list.error.message} onRetry={list.reload} /> : (
        <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
          <DataTable<Teacher> label={labels.many} rows={list.data?.items ?? []} loading={list.loading && !list.data} rowKey={(t) => t.id} onRowClick={setDrawer}
            columns={[
              { key: 'name', header: labels.one, render: (t) => <div className="flex items-center gap-3"><Avatar name={t.name} /><div className="min-w-0"><p className="truncate font-medium">{t.name}</p><p className="truncate text-xs text-muted">{t.email}</p></div></div> },
              { key: 'code', header: 'ID', hideBelow: 'md', render: (t) => <span className="whitespace-nowrap tabular-nums">{t.code ?? '—'}</span> },
              { key: 'classes', header: 'Classes', hideBelow: 'lg', render: (t) => <div className="flex flex-wrap gap-1">{t.classes.slice(0, 3).map((c) => <span key={c.id} className="rounded-xl bg-primary-light px-2 py-0.5 text-xs font-medium text-primary-deep">{c.name}</span>)}{t.classes.length > 3 && <span className="text-xs text-muted">+{t.classes.length - 3}</span>}{t.classes.length === 0 && <span className="text-xs text-muted">None</span>}</div> },
              { key: 'status', header: 'Status', hideBelow: 'md', render: (t) => <StatusBadge status={t.active ? 'ACTIVE' : 'INACTIVE'} /> },
              { key: 'menu', header: '', className: 'w-10', render: menu },
            ]}
            card={(t) => <div className="flex items-start justify-between gap-2"><div className="flex min-w-0 items-center gap-3"><Avatar name={t.name} /><div className="min-w-0"><p className="truncate font-medium">{t.name}</p><p className="truncate text-xs text-muted">{classNames(t)}{t.active ? '' : ' · Inactive'}</p></div></div>{menu(t)}</div>}
            empty={active ? <EmptyState title="No one matches these filters" action={<Button variant="secondary" block={false} onClick={reset}>Clear filters</Button>} />
              : <EmptyState icon="users" title={`No ${labels.many.toLowerCase()} yet`} help="Add one, then pick the classes they teach." action={<Button block={false} onClick={() => setDrawer('new')}>Add {labels.one.toLowerCase()}</Button>} />} />
          {list.data && list.data.total > 0 && <Pagination page={list.data.page} pageSize={list.data.pageSize} total={list.data.total} onPage={(p) => set({ page: String(p) })} onSize={(n) => set({ pageSize: String(n) })} />}
        </section>
      )}

      {drawer && <TeacherDrawer teacher={drawer === 'new' ? undefined : drawer} label={labels.one} onClose={() => setDrawer(null)} onSaved={() => { setDrawer(null); list.reload() }} />}
      {password && <ResetPasswordDialog member={password} onClose={() => setPassword(null)} />}
      <Modal open={!!off} danger title={`Deactivate ${off?.name}?`} confirmLabel="Deactivate" loading={busy} onConfirm={() => off && setActive(off, false)} onClose={() => setOff(null)}>
        They can’t log in until you activate them again. Their classes and history are kept.
      </Modal>
    </div>
  )
}
