// Settings → Departments (plan D8): create, rename, archive, and set the department timing (it sits between the organization
// default and a class). Open a department to see its timing editor with "Inherit from Organization" values.
import { useState } from 'react'
import { createDepartment, listDepartments, updateDepartment } from '../../api/endpoints/classes'
import { ApiError } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { Button } from '../Button'
import { TextField } from '../form'
import { EmptyState, ErrorCard, Skeleton } from '../States'
import { TimingPanel } from '../timing/TimingPanel'
import { useToast } from '../Toast'

export function DepartmentsTab() {
  const toast = useToast()
  const { data, error, reload } = useApi(listDepartments, [])
  const [name, setName] = useState('')
  const [err, setErr] = useState('')
  const [open, setOpen] = useState<number | null>(null)
  const [renaming, setRenaming] = useState<{ id: number; name: string } | null>(null)

  async function add() {
    setErr('')
    try { await createDepartment(name); toast.success(`${name.trim()} added`); setName(''); reload() }
    catch (e) { if (e instanceof ApiError) setErr(e.fields.name ?? e.message); else throw e }
  }
  async function rename() {
    if (!renaming) return
    try { await updateDepartment(renaming.id, { name: renaming.name }); toast.success('Department renamed'); setRenaming(null); reload() } catch (e) { toast.error((e as Error).message) }
  }
  if (error) return <ErrorCard title="Couldn't load departments" reason={error.message} onRetry={reload} />
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <form onSubmit={(e) => { e.preventDefault(); add() }} className="flex items-start gap-3">
        <div className="max-w-sm flex-1"><TextField label="New department" value={name} onChange={(e) => setName(e.target.value)} error={err} placeholder="e.g. Computer Science" /></div>
        <Button block={false} className="mt-[26px]" type="submit" disabled={name.trim().length < 2}>Add department</Button>
      </form>
      {!data ? <Skeleton className="h-40 rounded-card" /> : data.length === 0 ? <EmptyState title="No departments yet" help="Classes belong to a department. Add your first one above." /> : (
        <ul className="flex flex-col gap-3">
          {data.map((d) => (
            <li key={d.id} className="overflow-hidden rounded-card border border-line bg-white shadow-card">
              <div className="flex flex-wrap items-center gap-3 px-4 py-3.5">
                {renaming?.id === d.id ? (
                  <><input aria-label="Department name" autoFocus value={renaming.name} onChange={(e) => setRenaming({ id: d.id, name: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && rename()} className="h-10 flex-1 rounded-control border border-line-strong px-3 text-sm outline-none focus:border-primary" />
                    <Button block={false} onClick={rename}>Save</Button><Button variant="secondary" block={false} onClick={() => setRenaming(null)}>Cancel</Button></>
                ) : (
                  <><div className="min-w-0 flex-1"><p className={`text-sm font-semibold ${d.archived ? 'text-muted line-through' : ''}`}>{d.name}</p><p className="text-xs text-muted">{d.classCount} {d.classCount === 1 ? 'class' : 'classes'}</p></div>
                    {/* Three actions of the same weight; Archive is grey so it is not hit by mistake */}
                    <Button variant="ghost" block={false} aria-expanded={open === d.id} onClick={() => setOpen(open === d.id ? null : d.id)}>{open === d.id ? 'Hide timing' : 'Timing'}</Button>
                    <Button variant="ghost" block={false} onClick={() => setRenaming({ id: d.id, name: d.name })}>Rename</Button>
                    <Button variant="ghost" block={false} className="text-muted! hover:text-ink!" onClick={() => updateDepartment(d.id, { archived: !d.archived }).then(reload)}>{d.archived ? 'Restore' : 'Archive'}</Button></>
                )}
              </div>
              {open === d.id && <div className="border-t border-line bg-surface-soft p-5"><TimingPanel scope="DEPARTMENT" scopeId={d.id} title={`Timing for ${d.name}`} /></div>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
