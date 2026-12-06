// Tabs (Design System v2) in two styles: "underline" (page tabs, e.g. Members) and "pill" (filters with counts, e.g. Leave).
// Arrow keys move between tabs (accessibility: role="tablist").
import type { KeyboardEvent } from 'react'

export type TabItem<T extends string> = { value: T; label: string; count?: number }

type Props<T extends string> = {
  items: TabItem<T>[]
  value: T
  onChange: (value: T) => void
  style?: 'underline' | 'pill'
  label: string // what the tabs are for, read by screen readers
}

export function Tabs<T extends string>({ items, value, onChange, style = 'underline', label }: Props<T>) {
  function onKey(e: KeyboardEvent, i: number) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const next = items[(i + (e.key === 'ArrowRight' ? 1 : items.length - 1)) % items.length]!
    onChange(next.value)
    document.getElementById(`tab-${label}-${next.value}`)?.focus()
  }

  return (
    <div role="tablist" aria-label={label}
      className={style === 'underline' ? 'flex gap-6 overflow-x-auto overflow-y-hidden border-b border-line [scrollbar-width:none]' : 'flex flex-wrap gap-2'}>
      {items.map((t, i) => {
        const active = t.value === value
        const look =
          style === 'underline'
            ? `pb-3 text-sm font-semibold ${active ? 'text-primary-dark shadow-[inset_0_-3px_0_var(--color-primary)]' : 'text-muted hover:text-ink'}`
            : `h-9 rounded-[18px] border px-3.5 text-[13px] font-semibold transition-colors ${active ? 'border-primary bg-primary text-white' : 'border-chip-line bg-white text-primary-deep hover:bg-primary-light'}`
        return (
          <button key={t.value} id={`tab-${label}-${t.value}`} role="tab" type="button" aria-selected={active}
            tabIndex={active ? 0 : -1} onClick={() => onChange(t.value)} onKeyDown={(e) => onKey(e, i)}
            className={`flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus ${look}`}>
            {t.label}
            {t.count !== undefined && (
              <span className={`rounded-full px-1.5 text-xs tabular-nums ${active ? (style === 'pill' ? 'bg-white/20' : 'bg-primary-light text-primary-deep') : 'bg-primary-light text-primary-deep'}`}>
                {t.count.toLocaleString()}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
