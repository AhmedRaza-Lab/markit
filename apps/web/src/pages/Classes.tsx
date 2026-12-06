// Classes list (plan D6). An admin sees every class, a teacher sees the classes they teach ("My classes").
// Search, department, teacher, status and "needs attention" filters live in the URL; sorting and paging are server-side.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { ClassGroup } from '../api/contracts'
import { archiveClass, listClasses, listDepartments, listTeachers, updateClass } from '../api/endpoints/classes'
import { useAuth } from '../auth/AuthContext'
import { pct, timeOf } from '../lib/format'
import { useQuery } from '../lib/useQuery'
import { useApi } from '../lib/useApi'
import { Avatar } from '../components/Avatar'
import { BulkBar, BulkButton } from '../components/BulkBar'
import { Button } from '../components/Button'
import { ClassDrawer } from '../components/classes/ClassDrawer'
import { DataTable, type SortState } from '../components/DataTable'
import { FilterBar, FilterSelect, FilterToggle, SearchBox } from '../components/FilterBar'
import { Icon } from '../components/Icon'
import { RowMenu } from '../components/members/RowMenu'
import { Modal } from '../components/Modal'
import { PageHeader } from '../components/PageHeader'
import { Pagination } from '../components/Pagination'
import { EmptyState, ErrorCard } from '../components/States'
import { StatusBadge } from '../components/StatusBadge'
import { useToast } from '../components/Toast'
import { DemoDataChip } from '../components/DemoDataChip'

const DEFAULTS = { search: '', departmentId: '', teacherId: '', status: 'ACTIVE', attention: '', sort: 'name:asc', page: '1', pageSize: '25' }

export default function Classes() {
  const { user } = useAuth()
  const admin = user?.role === 'ADMIN'
  const navigate = useNavigate()
  const toast = useToast()
  const { values: v, set, reset, active } = useQuery(DEFAULTS)
  const [selected, setSelected] = useState<Set<number | string>>(new Set())
  const [drawer, setDrawer] = useState<ClassGroup | 'new' | null>(null)
  const [confirm, setConfirm] = useState<ClassGroup[] | null>(null)
  const [moving, setMoving] = useState(false)
  const [busy, setBusy] = useState(false)

  const [key, dir] = v.sort.split(':')
  const list = useApi(() => listClasses({ search: v.search, departmentId: Number(v.departmentId) || undefined, teacherId: Number(v.teacherId) || undefined, status: v.status as 'ACTIVE', attention: v.attention === '1', sort: v.sort, page: Number(v.page), pageSize: Number(v.pageSize) }),
    [v.search, v.departmentId, v.teacherId, v.status, v.attention, v.sort, v.page, v.pageSize])
  const depts = useApi(listDepartments, [])
  const teachers = useApi(listTeachers, [])
  const label = admin ? 'Classes' : 'My classes'

  async function archive(items: ClassGroup[]) {
    setBusy(true)
    try { await Promise.all(items.map((c) => archiveClass(c.id, v.status !== 'ARCHIVED'))); toast.success(`${items.length} ${items.length === 1 ? 'class' : 'classes'} ${v.status === 'ARCHIVED' ? 'restored' : 'archived'}`); setSelected(new Set()); setConfirm(null); list.reload() }
    catch (e) { toast.error((e as Error).message) } finally { setBusy(false) }
  }
  async function moveTo(departmentId: number) {
    setBusy(true)
    try { await Promise.all([...selected].map((id) => updateClass(Number(id), { departmentId }))); toast.success('Department changed'); setSelected(new Set()); setMoving(false); list.reload() }
    catch (e) { toast.error((e as Error).message) } finally { setBusy(false) }
  }

  const cols = [
    { key: 'name', header: 'Class', sort: 'name', render: (c: ClassGroup) => (
      <div className="min-w-0"><p className="truncate font-medium">{c.name}</p>
        {/* Below 1280 px the Department column is hidden, so the department joins the second line */}
        <p className="truncate text-xs text-muted">{[c.code, c.room].filter(Boolean).join(' · ') || '—'}<span className="xl:hidden">{c.departmentName ? ` · ${c.departmentName}` : ''}</span></p></div>) },
    { key: 'dept', header: 'Department', hideBelow: 'xl' as const, render: (c: ClassGroup) => <span className="block max-w-48 truncate text-muted" title={c.departmentName ?? undefined}>{c.departmentName ?? '—'}</span> },
    { key: 'teachers', header: 'Teachers', hideBelow: 'xl' as const, render: (c: ClassGroup) => (
      <div className="flex items-center gap-2"><div className="flex -space-x-2">{c.teachers.slice(0, 3).map((t) => <span key={t.id} title={t.name} className="rounded-full ring-2 ring-white"><Avatar name={t.name} size="sm" /></span>)}</div>
        <span className="max-w-32 truncate text-xs text-muted">{c.teachers.map((t) => t.name).join(', ') || 'No teacher'}</span></div>) },
    { key: 'students', header: 'Students', sort: 'students', align: 'right' as const, render: (c: ClassGroup) => c.studentCount },
    { key: 'today', header: 'Today', render: (c: ClassGroup) => <TodayCell c={c} /> },
    { key: 'timing', header: 'Timing', hideBelow: 'xl' as const, render: (c: ClassGroup) => <span className="text-xs text-muted tabular-nums">{c.timingShort}</span> },
    { key: 'rate', header: 'This month', sort: 'rate', align: 'right' as const, render: (c: ClassGroup) => (
      <span className={c.monthRate !== null && c.monthRate < 75 ? 'font-semibold text-danger' : ''}>{pct(c.monthRate)}</span>) },
    { key: 'menu', header: '', className: 'w-10', render: (c: ClassGroup) => (
      <RowMenu label={`Actions for ${c.name}`} items={[
        { label: 'Open', onSelect: () => navigate(`/classes/${c.id}`) }, { label: 'Edit', onSelect: () => setDrawer(c) },
        { label: c.archived ? 'Restore' : 'Archive', danger: !c.archived, onSelect: () => (c.archived ? archive([c]) : setConfirm([c])) }]} />) },
  ]

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={label} subtitle={[list.data ? `${list.data.total} ${list.data.total === 1 ? 'class' : 'classes'}` : ' ']}
        actions={<><DemoDataChip /><Button block={false} onClick={() => setDrawer('new')}><Icon name="plus" className="size-4" /> New class</Button></>} />
      <FilterBar active={active} onClear={reset}>
        <SearchBox value={v.search} onChange={(s) => set({ search: s })} placeholder="Search class or label" label="Search classes" />
        <FilterSelect label="Department" value={v.departmentId} onChange={(x) => set({ departmentId: x })} any="All departments" options={(depts.data ?? []).map((d) => ({ value: String(d.id), label: d.name }))} />
        {admin && <FilterSelect label="Teacher" value={v.teacherId} onChange={(x) => set({ teacherId: x })} any="All teachers" options={(teachers.data ?? []).map((d) => ({ value: String(d.id), label: d.name }))} />}
        <FilterSelect label="Status" value={v.status === 'ACTIVE' ? '' : v.status} onChange={(x) => set({ status: x || 'ACTIVE' })} any="Active classes" options={[{ value: 'ARCHIVED', label: 'Archived classes' }, { value: 'ALL', label: 'All classes' }]} />
        <FilterToggle label="Needs attention" checked={v.attention === '1'} onChange={(on) => set({ attention: on ? '1' : '' })} />
      </FilterBar>

      {list.error ? <ErrorCard title="Couldn't load classes" reason={list.error.message} onRetry={list.reload} /> : (
        <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
          <DataTable label="Classes" rows={list.data?.items ?? []} loading={list.loading && !list.data} rowKey={(c) => c.id}
            sort={{ key: key!, dir: dir as 'asc' | 'desc' } satisfies SortState} onSort={(s) => set({ sort: `${s.key}:${s.dir}` })}
            selected={admin ? selected : undefined} onSelect={setSelected} onRowClick={(c) => navigate(`/classes/${c.id}`)} columns={cols}
            card={(c) => (
              <div className="flex flex-col gap-1"><div className="flex items-start justify-between gap-2"><p className="font-semibold">{c.name}</p><span className="text-sm tabular-nums">{pct(c.monthRate)}</span></div>
                <p className="text-xs text-muted">{c.departmentName} · {c.studentCount} students</p><TodayCell c={c} /></div>)}
            empty={active
              ? <EmptyState title="No class matches these filters" action={<Button variant="secondary" block={false} onClick={reset}>Clear filters</Button>} />
              : <EmptyState icon="users" title={admin ? 'No classes yet' : 'You do not teach any class yet'} help={admin ? 'Create your first class, then add students and a schedule.' : 'Create a class you will teach, or ask an admin to add you to one.'} action={<Button block={false} onClick={() => setDrawer('new')}>New class</Button>} />} />
          {list.data && list.data.total > 0 && <Pagination page={list.data.page} pageSize={list.data.pageSize} total={list.data.total} onPage={(p) => set({ page: String(p) })} onSize={(n) => set({ pageSize: String(n) })} />}
        </section>
      )}

      <BulkBar count={selected.size} onClear={() => setSelected(new Set())}>
        <BulkButton onClick={() => setMoving(true)}>Move to department</BulkButton>
        <BulkButton danger onClick={() => setConfirm((list.data?.items ?? []).filter((c) => selected.has(c.id)))}>{v.status === 'ARCHIVED' ? 'Restore' : 'Archive'}</BulkButton>
      </BulkBar>

      {drawer && <ClassDrawer cls={drawer === 'new' ? undefined : drawer} onClose={() => setDrawer(null)} onSaved={(c) => { setDrawer(null); list.reload(); if (drawer === 'new') navigate(`/classes/${c.id}`) }} />}
      <Modal open={!!confirm} title={`Archive ${confirm?.length === 1 ? confirm[0]!.name : `${confirm?.length} classes`}?`} confirmLabel="Archive" danger loading={busy} onConfirm={() => confirm && archive(confirm)} onClose={() => setConfirm(null)}>
        History is kept. New sessions can’t start for an archived class, and you can restore it later from the Archived filter.
      </Modal>
      <Modal open={moving} title={`Move ${selected.size} ${selected.size === 1 ? 'class' : 'classes'} to a department`} confirmLabel="Close" onConfirm={() => setMoving(false)} onClose={() => setMoving(false)}>
        <div className="mt-2 flex flex-col gap-2">{(depts.data ?? []).map((d) => <Button key={d.id} variant="secondary" loading={busy} onClick={() => moveTo(d.id)}>{d.name}</Button>)}</div>
      </Modal>
    </div>
  )
}

function TodayCell({ c }: { c: ClassGroup }) {
  const t = c.today
  if (!t || t.status === 'NONE') return <span className="text-xs text-muted">No class today</span>
  return (
    <span className="inline-flex items-center gap-2">
      <StatusBadge status={t.status} />
      {t.startsAt && <span className="text-xs text-muted tabular-nums">{timeOf(t.startsAt)}</span>}
    </span>
  )
}
