// Roster tab (spec S6, ADR-011): the fast daily path. "Mark all present" fills everyone without a status,
// then the teacher taps the exceptions (P / L / A / Lv). Changes are a DRAFT held by the parent (LiveSession)
// until "Save attendance". Keyboard: ↑/↓ move between rows, P / L / A / V set the status, Space selects the row.
import { useMemo, useState, type KeyboardEvent } from 'react'
import { Avatar } from '../Avatar'
import { Button } from '../Button'
import { Icon } from '../Icon'
import { timeOf } from '../StatusBadge'
import { METHOD, type Row, type Status } from './types'

export type Draft = Record<number, Status> // userId → status chosen by the teacher, not saved yet

type Filter = 'ALL' | 'NOT_YET' | Status
type Sort = 'CODE' | 'NAME' | 'TIME'

const OPTIONS: { value: Status; short: string; label: string; on: string }[] = [
  { value: 'PRESENT', short: 'P', label: 'Present', on: 'bg-present-strong text-white border-present-strong' },
  { value: 'LATE', short: 'L', label: 'Late', on: 'bg-warning text-white border-warning' },
  { value: 'ABSENT', short: 'A', label: 'Absent', on: 'bg-danger text-white border-danger' },
  { value: 'LEAVE', short: 'Lv', label: 'On leave', on: 'bg-leave text-white border-leave' },
]
const KEYS: Record<string, Status> = { p: 'PRESENT', l: 'LATE', a: 'ABSENT', v: 'LEAVE' }

type Props = {
  rows: Row[]
  draft: Draft
  onChange: (draft: Draft) => void
  readOnly?: boolean
  memberLabel: string // "Student" / "Employee" / "Member" from the org type
}

export function Roster({ rows, draft, onChange, readOnly, memberLabel }: Props) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('ALL')
  const [sort, setSort] = useState<Sort>('CODE')
  const [selected, setSelected] = useState<Set<number>>(new Set())

  const effective = (r: Row): Status | null => draft[r.userId] ?? r.status

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows
      .filter((r) => !q || r.name.toLowerCase().includes(q) || (r.code ?? '').toLowerCase().includes(q))
      .filter((r) => {
        const s = draft[r.userId] ?? r.status
        return filter === 'ALL' ? true : filter === 'NOT_YET' ? s === null : s === filter
      })
      .sort((a, b) =>
        sort === 'NAME' ? a.name.localeCompare(b.name)
          : sort === 'TIME' ? (a.checkedInAt ?? '~').localeCompare(b.checkedInAt ?? '~')
          : (a.code ?? a.name).localeCompare(b.code ?? b.name, undefined, { numeric: true }))
  }, [rows, draft, search, filter, sort])

  // Set a status in the draft. Choosing the saved value again removes it from the draft (nothing to save).
  function set(ids: number[], status: Status) {
    const next = { ...draft }
    for (const id of ids) {
      const saved = rows.find((r) => r.userId === id)?.status ?? null
      if (saved === status) delete next[id]
      else next[id] = status
    }
    onChange(next)
  }

  function markAllPresent() {
    const empty = rows.filter((r) => r.status === null && !r.locked && !draft[r.userId]).map((r) => r.userId)
    if (empty.length) set(empty, 'PRESENT')
  }

  function toggle(id: number) {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelected(next)
  }

  function onRowKey(e: KeyboardEvent<HTMLLIElement>, r: Row) {
    const key = e.key.toLowerCase()
    if (!readOnly && KEYS[key]) {
      e.preventDefault()
      set([r.userId], KEYS[key]!)
    } else if (e.key === ' ' && !readOnly) {
      e.preventDefault()
      toggle(r.userId)
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const li = e.currentTarget
      const target = (e.key === 'ArrowDown' ? li.nextElementSibling : li.previousElementSibling) as HTMLElement | null
      target?.focus()
    }
  }

  const unmarked = rows.filter((r) => r.status === null && !draft[r.userId]).length
  const allVisibleSelected = visible.length > 0 && visible.every((r) => selected.has(r.userId))

  return (
    <div className="rounded-card border border-line bg-white shadow-card">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
        {!readOnly && (
          <Button block={false} onClick={markAllPresent} disabled={unmarked === 0}>
            <Icon name="check" className="size-4" /> Mark all present
            {unmarked > 0 && <span className="rounded-full bg-white/20 px-1.5 text-xs tabular-nums">{unmarked}</span>}
          </Button>
        )}
        <div className="relative min-w-48 flex-1">
          <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" />
          <label htmlFor="roster-search" className="sr-only">Search by name or ID</label>
          <input id="roster-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or ID"
            className="h-10 w-full rounded-control border border-line-strong pr-3 pl-9 text-sm outline-none placeholder:text-faint focus:border-primary focus:ring-2 focus:ring-focus/50" />
        </div>
        <label className="flex items-center gap-2 text-sm text-muted">
          Sort
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}
            className="h-10 rounded-control border border-line-strong bg-white px-2 text-sm text-ink outline-none focus:border-primary">
            <option value="CODE">Roll no.</option>
            <option value="NAME">Name</option>
            <option value="TIME">Check-in time</option>
          </select>
        </label>
        <div className="flex w-full flex-wrap gap-2" role="group" aria-label="Filter by status">
          {(['ALL', 'NOT_YET', 'PRESENT', 'LATE', 'ABSENT', 'LEAVE'] as Filter[]).map((f) => {
            const n = f === 'ALL' ? rows.length : rows.filter((r) => (f === 'NOT_YET' ? effective(r) === null : effective(r) === f)).length
            const label = f === 'ALL' ? 'All' : f === 'NOT_YET' ? 'Not yet' : OPTIONS.find((o) => o.value === f)!.label
            return (
              <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}
                className={`h-9 cursor-pointer rounded-full border px-3.5 text-label font-semibold tabular-nums transition-colors ${filter === f ? 'border-primary bg-primary text-white' : 'border-chip-line bg-white text-primary-deep hover:bg-primary-light'}`}>
                {label} {n}
              </button>
            )
          })}
        </div>
      </div>

      {/* Bulk bar: only when rows are selected */}
      {!readOnly && selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-3 border-b border-line bg-primary-subtle px-4 py-2.5 text-sm">
          <span className="font-semibold tabular-nums">{selected.size} selected</span>
          <span className="text-muted">Mark selected as</span>
          {OPTIONS.slice(0, 3).map((o) => (
            <Button key={o.value} block={false} variant="secondary" className="h-8" onClick={() => { set([...selected], o.value); setSelected(new Set()) }}>
              {o.label}
            </Button>
          ))}
          <button type="button" className="ml-auto cursor-pointer font-semibold text-primary-dark hover:underline" onClick={() => setSelected(new Set())}>Clear</button>
        </div>
      )}

      {/* Header row */}
      <div className="flex items-center gap-3 border-b border-line bg-surface-soft px-4 py-2.5 text-xs font-semibold tracking-wide text-muted uppercase">
        {!readOnly && (
          <input type="checkbox" aria-label="Select all shown" checked={allVisibleSelected}
            onChange={() => setSelected(allVisibleSelected ? new Set() : new Set(visible.map((r) => r.userId)))}
            className="size-4 accent-primary" />
        )}
        <span className="flex-1">{memberLabel}</span>
        <span className="w-36 max-md:hidden">Check-in</span>
        <span className="w-[188px] text-right">Status</span>
      </div>

      <ul aria-label="Roster">
        {visible.map((r) => {
          const changed = r.userId in draft
          const s = effective(r)
          const scanned = changed && r.method && r.method !== 'MANUAL' && r.checkedInAt
          return (
            <li key={r.userId} tabIndex={0} onKeyDown={(e) => onRowKey(e, r)}
              className={`flex min-h-14 items-center gap-3 border-b border-l-2 border-b-line px-4 py-2 outline-none last:border-b-0 focus-visible:bg-primary-subtle ${changed ? 'border-l-primary' : 'border-l-transparent'}`}>
              {!readOnly && (
                <input type="checkbox" aria-label={`Select ${r.name}`} checked={selected.has(r.userId)} onChange={() => toggle(r.userId)}
                  className="size-4 accent-primary" />
              )}
              <Avatar name={r.name} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium">{r.name}</span>
                  {changed && <span className="size-1.5 rounded-full bg-primary" title="Changed, not saved" aria-label="Changed, not saved" />}
                </div>
                <div className="text-xs text-muted">{r.code}</div>
              </div>
              <div className="w-36 text-xs text-muted max-md:hidden">
                {r.checkedInAt ? (
                  <>
                    <time dateTime={r.checkedInAt} className="text-ink">{timeOf(r.checkedInAt)}</time>
                    {r.method && ` · ${METHOD[r.method] ?? r.method}`}
                    {r.lateByMin ? <span className="block font-medium text-warning">{r.lateByMin} min late</span> : null}
                    {scanned && <span className="block text-warning">scanned, your change kept</span>}
                  </>
                ) : '—'}
              </div>
              {/* The P / L / A / Lv control: one tap sets the draft */}
              <div role="radiogroup" aria-label={`Status of ${r.name}`} className="flex w-[188px] justify-end gap-1">
                {OPTIONS.map((o) => {
                  const on = s === o.value
                  return (
                    <button key={o.value} type="button" role="radio" aria-checked={on} aria-label={o.label} title={o.label}
                      disabled={readOnly || r.locked} tabIndex={-1} onClick={() => set([r.userId], o.value)}
                      className={`h-9 w-11 cursor-pointer rounded-lg border text-xs font-bold transition-colors disabled:cursor-default max-md:h-11 ${on ? o.on : 'border-chip-line bg-white text-primary-deep hover:bg-primary-light'}`}>
                      {o.short}
                    </button>
                  )
                })}
              </div>
            </li>
          )
        })}
        {visible.length === 0 && (
          <li className="px-4 py-8 text-sm text-muted">
            {rows.length === 0 ? 'No one is in this class yet.' : 'No one matches this search or filter.'}
          </li>
        )}
      </ul>
      {!readOnly && (
        <p className="border-t border-line px-4 py-2.5 text-xs text-muted">
          Keyboard: ↑ ↓ move · P Present · L Late · A Absent · V Leave · Space select
        </p>
      )}
    </div>
  )
}
