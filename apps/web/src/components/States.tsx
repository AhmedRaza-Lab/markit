// The three "nothing to show yet" states every page needs (spec: docs/06 Design/02 Screens.md, rules at the top):
// EmptyState = no data yet, ErrorCard = loading failed (with Try again), Skeleton = still loading.
import { useEffect, useState, type ReactNode } from 'react'
import { Button } from './Button'
import { Icon, type IconName } from './Icon'

export function EmptyState({ icon = 'inbox', title, help, action }: { icon?: IconName; title: string; help?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 px-2 py-10">
      <span className="mb-1 grid size-10 place-items-center rounded-full bg-primary-light text-primary-dark">
        <Icon name={icon} />
      </span>
      <p className="font-semibold">{title}</p>
      {help && <p className="max-w-sm text-sm text-muted">{help}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

export function ErrorCard({ title, reason, onRetry }: { title: string; reason?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-2 rounded-card border border-danger/30 bg-danger-subtle/40 px-6 py-8">
      <span className="grid size-10 place-items-center rounded-full bg-danger-subtle text-danger"><Icon name="alert" /></span>
      <p className="font-semibold">{title}</p>
      {reason && <p className="text-sm text-muted">{reason}</p>}
      {onRetry && (
        <Button variant="secondary" block={false} onClick={onRetry} className="mt-2">
          <Icon name="refresh" className="size-4" /> Try again
        </Button>
      )}
    </div>
  )
}

// Grey shimmering block. It only appears after 300 ms, so fast loads don't flash.
export function Skeleton({ className = 'h-4 w-full' }: { className?: string }) {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setShow(true), 300)
    return () => clearTimeout(t)
  }, [])
  return <div aria-hidden className={`skeleton rounded-md ${className} ${show ? '' : 'invisible'}`} />
}

// Ready-made skeletons for the common layouts.
export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-4 p-4">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="size-8 rounded-full" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-4 w-24" />
        </div>
      ))}
    </div>
  )
}

// A whole page while it loads, in the page's own shape: title and subtitle, an optional row of number cards,
// an optional tab bar, then the main panel. Nothing jumps when the real page arrives.
export function PageSkeleton({ label, stats = 0, tabs = false }: { label: string; stats?: number; tabs?: boolean }) {
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-6">
      <div className="flex flex-col gap-2"><Skeleton className="h-9 w-64 max-w-full rounded-control" /><Skeleton className="h-4 w-80 max-w-full" /></div>
      {stats > 0 && <div className="flex flex-wrap gap-4">{Array.from({ length: stats }, (_, i) => <Skeleton key={i} className="h-28 flex-[1_1_150px] rounded-card" />)}</div>}
      {tabs && <Skeleton className="h-10 w-full max-w-2xl rounded-control" />}
      <Skeleton className="h-80 rounded-card" />
    </div>
  )
}
