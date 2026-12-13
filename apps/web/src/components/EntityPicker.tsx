// Search-as-you-type picker for people or classes. Arrow keys move, Enter picks, Esc closes.
// `search` is called with the typed text and returns matches (so it works with any list: students, teachers, classes).
import { useEffect, useId, useRef, useState } from 'react'
import { Avatar } from './Avatar'

export type Entity = { id: number; name: string; sub?: string }

type Props = { label: string; placeholder?: string; search: (q: string) => Promise<Entity[]>; onPick: (e: Entity) => void; exclude?: number[]; hideLabel?: boolean }

export function EntityPicker({ label, placeholder = 'Search by name or ID', search, onPick, exclude = [], hideLabel }: Props) {
  const id = useId()
  const [q, setQ] = useState('')
  const [items, setItems] = useState<Entity[]>([])
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState(0)
  const run = useRef(0)

  useEffect(() => {
    if (!open) return
    const n = ++run.current
    const t = setTimeout(() => search(q).then((r) => { if (n === run.current) { setItems(r.filter((x) => !exclude.includes(x.id)).slice(0, 8)); setAt(0) } }).catch(() => setItems([])), 200)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, open])

  const pick = (e: Entity) => { onPick(e); setQ(''); setOpen(false) }
  return (
    <div className="relative flex flex-col gap-1.5">
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'text-label font-medium text-ink'}>{label}</label>
      <input id={id} role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list" autoComplete="off" value={q} placeholder={placeholder}
        onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 120)} onChange={(e) => { setQ(e.target.value); setOpen(true) }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setAt((a) => Math.min(a + 1, items.length - 1)) }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((a) => Math.max(a - 1, 0)) }
          else if (e.key === 'Enter' && open && items[at]) { e.preventDefault(); pick(items[at]!) }
          else if (e.key === 'Escape') setOpen(false)
        }}
        className="h-11 rounded-control border border-line-strong bg-white px-3 text-sm outline-none placeholder:text-faint focus:border-primary focus:ring-2 focus:ring-focus/50" />
      {open && (
        <ul id={`${id}-list`} role="listbox" className="absolute top-full z-30 mt-1 max-h-72 w-full overflow-auto rounded-panel border border-line bg-white py-1 shadow-[var(--shadow-overlay)]">
          {items.length === 0 ? <li className="px-3 py-3 text-sm text-muted">No match{q ? ` for “${q}”` : ''}</li> : items.map((it, i) => (
            <li key={it.id} role="option" aria-selected={i === at} onMouseDown={(e) => { e.preventDefault(); pick(it) }} onMouseEnter={() => setAt(i)}
              className={`flex cursor-pointer items-center gap-3 px-3 py-2 ${i === at ? 'bg-primary-subtle' : ''}`}>
              <Avatar name={it.name} size="sm" />
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{it.name}</span>{it.sub && <span className="block truncate text-xs text-muted">{it.sub}</span>}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
