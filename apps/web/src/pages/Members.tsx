// Members page (spec S9, Figma 13): role tabs with counts, search + class filter, a table with a row menu
// (Edit, Reset password, QR card, Deactivate / Activate), 20 per page. Phones get a card list instead of the table.
// Select rows to print their QR cards. Add / edit and Bulk upload open side drawers.
import { useEffect, useState, type ReactNode } from 'react'
import { useAuth } from '../auth/AuthContext'
import { api, ApiError } from '../lib/api'
import { roleLabels } from '../lib/labels'
import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { ImportDrawer } from '../components/ImportDrawer'
import { MemberDrawer } from '../components/MemberDrawer'
import { Modal } from '../components/Modal'
import { PageHeader } from '../components/PageHeader'
import { QrCardDialog } from '../components/QrCardDialog'
import { EmptyState, ErrorCard, TableSkeleton } from '../components/States'
import { Tabs } from '../components/Tabs'
import { useToast } from '../components/Toast'
import { RowMenu, type MenuItem } from '../components/members/RowMenu'
import { ResetPasswordDialog } from '../components/members/ResetPasswordDialog'
import { printQrCards } from '../components/members/printQrCards'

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

// Which drawer or card is open on top of the page (only one at a time).
type Panel = { kind: 'add' } | { kind: 'bulk' } | { kind: 'edit'; member: Row } | { kind: 'qr'; id: number; classes: string } | null
// A small dialog that can open on top of the page or on top of the Edit drawer.
// 'toggle' = confirm Deactivate (Activate needs no confirm).
type Dialog = { kind: 'password' | 'toggle'; member: Row } | null

const ROLES: Role[] = ['MEMBER', 'MANAGER', 'ADMIN'] // tab order

// Role tag colours from Figma: students blue, teachers purple, admins grey.
const ROLE_TAG: Record<Role, string> = {
  MEMBER: 'bg-primary-subtle text-primary',
  MANAGER: 'bg-purple-50 text-purple-700',
  ADMIN: 'bg-surface-muted text-ink',
}

const classText = (m: Row) => (m.groups.length === 0 ? '' : m.groups.length === 1 ? m.groups[0]!.name : `${m.groups.length} classes`)

// Page buttons like "1 2 3 … 12": first, last, and the pages next to the current one.
function pageList(page: number, pages: number): (number | '…')[] {
  const out: (number | '…')[] = []
  for (let p = 1; p <= pages; p++) {
    if (p === 1 || p === pages || Math.abs(p - page) <= 1) out.push(p)
    else if (out[out.length - 1] !== '…') out.push('…')
  }
  return out
}

export default function Members() {
  const { user } = useAuth()
  const labels = roleLabels(user!.org.type)
  const toast = useToast()

  const [role, setRole] = useState<Role>('MEMBER')
  // The dashboard search box opens /members?search=… (spec S4), so start with that text.
  const [search, setSearch] = useState(() => new URLSearchParams(window.location.search).get('search') ?? '')
  const [groupId, setGroupId] = useState('')
  const [page, setPage] = useState(1)
  const [groups, setGroups] = useState<Group[]>([])
  const [data, setData] = useState<Result | null>(null)
  const [error, setError] = useState('')
  const [panel, setPanel] = useState<Panel>(null)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [selected, setSelected] = useState<Map<number, Row>>(new Map()) // ticked rows (kept across pages)
  const [busy, setBusy] = useState(false) // activate / deactivate / print in progress
  const [reloadKey, setReloadKey] = useState(0) // bump to reload the table after a save
  const reload = () => setReloadKey((k) => k + 1)

  useEffect(() => {
    api<{ groups: Group[] }>('/groups').then((r) => setGroups(r.groups)).catch(() => setGroups([]))
  }, [])

  // Reload whenever a filter or the page changes (search waits 300 ms after typing stops).
  useEffect(() => {
    let stale = false
    const params = new URLSearchParams({ role, page: String(page) })
    if (search.trim()) params.set('search', search.trim())
    if (groupId) params.set('groupId', groupId)
    const t = setTimeout(() => {
      api<Result>(`/members?${params}`)
        .then((r) => {
          if (stale) return // a newer request has started; ignore this answer
          setData(r)
          setError('')
        })
        .catch((err) => {
          if (!stale) setError(err instanceof ApiError ? err.message : 'Something went wrong')
        })
    }, 300)
    return () => {
      stale = true
      clearTimeout(t)
    }
  }, [role, search, groupId, page, reloadKey])

  // Changing any filter goes back to page 1 and clears the selection.
  const filter = <T,>(set: (v: T) => void) => (v: T) => {
    set(v)
    setPage(1)
    setSelected(new Map())
  }
  const hasFilters = search.trim() !== '' || groupId !== ''
  const clearFilters = () => {
    setSearch('')
    setGroupId('')
    setPage(1)
    setSelected(new Map())
  }

  const isSelf = (m: Row) => m.id === user!.id
  const one = labels[role].one.toLowerCase()
  const many = labels[role].many.toLowerCase()

  async function setActive(m: Row, active: boolean) {
    setBusy(true)
    try {
      await api(`/members/${m.id}`, 'PATCH', { active })
      toast.success(active ? `${m.name} activated` : `${m.name} deactivated`)
      setDialog(null)
      setPanel(null)
      reload()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  // Deactivating asks first; activating is safe, so it happens at once.
  const toggleActive = (m: Row) => (m.active ? setDialog({ kind: 'toggle', member: m }) : setActive(m, true))

  function menuFor(m: Row): MenuItem[] {
    const items: MenuItem[] = [
      { label: 'Edit', onSelect: () => setPanel({ kind: 'edit', member: m }) },
      { label: 'Reset password', onSelect: () => setDialog({ kind: 'password', member: m }) },
      { label: 'QR card', onSelect: () => setPanel({ kind: 'qr', id: m.id, classes: classText(m) }) },
    ]
    if (!isSelf(m)) items.push({ label: m.active ? 'Deactivate' : 'Activate', onSelect: () => toggleActive(m), danger: m.active })
    return items
  }

  function toggleRow(m: Row) {
    const next = new Map(selected)
    if (next.has(m.id)) next.delete(m.id)
    else next.set(m.id, m)
    setSelected(next)
  }
  const pageRows = data?.members ?? []
  const allOnPage = pageRows.length > 0 && pageRows.every((m) => selected.has(m.id))
  function togglePage() {
    const next = new Map(selected)
    pageRows.forEach((m) => (allOnPage ? next.delete(m.id) : next.set(m.id, m)))
    setSelected(next)
  }

  async function printSelected() {
    setBusy(true)
    try {
      await printQrCards([...selected.values()].map((m) => ({ id: m.id, classes: classText(m) })))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "QR cards couldn't be made")
    } finally {
      setBusy(false)
    }
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1

  return (
    <div>
      <PageHeader
        title="Members"
        subtitle={data ? [<span className="tabular-nums">{ROLES.map((r) => `${data.counts[r].toLocaleString()} ${(data.counts[r] === 1 ? labels[r].one : labels[r].many).toLowerCase()}`).join(' · ')}</span>] : []}
        actions={
          <>
            <Button variant="secondary" block={false} onClick={() => setPanel({ kind: 'bulk' })}>Bulk upload</Button>
            <Button block={false} onClick={() => setPanel({ kind: 'add' })}>
              <Icon name="plus" className="size-4" /> Add member
            </Button>
          </>
        }
      />

      <Tabs label="Role" value={role} onChange={filter(setRole)}
        items={ROLES.map((r) => ({ value: r, label: labels[r].many, count: data?.counts[r] }))} />

      {/* Filters */}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-60 flex-1">
          <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" />
          <label htmlFor="member-search" className="sr-only">Search members</label>
          <input id="member-search" type="search" value={search} onChange={(e) => filter(setSearch)(e.target.value)}
            placeholder="Search by name, roll no. or email"
            className="h-10 w-full rounded-[10px] border border-line-strong bg-white pr-3 pl-9 text-sm outline-none placeholder:text-faint focus:border-primary focus:ring-2 focus:ring-primary/20 max-md:h-11" />
        </div>
        <label htmlFor="member-class" className="sr-only">Class</label>
        <select id="member-class" value={groupId} onChange={(e) => filter(setGroupId)(e.target.value)}
          className="h-10 min-w-44 rounded-[10px] border border-line-strong bg-white px-3 text-sm text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 max-md:h-11 max-md:flex-1">
          <option value="">All classes</option>
          {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
        {hasFilters && (
          <Button variant="ghost" block={false} onClick={clearFilters}>Clear filters</Button>
        )}
      </div>

      {/* Bulk bar: only when rows are ticked */}
      {selected.size > 0 && (
        <div className="sticky top-0 z-10 mt-4 flex flex-wrap items-center gap-3 rounded-[10px] border border-primary/30 bg-primary-subtle px-4 py-2.5 text-sm">
          <span className="font-semibold tabular-nums">{selected.size} selected</span>
          <Button variant="secondary" block={false} className="h-8" loading={busy} onClick={printSelected}>Print QR cards</Button>
          <button type="button" onClick={() => setSelected(new Map())}
            className="ml-auto rounded font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            Clear
          </button>
        </div>
      )}

      <div className="mt-4 rounded-2xl border border-line bg-white">
        {error && !data ? (
          <div className="p-4"><ErrorCard title="Couldn't load members" reason={error} onRetry={() => { setError(''); reload() }} /></div>
        ) : !data ? (
          <TableSkeleton rows={8} />
        ) : data.members.length === 0 ? (
          <div className="px-4">
            {hasFilters ? (
              <EmptyState icon="search" title={search.trim() ? `No one matches "${search.trim()}"` : `No ${many} in this class`}
                help="Try another name or ID, or clear the filters."
                action={<Button variant="secondary" block={false} onClick={clearFilters}>Clear filters</Button>} />
            ) : (
              <EmptyState icon="users" title={`No ${many} yet`} help={`Add one ${one} at a time, or upload an Excel file.`}
                action={
                  <div className="flex flex-wrap gap-3">
                    <Button block={false} onClick={() => setPanel({ kind: 'add' })}><Icon name="plus" className="size-4" /> Add member</Button>
                    <Button variant="secondary" block={false} onClick={() => setPanel({ kind: 'bulk' })}>Bulk upload</Button>
                  </div>
                } />
            )}
          </div>
        ) : (
          <>
            {error && <p role="alert" className="border-b border-line px-4 py-2.5 text-sm text-danger">Couldn't refresh the list: {error}</p>}

            {/* Desktop and tablet: table */}
            <div className="overflow-x-auto max-md:hidden">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-canvas text-xs font-semibold tracking-wide text-muted uppercase">
                    <th scope="col" className="w-12 rounded-tl-2xl py-2.5 pl-4">
                      <input type="checkbox" checked={allOnPage} onChange={togglePage} aria-label="Select all on this page"
                        className="size-4 accent-primary" />
                    </th>
                    <th scope="col" className="px-3 py-2.5">Member</th>
                    <th scope="col" className="px-3 py-2.5">Roll / ID</th>
                    <th scope="col" className="px-3 py-2.5">Class</th>
                    <th scope="col" className="px-3 py-2.5">Role</th>
                    <th scope="col" className="px-3 py-2.5">Status</th>
                    <th scope="col" className="w-14 rounded-tr-2xl px-3 py-2.5"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {data.members.map((m) => (
                    <tr key={m.id} className={`h-14 border-b border-line last:border-0 ${selected.has(m.id) ? 'bg-primary-subtle' : ''}`}>
                      <td className="pl-4">
                        <input type="checkbox" checked={selected.has(m.id)} onChange={() => toggleRow(m)} aria-label={`Select ${m.name}`}
                          className="size-4 accent-primary" />
                      </td>
                      <td className="px-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={m.name} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate font-medium">{m.name}</span>
                              {isSelf(m) && <span className="text-xs text-muted">(you)</span>}
                              {m.hasCustomTiming && <span className="rounded-md border border-line px-1.5 text-[11px] font-medium text-muted">Custom timing</span>}
                            </div>
                            {m.email && <div className="truncate text-xs text-muted">{m.email}</div>}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 tabular-nums">{m.code ?? <span className="text-faint">—</span>}</td>
                      <td className="px-3 text-muted">{classText(m) || <span className="text-faint">—</span>}</td>
                      <td className="px-3">
                        <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${ROLE_TAG[m.role]}`}>{labels[m.role].one}</span>
                      </td>
                      <td className="px-3"><ActiveBadge active={m.active} /></td>
                      <td className="px-3 text-right">
                        <RowMenu label={`Actions for ${m.name}`} items={menuFor(m)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Phone: one card per person */}
            <ul className="divide-y divide-line md:hidden">
              {data.members.map((m) => (
                <li key={m.id} className={`flex items-center gap-3 px-4 py-3 ${selected.has(m.id) ? 'bg-primary-subtle' : ''}`}>
                  <input type="checkbox" checked={selected.has(m.id)} onChange={() => toggleRow(m)} aria-label={`Select ${m.name}`}
                    className="size-5 shrink-0 accent-primary" />
                  <Avatar name={m.name} size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{m.name}{isSelf(m) && <span className="ml-1 text-xs text-muted">(you)</span>}</div>
                    <div className="truncate text-xs text-muted tabular-nums">{[m.code, classText(m)].filter(Boolean).join(' · ') || m.email}</div>
                    <div className="mt-1"><ActiveBadge active={m.active} /></div>
                  </div>
                  <RowMenu label={`Actions for ${m.name}`} items={menuFor(m)} />
                </li>
              ))}
            </ul>

            {/* Pagination */}
            <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm text-muted">
              <span className="tabular-nums">
                Showing {((page - 1) * data.pageSize + 1).toLocaleString()}–{Math.min(page * data.pageSize, data.total).toLocaleString()} of {data.total.toLocaleString()} {many}
              </span>
              {pages > 1 && (
                <div className="flex items-center gap-1.5">
                  <PageButton label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                    <Icon name="chevronLeft" className="size-4" />
                  </PageButton>
                  {pageList(page, pages).map((p, i) =>
                    p === '…' ? (
                      <span key={`gap-${i}`} className="px-1 text-faint" aria-hidden>…</span>
                    ) : (
                      <PageButton key={p} label={`Page ${p}`} current={p === page} onClick={() => setPage(p)}>{p}</PageButton>
                    ),
                  )}
                  <PageButton label="Next page" disabled={page >= pages} onClick={() => setPage(page + 1)}>
                    <Icon name="chevronRight" className="size-4" />
                  </PageButton>
                </div>
              )}
            </nav>
          </>
        )}
      </div>

      {/* Panels on top of the page */}
      {(panel?.kind === 'add' || panel?.kind === 'edit') && (
        <MemberDrawer
          key={panel.kind === 'edit' ? panel.member.id : 'new'}
          member={panel.kind === 'edit' ? panel.member : null}
          orgType={user!.org.type}
          orgName={user!.org.name}
          groups={groups}
          defaultRole={role}
          isSelf={panel.kind === 'edit' && isSelf(panel.member)}
          onClose={() => setPanel(null)}
          onSwitchToBulk={panel.kind === 'add' ? () => setPanel({ kind: 'bulk' }) : undefined}
          onResetPassword={panel.kind === 'edit' ? () => setDialog({ kind: 'password', member: panel.member }) : undefined}
          onToggleActive={panel.kind === 'edit' ? () => toggleActive(panel.member) : undefined}
          onSaved={(saved, isNew) => {
            setPanel(null)
            reload()
            if (isNew) {
              toast.success(`${saved.name} added`, {
                label: 'Show QR card',
                onClick: () => setPanel({ kind: 'qr', id: saved.id, classes: '' }),
              })
            } else toast.success('Changes saved')
          }}
        />
      )}
      {panel?.kind === 'bulk' && (
        <ImportDrawer
          onClose={() => setPanel(null)}
          onDone={(created) => {
            reload()
            if (created > 0) toast.success(`${created.toLocaleString()} members imported`)
          }}
          onSwitchToSingle={() => setPanel({ kind: 'add' })}
        />
      )}
      {panel?.kind === 'qr' && <QrCardDialog memberId={panel.id} classes={panel.classes} onClose={() => setPanel(null)} />}
      {dialog?.kind === 'password' && <ResetPasswordDialog member={dialog.member} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'toggle' && (
        <Modal open title={`Deactivate ${dialog.member.name}?`} confirmLabel="Deactivate" danger loading={busy}
          onClose={() => setDialog(null)} onConfirm={() => setActive(dialog.member, false)}>
          They can't log in or check in. You can activate them again.
        </Modal>
      )}
    </div>
  )
}

// Active / Inactive pill. Green only means "can log in"; inactive is grey.
function ActiveBadge({ active }: { active: boolean }) {
  return active ? (
    <span className="inline-flex items-center rounded-md border border-success/40 bg-success-subtle px-2 py-0.5 text-xs font-medium text-success">Active</span>
  ) : (
    <span className="inline-flex items-center rounded-md border border-line bg-surface-muted px-2 py-0.5 text-xs font-medium text-muted">Inactive</span>
  )
}

// One square button in the pagination row.
function PageButton({ label, current, disabled, onClick, children }: { label: string; current?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} aria-current={current ? 'page' : undefined} disabled={disabled} onClick={onClick}
      className={`grid h-8 min-w-8 place-items-center rounded-lg border px-2 text-sm font-medium tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40 max-md:h-11 max-md:min-w-11 ${
        current ? 'border-primary bg-primary text-white' : 'border-line bg-white text-ink hover:bg-surface-muted'
      }`}>
      {children}
    </button>
  )
}
