// Appears when rows are selected: "12 selected" plus the actions. Sticks to the bottom on phones.
import type { ReactNode } from 'react'

export function BulkBar({ count, onClear, children }: { count: number; onClear: () => void; children: ReactNode }) {
  if (count === 0) return null
  return (
    <div role="region" aria-label="Actions for selected rows"
      className="sticky bottom-4 z-20 flex flex-wrap items-center gap-3 rounded-card border border-line bg-ink px-4 py-3 text-white shadow-[var(--shadow-overlay)] max-md:fixed max-md:inset-x-3 max-md:bottom-20">
      <span className="text-sm font-semibold tabular-nums">{count} selected</span>
      <div className="flex flex-1 flex-wrap items-center gap-2">{children}</div>
      <button type="button" onClick={onClear} className="text-sm font-medium text-white/80 hover:text-white focus-visible:outline-3 focus-visible:outline-white">Clear</button>
    </div>
  )
}

// A button for the bulk bar (light on the dark bar)
export function BulkButton({ children, onClick, danger }: { children: ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick}
      className={`h-9 rounded-lg px-3 text-label font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white max-md:h-11 ${danger ? 'bg-danger text-white hover:bg-danger-ink' : 'bg-white/15 text-white hover:bg-white/25'}`}>
      {children}
    </button>
  )
}
