// The shared filter row: a search box, selects, a date range with presets, and "Clear filters".
import { useEffect, useState, type ReactNode } from 'react'
import { addDays, isoDay } from '../lib/format'
import { Icon } from './Icon'

export function FilterBar({ children, onClear, active }: { children: ReactNode; onClear?: () => void; active?: boolean }) {
  const [open, setOpen] = useState(false) // phones only: the filters fold away behind a button, search stays
  return (
    // One aligned row of 40 px controls; on phones search takes the full width and the filters sit two per line.
    <div className={`flex flex-wrap items-center gap-2 max-md:grid max-md:grid-cols-[1fr_auto] max-md:[&>*:not([role=search]):not([data-filter-toggle])]:col-span-2 ${open ? '' : 'max-md:[&>*:not([role=search]):not([data-filter-toggle])]:hidden'}`}>
      {children}
      <button type="button" data-filter-toggle aria-expanded={open} onClick={() => setOpen(!open)}
        className={`[[role=search]~&]:col-start-2 [[role=search]~&]:row-start-1 h-11 rounded-control border bg-white px-3 text-sm font-semibold md:hidden ${active ? 'border-primary text-primary' : 'border-line-strong text-ink'}`}>
        {open ? 'Hide filters' : active ? 'Filters on' : 'Filters'}
      </button>
      {active && onClear && <button type="button" onClick={onClear} className="h-10 px-2 text-left text-sm font-semibold text-primary-dark hover:underline focus-visible:outline-3 focus-visible:outline-focus max-md:col-span-2">Clear filters</button>}
    </div>
  )
}

// An on/off filter ("Needs attention") drawn like the other 40 px controls, so the row stays aligned.
export function FilterToggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={`flex h-10 cursor-pointer items-center gap-2 rounded-control border bg-white px-3 text-sm whitespace-nowrap focus-within:ring-2 focus-within:ring-focus/50 ${checked ? 'border-primary text-primary' : 'border-line-strong text-ink'}`}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-primary" />
      {label}
    </label>
  )
}

// Search that waits 300 ms after the last key before telling the page.
export function SearchBox({ value, onChange, placeholder, label = 'Search' }: { value: string; onChange: (v: string) => void; placeholder: string; label?: string }) {
  const [text, setText] = useState(value)
  useEffect(() => setText(value), [value])
  useEffect(() => {
    if (text === value) return
    const t = setTimeout(() => onChange(text), 300)
    return () => clearTimeout(t)
  }, [text, value, onChange])
  return (
    <div role="search" className="relative">
      <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" />
      <label htmlFor="filter-search" className="sr-only">{label}</label>
      <input id="filter-search" value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder}
        className="h-10 w-72 rounded-control border border-line-strong bg-white pr-3 pl-9 text-sm outline-none placeholder:text-faint focus:border-primary focus:ring-2 focus:ring-focus/50 max-md:w-full" />
    </div>
  )
}

// A small select for a filter. The label is for screen readers; the first option ("All departments") names the filter on screen,
// so every control in the row lines up at the same height. A chosen value gets a brand border so active filters stand out.
export function FilterSelect({ label, value, onChange, options, any = 'All' }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; any?: string }) {
  return (
    <label className="flex min-w-0 flex-col">
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} title={label}
        className={`h-10 min-w-36 rounded-control border bg-white px-3 text-sm text-ink outline-none focus:border-primary focus:ring-2 focus:ring-focus/50 max-md:w-full max-md:min-w-0 ${value ? 'border-primary' : 'border-line-strong'}`}>
        <option value="">{any}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  )
}

export type Range = { from: string; to: string }
export type Preset = 'today' | 'week' | 'month' | 'last-month' | 'custom'

export function presetRange(p: Exclude<Preset, 'custom'>, today = isoDay(new Date())): Range {
  const d = new Date(`${today}T00:00`)
  if (p === 'today') return { from: today, to: today }
  if (p === 'week') return { from: addDays(today, -((d.getDay() + 6) % 7)), to: today }
  if (p === 'month') return { from: `${today.slice(0, 8)}01`, to: today }
  const first = new Date(d.getFullYear(), d.getMonth() - 1, 1), last = new Date(d.getFullYear(), d.getMonth(), 0)
  return { from: isoDay(first), to: isoDay(last) }
}
export function presetOf(r: Range): Preset {
  for (const p of ['today', 'week', 'month', 'last-month'] as const) { const x = presetRange(p); if (x.from === r.from && x.to === r.to) return p }
  return 'custom'
}

// Quick ranges as a segmented control; "Custom" reveals the two date boxes (hidden otherwise, to keep the row short).
export function DateRangePicker({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  const cur = presetOf(value)
  const [custom, setCustom] = useState(cur === 'custom')
  const presets: { id: Exclude<Preset, 'custom'>; label: string }[] = [{ id: 'today', label: 'Today' }, { id: 'week', label: 'This week' }, { id: 'month', label: 'This month' }, { id: 'last-month', label: 'Last month' }]
  const showDates = custom || cur === 'custom'
  const seg = (on: boolean) => `h-8 cursor-pointer rounded-lg px-3 text-label font-semibold whitespace-nowrap transition-colors ${on ? 'bg-primary text-white' : 'text-primary-deep hover:bg-primary-light'}`
  const date = 'h-10 rounded-control border border-line-strong bg-white px-2 text-sm tabular-nums outline-none focus:border-primary focus:ring-2 focus:ring-focus/50'
  return (
    <div role="group" aria-label="Date range" className="max-md:col-span-2">
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Quick ranges" className="inline-flex gap-1 rounded-panel bg-white p-1 ring-1 ring-line-strong ring-inset max-md:flex-wrap">
          {presets.map((p) => (
            <button key={p.id} type="button" aria-pressed={!showDates && cur === p.id} onClick={() => { setCustom(false); onChange(presetRange(p.id)) }} className={seg(!showDates && cur === p.id)}>{p.label}</button>
          ))}
          <button type="button" aria-pressed={showDates} onClick={() => setCustom(true)} className={seg(showDates)}>Custom</button>
        </div>
        {showDates && (
          <>
            <input type="date" aria-label="From date" value={value.from} max={value.to} onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value })} className={date} />
            <span aria-hidden className="text-muted">–</span>
            <input type="date" aria-label="To date" value={value.to} min={value.from} onChange={(e) => e.target.value && onChange({ ...value, to: e.target.value })} className={date} />
          </>
        )}
      </div>
    </div>
  )
}
