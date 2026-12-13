// "More filters" (2026-12-13): the filters people rarely change (department, teacher…) live behind one button
// with a count of how many are on, so the main row keeps only what is used every day.
// Opens a small panel under the button; closes on Escape, on a click outside, or with Done.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from './Icon'

export function FilterMore({ count, children, onClear }: { count: number; children: ReactNode; onClear?: () => void }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  return (
    <div ref={box} className="relative">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-control border bg-white px-3.5 text-sm font-semibold transition-colors ${count ? 'border-primary text-primary-dark' : 'border-line-strong text-ink hover:bg-primary-subtle'}`}>
        <Icon name="menu" className="size-4" /> More filters
        {count > 0 && <span className="grid size-5 place-items-center rounded-full bg-primary text-2xs text-white tabular-nums">{count}</span>}
      </button>
      {open && (
        <div role="dialog" aria-label="More filters"
          className="absolute left-0 z-30 mt-2 flex w-72 flex-col gap-3 rounded-card border border-accent-line bg-white p-4 shadow-[var(--shadow-overlay)] [&_select]:w-full">
          {children}
          <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
            {onClear && count > 0 ? <button type="button" onClick={onClear} className="cursor-pointer text-sm font-semibold text-primary-dark hover:underline">Clear these</button> : <span />}
            <button type="button" onClick={() => setOpen(false)} className="h-9 cursor-pointer rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-dark">Done</button>
          </div>
        </div>
      )}
    </div>
  )
}
