// White card with a 1 px border (Figma surfaces). Optional header row: icon, title, subtitle and an action on the right.
import type { ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

type Props = {
  title?: string
  subtitle?: string
  icon?: IconName
  action?: ReactNode
  children: ReactNode
  className?: string
}

export function Card({ title, subtitle, icon, action, children, className = '' }: Props) {
  return (
    <section className={`rounded-2xl border border-line bg-white p-6 max-md:p-4 ${className}`}>
      {title && (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            {icon && (
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary-subtle text-primary">
                <Icon name={icon} className="size-[18px]" />
              </span>
            )}
            <div>
              <h2 className="text-base font-semibold">{title}</h2>
              {subtitle && <p className="text-[13px] text-muted">{subtitle}</p>}
            </div>
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
