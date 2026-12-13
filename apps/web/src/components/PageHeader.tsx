// Top of every page (Design System v3): 32 px Lexend title, grey subtitle lines under it, actions on the right.
// On phones the actions drop under the title.
import type { ReactNode } from 'react'

type Props = { title: string; subtitle?: ReactNode[]; actions?: ReactNode }

export function PageHeader({ title, subtitle = [], actions }: Props) {
  return (
    // mb-6 for pages without a gap column; inside a `gap-5` page column the gap already spaces it, so only 4 px are added.
    <header className="mb-6 flex flex-wrap items-start justify-between gap-4 in-[.gap-5]:mb-1 in-[.gap-6]:mb-0">
      <div className="min-w-0">
        <h1 className="text-title font-display font-semibold tracking-[-0.02em] max-sm:text-2xl">{title}</h1>
        {subtitle.filter((line) => line !== '' && line != null && line !== false).map((line, i) => (
          <p key={i} className="mt-1 text-sm text-muted">{line}</p>
        ))}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </header>
  )
}
