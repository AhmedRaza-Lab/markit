// Settings → Classes / groups card: list, add, rename and delete classes (or teams, departments' groups).
import { useEffect, useState } from 'react'
import { api, ApiError } from '../lib/api'

type Group = { id: number; name: string; department: string | null; _count: { memberships: number } }

export function Groups() {
  const [groups, setGroups] = useState<Group[]>([])
  const [newName, setNewName] = useState('')
  const [editId, setEditId] = useState<number | null>(null)
  const [editName, setEditName] = useState('')
  const [error, setError] = useState('')

  const load = () => api<{ groups: Group[] }>('/groups').then((r) => setGroups(r.groups))
  useEffect(() => {
    load()
  }, [])

  // Run an API call, then reload the list; show the server's message if it fails.
  async function run(call: () => Promise<unknown>) {
    setError('')
    try {
      await call()
      await load()
    } catch (err) {
      if (err instanceof ApiError) setError(err.fields.name ?? err.message)
    }
  }

  const add = () =>
    run(async () => {
      await api('/groups', 'POST', { name: newName })
      setNewName('')
    })

  const rename = (id: number) =>
    run(async () => {
      await api(`/groups/${id}`, 'PATCH', { name: editName })
      setEditId(null)
    })

  const remove = (g: Group) => {
    if (confirm(`Delete "${g.name}"? Its members stay in the system.`)) run(() => api(`/groups/${g.id}`, 'DELETE'))
  }

  return (
    <div className="mt-6 flex flex-col gap-4 rounded-xl border border-line bg-white p-6">
      <div>
        <h2 className="text-lg font-semibold">Classes / groups</h2>
        <p className="text-sm text-muted">Teachers take attendance for one group at a time.</p>
      </div>

      {groups.map((g) => (
        <div key={g.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          {editId === g.id ? (
            <input
              autoFocus
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && rename(g.id)}
              className="rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-primary"
            />
          ) : (
            <div className="text-sm">
              <span className="font-semibold">{g.name}</span>
              <span className="text-muted"> · {g._count.memberships} people{g.department ? ` · ${g.department}` : ''}</span>
            </div>
          )}
          <div className="flex gap-4 text-[13px] font-semibold">
            {editId === g.id ? (
              <>
                <button type="button" className="cursor-pointer text-primary" onClick={() => rename(g.id)}>
                  Save
                </button>
                <button type="button" className="cursor-pointer text-muted" onClick={() => setEditId(null)}>
                  Cancel
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="cursor-pointer text-primary"
                  onClick={() => {
                    setEditId(g.id)
                    setEditName(g.name)
                  }}
                >
                  Rename
                </button>
                <button type="button" className="cursor-pointer text-danger" onClick={() => remove(g)}>
                  Delete
                </button>
              </>
            )}
          </div>
        </div>
      ))}

      <div className="flex gap-2 border-t border-line pt-4">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
          placeholder="New class, e.g. BSCS 5th – C"
          className="w-full rounded-lg border border-line px-3 py-[11px] text-sm outline-none placeholder:text-faint focus:border-primary"
        />
        <button type="button" onClick={add} className="cursor-pointer rounded-lg bg-primary px-4 text-sm font-semibold text-white">
          Add
        </button>
      </div>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  )
}
