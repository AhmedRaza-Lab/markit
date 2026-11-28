// Members table (Figma screen 13): tabs by role, search, class filter, 20 per page.
// "+ Add member" and Edit open a side drawer. Excel import and QR come in the next roadmap steps.
import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { api } from '../lib/api'
import { roleLabels } from '../lib/labels'
import { Button } from '../components/Button'
import { ImportDrawer } from '../components/ImportDrawer'
import { QrCardDialog } from '../components/QrCardDialog'
import { MemberDrawer } from '../components/MemberDrawer'

type Role = 'ADMIN' | 'MANAGER' | 'MEMBER'
type Row = {
  id: number
  name: string
  email: string | null
  code: string | null
  role: Role
  active: boolean
  groups: { id: number; name: string }[]
  hasCustomTiming: boolean
}
type Result = { members: Row[]; total: number; page: number; pageSize: number; counts: Record<Role, number> }
type Group = { id: number; name: string }

const ROLES: Role[] = ['MEMBER', 'MANAGER', 'ADMIN'] // tab order

export default function Members() {
  const { user } = useAuth()
  const labels = roleLabels(user!.org.type)

  const [role, setRole] = useState<Role>('MEMBER')
  const [search, setSearch] = useState('')
  const [groupId, setGroupId] = useState('')
  const [page, setPage] = useState(1)
  const [groups, setGroups] = useState<Group[]>([])
  const [data, setData] = useState<Result | null>(null)
  const [drawer, setDrawer] = useState<{ member: Row | null } | null>(null) // open drawer: add (null) or edit
  const [importing, setImporting] = useState(false) // bulk upload drawer open?
  const [qrFor, setQrFor] = useState<number | null>(null) // member whose QR card is open
  const [reloadKey, setReloadKey] = useState(0) // bump to reload the table after a save

  useEffect(() => {
    api<{ groups: Group[] }>('/groups').then((r) => setGroups(r.groups))
  }, [])

  // Reload whenever a filter or the page changes (search waits 300 ms after typing stops).
  useEffect(() => {
    const params = new URLSearchParams({ role, page: String(page) })
    if (search.trim()) params.set('search', search.trim())
    if (groupId) params.set('groupId', groupId)
    const t = setTimeout(() => api<Result>(`/members?${params}`).then(setData), 300)
    return () => clearTimeout(t)
  }, [role, search, groupId, page, reloadKey])

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1

  // Changing any filter goes back to page 1.
  const filter = <T,>(set: (v: T) => void) => (v: T) => {
    set(v)
    setPage(1)
  }

  return (
    <div>
      <div className="flex items-start justify-between gap-4">
        <h1 className="text-[28px] font-bold">Members</h1>
        <div className="flex gap-3">
          <button onClick={() => setImporting(true)} className="cursor-pointer rounded-lg border border-line bg-white px-[18px] py-[11px] text-sm font-semibold">
            Bulk upload
          </button>
          <div className="w-36">
            <Button onClick={() => setDrawer({ member: null })}>+ Add member</Button>
          </div>
        </div>
      </div>
      {data && (
        <p className="mt-1 text-sm text-muted">
          {ROLES.map((r) => `${data.counts[r]} ${labels[r].many.toLowerCase()}`).join(' · ')}
        </p>
      )}

      <div className="mt-6 flex gap-6 border-b border-line">
        {ROLES.map((r) => (
          <button
            key={r}
            onClick={() => filter(setRole)(r)}
            className={`-mb-px cursor-pointer border-b-2 pb-3 text-sm font-semibold ${
              role === r ? 'border-primary text-primary' : 'border-transparent text-muted'
            }`}
          >
            {labels[r].many} {data && <span className="ml-1 rounded-full bg-canvas px-2 py-0.5 text-xs">{data.counts[r]}</span>}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-3">
        <input
          value={search}
          onChange={(e) => filter(setSearch)(e.target.value)}
          placeholder="Search by name, ID or email…"
          className="min-w-[240px] flex-1 rounded-lg border border-line bg-white px-3 py-[11px] text-sm outline-none placeholder:text-faint focus:border-primary"
        />
        <select
          value={groupId}
          onChange={(e) => filter(setGroupId)(e.target.value)}
          className="rounded-lg border border-line bg-white px-3 py-[11px] text-sm outline-none focus:border-primary"
        >
          <option value="">All classes</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-white">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-4 py-3 font-semibold">Member</th>
              <th className="px-4 py-3 font-semibold">ID</th>
              <th className="px-4 py-3 font-semibold">Class</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {data?.members.map((m) => (
              <tr key={m.id} className="border-t border-line">
                <td className="px-4 py-3">
                  <div className="font-semibold">
                    {m.name}
                    {m.hasCustomTiming && <span className="ml-2 rounded-full bg-primary-light px-2 py-0.5 text-[11px] font-medium text-primary">Custom timing</span>}
                  </div>
                  <div className="text-xs text-muted">{m.email ?? '—'}</div>
                </td>
                <td className="px-4 py-3">{m.code ?? '—'}</td>
                <td className="px-4 py-3">
                  {m.groups.length === 0 ? '—' : m.groups.length === 1 ? m.groups[0].name : `${m.groups.length} classes`}
                </td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${m.active ? 'bg-green-50 text-green-700' : 'bg-canvas text-muted'}`}>
                    {m.active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-4">
                    <button className="cursor-pointer text-[13px] font-semibold text-primary" onClick={() => setQrFor(m.id)}>
                      QR
                    </button>
                    <button className="cursor-pointer text-[13px] font-semibold text-primary" onClick={() => setDrawer({ member: m })}>
                      Edit
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {data?.members.length === 0 && (
              <tr>
                <td colSpan={5}className="px-4 py-8 text-center text-muted">
                  No {labels[role].many.toLowerCase()} found.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {data && data.total > 0 && (
          <div className="flex items-center justify-between border-t border-line px-4 py-3 text-sm text-muted">
            <span>
              Showing {(page - 1) * data.pageSize + 1}–{Math.min(page * data.pageSize, data.total)} of {data.total}
            </span>
            <div className="flex gap-2">
              <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="cursor-pointer rounded-lg border border-line px-3 py-1.5 disabled:cursor-not-allowed disabled:opacity-40">
                Previous
              </button>
              <span className="py-1.5">
                {page} / {pages}
              </span>
              <button disabled={page >= pages} onClick={() => setPage(page + 1)} className="cursor-pointer rounded-lg border border-line px-3 py-1.5 disabled:cursor-not-allowed disabled:opacity-40">
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {qrFor !== null && <QrCardDialog memberId={qrFor} onClose={() => setQrFor(null)} />}
      {importing &&<ImportDrawer onClose={() => setImporting(false)} onDone={() => setReloadKey((k) => k + 1)} />}

      {drawer && (
        <MemberDrawer
          key={drawer.member?.id ?? 'new'}
          member={drawer.member}
          orgType={user!.org.type}
          groups={groups}
          defaultRole={role}
          onClose={() => setDrawer(null)}
          onSaved={() => {
            setDrawer(null)
            setReloadKey((k) => k + 1)
          }}
        />
      )}
    </div>
  )
}
