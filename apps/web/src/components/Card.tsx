// White card (Design System v3): card radius (16 px), line border, soft shadow, 24 px padding.
// Optional header row: icon, title (18 px bold), a grey count, a subtitle and an action on the right.
import type { ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

type Props = {
  title?: ReactNode
  subtitle?: string
  count?: number // small grey number after the title (e.g. "Leave requests 2")
  icon?: IconName
  action?: ReactNode
  children: ReactNode
  className?: string
}

export function Card({ title, subtitle, count, icon, action, children, className = '' }: Props) {
  return (
    <section aria-label={typeof title === 'string' ? title : undefined}
      className={`rounded-card border border-line bg-white p-6 shadow-card max-md:p-4 ${className}`}>
      {title && (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            {icon && (
              <span className="grid size-9 shrink-0 place-items-center rounded-panel bg-primary-light text-primary-dark">
                <Icon name={icon} className="size-[18px]" />
              </span>
            )}
            <div>
              <h2 className="text-lg font-bold">
                {title}
                {count !== undefined && count > 0 && <span className="ml-1 text-sm font-semibold text-muted tabular-nums">{count}</span>}
              </h2>
              {subtitle && <p className="mt-0.5 text-label text-muted">{subtitle}</p>}
            </div>
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
