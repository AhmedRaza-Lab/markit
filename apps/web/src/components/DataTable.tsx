// One table for every list (students, classes, records, reports). It gives each list the same things:
// sortable headers (aria-sort), selectable rows, a sticky header, skeleton rows while loading, and a card list on phones.
// A clickable row also opens with the keyboard: Tab to it, then Enter or Space.
// The page passes `columns` (what to show) and optional `card` (how a row looks on a phone).
import type { KeyboardEvent, ReactNode } from 'react'
import { Icon } from './Icon'
import { Skeleton } from './States'

export type Col<T> = {
  key: string
  header: string
  render: (row: T) => ReactNode
  sort?: string // sort key sent to the API; makes the header clickable
  align?: 'right'
  hideBelow?: 'md' | 'lg' | 'xl' // hide this column on narrower screens
  className?: string
}
export type SortState = { key: string; dir: 'asc' | 'desc' }

type Props<T> = {
  rows: T[]
  columns: Col<T>[]
  rowKey: (row: T) => number | string
  loading?: boolean
  sort?: SortState
  onSort?: (s: SortState) => void
  selected?: Set<number | string>
  onSelect?: (s: Set<number | string>) => void
  onRowClick?: (row: T) => void
  card?: (row: T) => ReactNode // phone layout; without it the table scrolls sideways
  label: string // what the table is, for screen readers
  rowName?: (row: T) => string // who or what a row is, so "Select Ayesha Khan" is read out instead of "Select row"
  empty?: ReactNode
  rowClass?: (row: T) => string
}

const HIDE = { md: 'max-md:hidden', lg: 'max-lg:hidden', xl: 'max-xl:hidden' }
// Each row is a separate white strip on the framed tray: borders top and bottom, rounded ends, accent edge on hover.
const CELL = 'border-y border-line bg-white transition-colors first:rounded-l-xl first:border-l last:rounded-r-xl last:border-r group-hover:border-accent-line group-hover:bg-accent-tint/40'
const SEL = 'border-primary/40! bg-primary-subtle!'

export function DataTable<T>({ rows, columns, rowKey, loading, sort, onSort, selected, onSelect, onRowClick, card, label, empty, rowClass, rowName }: Props<T>) {
  // Enter or Space on a focused row does what a click does
  const keyOpen = (r: T) => (e: KeyboardEvent) => { if (onRowClick && (e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); onRowClick(r) } }
  const allKeys = rows.map(rowKey)
  const allOn = !!selected && allKeys.length > 0 && allKeys.every((k) => selected.has(k))
  const toggle = (k: number | string) => { if (!selected || !onSelect) return; const n = new Set(selected); if (n.has(k)) n.delete(k); else n.add(k); onSelect(n) }
  const toggleAll = () => { if (!onSelect || !selected) return; const n = new Set(selected); allKeys.forEach((k) => (allOn ? n.delete(k) : n.add(k))); onSelect(n) }
  const clickSort = (c: Col<T>) => { if (!c.sort || !onSort) return; onSort({ key: c.sort, dir: sort?.key === c.sort && sort.dir === 'asc' ? 'desc' : 'asc' }) }

  if (loading) return <div role="status" aria-label="Loading" className="flex flex-col gap-3 p-4">{Array.from({ length: 7 }, (_, i) => <div key={i} className="flex items-center gap-3"><Skeleton className="size-8 rounded-full" /><Skeleton className="h-4 flex-1" /><Skeleton className="h-4 w-24 max-md:hidden" /></div>)}</div>
  if (rows.length === 0) return <>{empty}</>

  return (
    <>
      <div className={`overflow-x-auto ${card ? 'max-md:hidden' : ''}`}>
        <table aria-label={label} className="w-full border-separate border-spacing-x-0 border-spacing-y-1.5 px-2 pb-1 text-left text-sm">
          <thead className="sticky top-0 z-10 bg-accent-tint">
            <tr className="text-xs font-semibold text-accent-ink">
              {selected && <th scope="col" className="w-10 px-3"><input type="checkbox" aria-label="Select all on this page" checked={allOn} onChange={toggleAll} className="size-4 accent-primary" /></th>}
              {columns.map((c) => {
                const active = !!c.sort && sort?.key === c.sort
                return (
                  <th key={c.key} scope="col" aria-sort={active ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : c.sort ? 'none' : undefined}
                    className={`px-3 pt-3 pb-1 whitespace-nowrap ${c.align === 'right' ? 'text-right' : ''} ${c.hideBelow ? HIDE[c.hideBelow] : ''} ${c.className ?? ''}`}>
                    {c.sort ? (
                      <button type="button" onClick={() => clickSort(c)} className="inline-flex cursor-pointer items-center gap-1 font-semibold hover:text-ink focus-visible:outline-3 focus-visible:outline-focus">
                        {c.header}
                        <Icon name="chevronRight" className={`size-3 transition-transform ${active ? (sort!.dir === 'asc' ? '-rotate-90 text-primary' : 'rotate-90 text-primary') : 'rotate-90 opacity-30'}`} />
                      </button>
                    ) : c.header}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const k = rowKey(r)
              const on = selected?.has(k)
              return (
                <tr key={k} onClick={onRowClick ? () => onRowClick(r) : undefined} tabIndex={onRowClick ? 0 : undefined} onKeyDown={onRowClick ? keyOpen(r) : undefined}
                  aria-label={onRowClick && rowName ? `Open ${rowName(r)}` : undefined}
                  className={`group h-14 ${onRowClick ? 'cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-[-1px] focus-visible:outline-focus' : ''} ${rowClass?.(r) ?? ''}`}>
                  {selected && <td className={`${CELL} ${on ? SEL : ""} px-3`} onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={rowName ? `Select ${rowName(r)}` : 'Select row'} checked={!!on} onChange={() => toggle(k)} className="size-4 accent-primary" /></td>}
                  {columns.map((c) => <td key={c.key} className={`${CELL} ${on ? SEL : ''} px-3 ${c.align === 'right' ? 'text-right tabular-nums' : ''} ${c.hideBelow ? HIDE[c.hideBelow] : ''} ${c.className ?? ''}`}>{c.render(r)}</td>)}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {card && (
        <ul className="flex flex-col gap-1.5 p-2 md:hidden">
          {rows.map((r) => {
            const k = rowKey(r)
            return (
              <li key={k} className="flex items-start gap-3 rounded-panel border border-line bg-white px-3 py-3">
                {selected && <input type="checkbox" aria-label={rowName ? `Select ${rowName(r)}` : 'Select row'} checked={!!selected.has(k)} onChange={() => toggle(k)} className="mt-1 size-5 accent-primary" />}
                <div className={`min-w-0 flex-1 rounded-control ${onRowClick ? 'cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus' : ''}`}
                  onClick={onRowClick ? () => onRowClick(r) : undefined} onKeyDown={onRowClick ? keyOpen(r) : undefined}
                  role={onRowClick ? 'button' : undefined} tabIndex={onRowClick ? 0 : undefined} aria-label={onRowClick && rowName ? `Open ${rowName(r)}` : undefined}>{card(r)}</div>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
