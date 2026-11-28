// Settings → Classes card (spec S13): classes grouped by department, with member counts.
// Add a class (name + optional department), rename one in place, or delete one after a confirm dialog.
// Offices and "Other" organizations see the word "group" instead of "class".
import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { api, ApiError } from '../lib/api'
import { Button } from './Button'
import { Card } from './Card'
import { Input } from './Input'
import { Modal } from './Modal'
import { EmptyState, ErrorCard, TableSkeleton } from './States'
import { useToast } from './Toast'

type Group = { id: number; name: string; department: string | null; _count: { memberships: number } }

const NO_DEPARTMENT = 'Other'

export function Groups() {
  const { user } = useAuth()
  const toast = useToast()
  const office = user?.org.type === 'OFFICE' || user?.org.type === 'OTHER'
  const word = office ? 'group' : 'class'
  const Word = office ? 'Group' : 'Class'

  const [groups, setGroups] = useState<Group[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [newName, setNewName] = useState('')
  const [newDepartment, setNewDepartment] = useState('')
  const [addError, setAddError] = useState('')
  const [adding, setAdding] = useState(false)
  const [editId, setEditId] = useState<number | null>(null)
  const [editName, setEditName] = useState('')
  const [editError, setEditError] = useState('')
  const [toDelete, setToDelete] = useState<Group | null>(null)
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)

  function load() {
    setLoadError('')
    return api<{ groups: Group[] }>('/groups')
      .then((r) => setGroups(r.groups))
      .catch((err) => setLoadError(err instanceof ApiError ? err.message : 'Something went wrong'))
  }
  useEffect(() => {
    load()
  }, [])

  // A 409 from add/rename means the name is taken.
  const nameMessage = (err: ApiError, name: string) =>
    err.status === 409 ? `There's already a ${word} called ${name}.` : (err.fields.name ?? err.message)

  async function add() {
    const name = newName.trim()
    if (!name) return setAddError(`Enter a name for the ${word}.`)
    setAddError('')
    setAdding(true)
    try {
      await api('/groups', 'POST', { name, department: newDepartment.trim() || null })
      setNewName('')
      toast.success(`${Word} added`)
      await load()
    } catch (err) {
      if (err instanceof ApiError) setAddError(nameMessage(err, name))
    } finally {
      setAdding(false)
    }
  }

  async function rename(id: number) {
    const name = editName.trim()
    if (!name) return setEditError('Enter a name.')
    try {
      await api(`/groups/${id}`, 'PATCH', { name })
      setEditId(null)
      toast.success(`${Word} renamed`)
      await load()
    } catch (err) {
      if (err instanceof ApiError) setEditError(nameMessage(err, name))
    }
  }

  async function remove() {
    if (!toDelete) return
    setDeleting(true)
    try {
      await api(`/groups/${toDelete.id}`, 'DELETE')
      setToDelete(null)
      toast.success(`${Word} deleted`)
      await load()
    } catch (err) {
      if (err instanceof ApiError)
        setDeleteError(
          err.status === 409 ? `This ${word} has attendance history, so it can't be deleted. Rename it instead.` : err.message,
        )
    } finally {
      setDeleting(false)
    }
  }

  // Classes grouped by department; the ones without a department go last, under "Other".
  const byDepartment = new Map<string, Group[]>()
  for (const g of groups ?? []) {
    const dept = g.department || NO_DEPARTMENT
    byDepartment.set(dept, [...(byDepartment.get(dept) ?? []), g])
  }
  const departments = [...byDepartment.keys()].sort((a, b) => (a === NO_DEPARTMENT ? 1 : b === NO_DEPARTMENT ? -1 : a.localeCompare(b)))
  const knownDepartments = [...new Set((groups ?? []).map((g) => g.department).filter(Boolean))] as string[]

  return (
    <Card title={office ? 'Groups' : 'Classes'} subtitle={`Attendance is taken for one ${word} at a time.`} icon="users">
      {loadError ? (
        <ErrorCard title={`Couldn't load ${word === 'class' ? 'classes' : 'groups'}`} reason={loadError} onRetry={load} />
      ) : !groups ? (
        <TableSkeleton rows={4} />
      ) : groups.length === 0 ? (
        <EmptyState icon="users" title={`No ${word === 'class' ? 'classes' : 'groups'} yet`} help={`Add your first ${word} below.`} />
      ) : (
        <div className="flex flex-col gap-6">
          {departments.map((dept) => (
            <section key={dept}>
              <h3 className="border-b border-line pb-2 text-xs font-semibold tracking-wide text-muted uppercase">{dept}</h3>
              <ul className="divide-y divide-line">
                {byDepartment.get(dept)!.map((g) => (
                  <li key={g.id} className="flex min-h-14 flex-wrap items-center justify-between gap-3 py-2">
                    {editId === g.id ? (
                      <div className="flex flex-1 flex-wrap items-start gap-2">
                        <div className="min-w-[220px] flex-1">
                          <Input
                            label={`New name for ${g.name}`}
                            className="[&>label]:sr-only"
                            autoFocus
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') rename(g.id)
                              if (e.key === 'Escape') setEditId(null)
                            }}
                            error={editError || undefined}
                          />
                        </div>
                        <Button block={false} onClick={() => rename(g.id)}>
                          Save
                        </Button>
                        <Button variant="secondary" block={false} onClick={() => setEditId(null)}>
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold">{g.name}</p>
                          <p className="text-xs text-muted tabular-nums">
                            {g._count.memberships.toLocaleString()} {g._count.memberships === 1 ? 'member' : 'members'}
                          </p>
                        </div>
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            block={false}
                            onClick={() => {
                              setEditId(g.id)
                              setEditName(g.name)
                              setEditError('')
                            }}
                          >
                            Rename
                          </Button>
                          <Button
                            variant="ghost"
                            block={false}
                            className="text-danger hover:bg-danger-subtle"
                            onClick={() => {
                              setToDelete(g)
                              setDeleteError('')
                            }}
                          >
                            Delete
                          </Button>
                        </div>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {/* Add a class */}
      <form
        className="mt-6 grid items-start gap-3 border-t border-line pt-5 sm:grid-cols-[1fr_1fr_auto]"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <Input label={`New ${word}`} placeholder="e.g. BSCS 5th – C" value={newName} onChange={(e) => setNewName(e.target.value)} error={addError || undefined} />
        <Input
          label="Department (optional)"
          placeholder="Pick or type a department"
          list="group-departments"
          value={newDepartment}
          onChange={(e) => setNewDepartment(e.target.value)}
        />
        <datalist id="group-departments">
          {knownDepartments.map((d) => (
            <option key={d} value={d} />
          ))}
        </datalist>
        <Button type="submit" block={false} loading={adding} className="sm:mt-[22px]">
          Add {word}
        </Button>
      </form>

      <Modal
        open={!!toDelete}
        danger
        title={`Delete ${toDelete?.name ?? ''}?`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={remove}
        onClose={() => setToDelete(null)}
      >
        {deleteError ? (
          <p role="alert" className="text-danger">
            {deleteError}
          </p>
        ) : (
          toDelete && (
            <p>
              {toDelete._count.memberships === 0
                ? `No one is in this ${word}.`
                : `${toDelete._count.memberships.toLocaleString()} ${toDelete._count.memberships === 1 ? 'member stays' : 'members stay'} in MarkIt but ${toDelete._count.memberships === 1 ? 'leaves' : 'leave'} this ${word}.`}
            </p>
          )
        )}
      </Modal>
    </Card>
  )
}
