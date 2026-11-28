// Right-side panel used by the Add/Edit member and Bulk upload screens (spec S10, S11).
// 480 px wide on desktop, full screen on phones. Esc, the X button and the dark backdrop all call onClose;
// the parent decides whether to ask "Discard changes?" first.
import type { ReactNode } from 'react'
import { Icon } from '../Icon'
import { useFocusTrap } from './useFocusTrap'

type Props = {
  title: string
  subtitle?: string
  onClose: () => void
  footer?: ReactNode // buttons pinned to the bottom
  children: ReactNode
}

export function Drawer({ title, subtitle, onClose, footer, children }: Props) {
  const { ref, onKeyDown } = useFocusTrap<HTMLElement>(onClose)

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-brand-950/40" onClick={onClose}>
      <aside
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        onKeyDown={onKeyDown}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-[480px] flex-col border-l border-line bg-white shadow-[var(--shadow-overlay)] max-md:max-w-none max-md:border-0"
      >
        <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-5 max-md:px-4">
          <div className="min-w-0">
            <h2 id="drawer-title" className="truncate text-xl font-semibold tracking-[-0.01em]">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary max-md:size-11"
          >
            <Icon name="x" />
          </button>
        </header>

        <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 py-5 max-md:px-4">{children}</div>

        {footer && <footer className="flex flex-wrap justify-end gap-3 border-t border-line px-6 py-4 max-md:px-4">{footer}</footer>}
      </aside>
    </div>
  )
}
