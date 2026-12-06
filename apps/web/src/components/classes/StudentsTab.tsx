// Class detail → Students and Teachers (plan D7). Students: search, sort, select, add (search or Excel), remove, move,
// print QR cards. Teachers: add and remove; an admin can edit any class, a teacher only their own and may add co-teachers.
import { useMemo, useState } from 'react'
import { readSheet } from 'read-excel-file/browser'
import type { ClassGroup, EnrollmentRow } from '../../api/contracts'
import { changeEnrollments, listClasses, listEnrollments, listTeachers } from '../../api/endpoints/classes'
import { cardsFor, listStudents } from '../../api/endpoints/people'
import { pct } from '../../lib/format'
import { useApi } from '../../lib/useApi'
import { Avatar } from '../Avatar'
import { BulkBar, BulkButton } from '../BulkBar'
import { Button } from '../Button'
import { DataTable, type SortState } from '../DataTable'
import { EntityPicker } from '../EntityPicker'
import { SearchBox } from '../FilterBar'
import { Modal } from '../Modal'
import { printCards } from '../qr/printCards'
import { EmptyState, ErrorCard } from '../States'
import { useToast } from '../Toast'

export function StudentsTab({ cls, onChanged }: { cls: ClassGroup; onChanged: () => void }) {
  const toast = useToast()
  const { data, error, loading, reload } = useApi(() => listEnrollments(cls.id), [cls.id])
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<SortState>({ key: 'name', dir: 'asc' })
  const [selected, setSelected] = useState<Set<number | string>>(new Set())
  const [remove, setRemove] = useState<number[] | null>(null)
  const [move, setMove] = useState<number[] | null>(null)
  const [busy, setBusy] = useState(false)
  const classes = useApi(() => listClasses({ pageSize: 100 }), [])

  const students = useMemo(() => {
    const q = search.toLowerCase()
    const rows = (data ?? []).filter((r) => r.role === 'MEMBER' && (!q || r.user.name.toLowerCase().includes(q) || (r.user.code ?? '').toLowerCase().includes(q)))
    const m = sort.dir === 'asc' ? 1 : -1
    return rows.sort((a, b) => (sort.key === 'rate' ? ((a.rate ?? -1) - (b.rate ?? -1)) * m : sort.key === 'code' ? (a.user.code ?? '').localeCompare(b.user.code ?? '') * m : a.user.name.localeCompare(b.user.name) * m))
  }, [data, search, sort])

  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true)
    try { await fn(); toast.success(ok); setSelected(new Set()); setRemove(null); setMove(null); reload(); onChanged() }
    catch (e) { toast.error((e as Error).message) } finally { setBusy(false) }
  }
  async function fromExcel(file: File) {
    try {
      const rows = await readSheet(file)
      const codes = new Set(rows.flat().map((c) => String(c ?? '').trim().toLowerCase()).filter(Boolean))
      const all = await listStudents({ pageSize: 500 })
      const found = all.items.filter((s) => codes.has((s.code ?? '').toLowerCase()) && !(data ?? []).some((e) => e.user.id === s.id))
      if (!found.length) { toast.info('No new students found. The file needs a column with student IDs.'); return }
      await run(() => changeEnrollments(cls.id, { add: found.map((s) => s.id) }), `${found.length} students added`)
    } catch { toast.error('Could not read that file. Use an .xlsx file with a column of student IDs.') }
  }
  async function printSelected() {
    try {
      const cards = await cardsFor([...selected].map(Number))
      printCards(cards.map((c) => ({ name: c.name, code: c.code, orgName: c.orgName, classes: c.classes, svg: c.svg })))
    } catch (e) { toast.error((e as Error).message) }
  }

  if (error) return <ErrorCard title="Couldn't load the students" reason={error.message} onRetry={reload} />
  const ids = [...selected].map(Number)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox value={search} onChange={setSearch} placeholder="Search name or ID" label="Search students in this class" />
        <div className="min-w-64 flex-1">
          <EntityPicker label="Add students" hideLabel placeholder="Add a student by name or ID"
            exclude={(data ?? []).map((e) => e.user.id)}
            search={async (q) => (await listStudents({ search: q, pageSize: 8, status: 'ACTIVE' })).items.map((s) => ({ id: s.id, name: s.name, sub: s.code }))}
            onPick={(e) => run(() => changeEnrollments(cls.id, { add: [e.id] }), `${e.name} added`)} />
        </div>
        <label className="inline-flex h-10 cursor-pointer items-center rounded-[10px] border border-line bg-white px-4 text-sm font-semibold hover:bg-primary-subtled focus-within:outline-2 focus-within:outline-primary">
          Add from Excel
          <input type="file" accept=".xlsx" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) fromExcel(f); e.target.value = '' }} />
        </label>
      </div>
      <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
        <DataTable label="Students in this class" rows={students} loading={loading && !data} rowKey={(r) => r.user.id} sort={sort} onSort={setSort} selected={selected} onSelect={setSelected}
          columns={[
            // "Inactive" shows only when it is true; an "Active" label on every row said nothing.
            { key: 'name', header: 'Student', sort: 'name', render: (r: EnrollmentRow) => <div className="flex items-center gap-3"><Avatar name={r.user.name} /><div className="min-w-0"><p className="flex items-center gap-2 truncate font-medium">{r.user.name}{!r.active && <InactiveBadge />}</p><p className="text-xs text-muted tabular-nums">{r.user.code}</p></div></div> },
            { key: 'timing', header: 'Timing', hideBelow: 'md', render: (r: EnrollmentRow) => r.hasCustomTiming ? <span className="text-[13px] font-medium text-warning">Custom timing</span> : <span className="text-[13px] text-muted">Class timing</span> },
            { key: 'rate', header: 'Rate', sort: 'rate', align: 'right', render: (r: EnrollmentRow) => <span className={r.rate !== null && r.rate < 75 ? 'font-semibold text-danger' : ''}>{pct(r.rate)}</span> },
            { key: 'x', header: '', className: 'w-24 text-right', render: (r: EnrollmentRow) => <button type="button" aria-label={`Remove ${r.user.name} from ${cls.name}`} onClick={() => setRemove([r.user.id])} className="rounded-md px-2 py-1.5 text-[13px] font-medium text-muted hover:bg-danger-subtle hover:text-danger focus-visible:outline-3 focus-visible:outline-focus">Remove</button> },
          ]}
          card={(r) => <div className="flex items-center gap-3"><Avatar name={r.user.name} /><div className="min-w-0 flex-1"><p className="flex items-center gap-2 truncate font-medium">{r.user.name}{!r.active && <InactiveBadge />}</p><p className="text-xs text-muted tabular-nums">{r.user.code} · {pct(r.rate)}{r.hasCustomTiming ? ' · Custom timing' : ''}</p></div></div>}
          empty={<EmptyState icon="users" title={search ? 'No student matches' : 'No one is enrolled yet'} help={search ? undefined : 'Search above to add students, or add many from an Excel file.'} />} />
      </div>
      <BulkBar count={selected.size} onClear={() => setSelected(new Set())}>
        <BulkButton onClick={() => setMove(ids)}>Move to another class</BulkButton>
        <BulkButton onClick={printSelected}>Print QR cards</BulkButton>
        <BulkButton danger onClick={() => setRemove(ids)}>Remove</BulkButton>
      </BulkBar>
      <Modal open={!!remove} danger title={`Remove ${remove?.length === 1 ? 'this student' : `${remove?.length} students`}?`} confirmLabel="Remove" loading={busy}
        onConfirm={() => remove && run(() => changeEnrollments(cls.id, { remove }), 'Removed from the class')} onClose={() => setRemove(null)}>
        They stay in MarkIt and keep their attendance history, but leave {cls.name}.
      </Modal>
      <Modal open={!!move} title={`Move ${move?.length} to another class`} confirmLabel="Close" onConfirm={() => setMove(null)} onClose={() => setMove(null)}>
        <div className="mt-2 flex max-h-64 flex-col gap-2 overflow-auto">
          {(classes.data?.items ?? []).filter((c) => c.id !== cls.id).map((c) => <Button key={c.id} variant="secondary" loading={busy} onClick={() => move && run(() => changeEnrollments(cls.id, { remove: move, moveTo: c.id }), `Moved to ${c.name}`)}>{c.name}</Button>)}
        </div>
      </Modal>
    </div>
  )
}

const InactiveBadge = () => <span className="inline-flex h-5 items-center rounded-xl bg-notyet-subtle px-2 text-[11px] font-semibold text-notyet-inkd">Inactive</span>

export function TeachersTab({ cls, onChanged }: { cls: ClassGroup; onChanged: () => void }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  async function save(ids: number[], ok: string) {
    setBusy(true)
    try { await changeEnrollments(cls.id, { teachers: ids }); toast.success(ok); onChanged() } catch (e) { toast.error((e as Error).message) } finally { setBusy(false) }
  }
  const ids = cls.teachers.map((t) => t.id)
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <div className="max-w-sm">
        <EntityPicker label="Add a teacher" placeholder="Search teachers" exclude={ids}
          search={async (q) => (await listTeachers()).filter((t) => t.name.toLowerCase().includes(q.toLowerCase())).map((t) => ({ id: t.id, name: t.name, sub: t.code }))}
          onPick={(e) => save([...ids, e.id], `${e.name} added`)} />
      </div>
      {cls.teachers.length === 0 ? <EmptyState title="No teacher yet" help="Add a teacher so they can start sessions for this class." /> : (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white shadow-card">
          {cls.teachers.map((t) => (
            <li key={t.id} className="flex items-center gap-3 px-4 py-3"><Avatar name={t.name} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{t.name}</p><p className="text-xs text-muted">{t.code}</p></div>
              <Button variant="secondary" block={false} loading={busy} disabled={ids.length === 1} title={ids.length === 1 ? 'A class needs at least one teacher' : undefined} onClick={() => save(ids.filter((x) => x !== t.id), `${t.name} removed`)}>Remove</Button></li>
          ))}
        </ul>
      )}
    </div>
  )
}
