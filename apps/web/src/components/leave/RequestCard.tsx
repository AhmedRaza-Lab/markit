// One leave request on the review page (2026-12-13 pass): a compact card for a 3-across grid.
// Top: who (avatar, name, ID) and the leave type. Middle: the dates as the main fact, with the day count.
// The reason is cut to two lines with "See more" when it is long. Bottom: Reject / Approve (or who decided).
import { useState } from 'react'
import { Avatar } from '../Avatar'
import { Button } from '../Button'
import { StatusBadge } from '../StatusBadge'
import { dayCount, daysText, rangeText, TypeChip, type LeaveItem } from './leaveShared'

type Props = {
  leave: LeaveItem
  memberLabel: string // "Student" / "Employee" / "Member"
  selected: boolean
  onSelect: () => void
  onApprove: () => void
  onReject: () => void
}

const LONG = 90 // characters before "See more"

export function RequestCard({ leave: l, memberLabel, selected, onSelect, onApprove, onReject }: Props) {
  const pending = l.status === 'PENDING'
  const [open, setOpen] = useState(false)
  const long = (l.reason?.length ?? 0) > LONG
  return (
    <article aria-label={`Leave request from ${l.user.name}`}
      className={`flex h-full flex-col rounded-card border bg-white shadow-card transition-colors ${selected ? 'border-primary ring-2 ring-primary/25' : 'border-line hover:border-accent-line'}`}>
      <div className="flex items-center gap-3 px-4 pt-4">
        {pending && (
          <input type="checkbox" checked={selected} onChange={onSelect} aria-label={`Select request from ${l.user.name}`}
            className="size-4 shrink-0 accent-primary" />
        )}
        <Avatar tone="plain" size="base" name={l.user.name} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{l.user.name}</p>
          <p className="truncate text-xs text-muted">{[l.user.code, memberLabel].filter(Boolean).join(' · ')}</p>
        </div>
        <TypeChip type={l.type} />
      </div>

      {/* The dates are what the reviewer decides on, so they get the most weight */}
      <div className="mx-4 mt-3 flex items-baseline justify-between gap-2 rounded-lg border border-accent-line bg-accent-tint px-3 py-2">
        <span className="text-md font-bold tabular-nums">{rangeText(l.fromDate, l.toDate)}</span>
        <span className="shrink-0 text-xs font-semibold text-accent-ink tabular-nums">{daysText(dayCount(l.fromDate, l.toDate))}</span>
      </div>

      <div className="flex-1 px-4 pt-3">
        {l.reason ? (
          <>
            <p className={`text-sm leading-relaxed text-ink ${open ? '' : 'line-clamp-2'}`}>{l.reason}</p>
            {long && (
              <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
                className="mt-1 cursor-pointer text-xs font-semibold text-primary-dark hover:underline">
                {open ? 'See less' : 'See more'}
              </button>
            )}
          </>
        ) : <p className="text-sm text-faint">No reason given</p>}
      </div>

      <div className="mt-4 flex items-center gap-2 border-t border-line px-4 py-3">
        {pending ? (
          <>
            <Button variant="secondary" className="flex-1" onClick={onReject} aria-label={`Reject request from ${l.user.name}`}>Reject</Button>
            <Button className="flex-1" onClick={onApprove} aria-label={`Approve request from ${l.user.name}`}>Approve</Button>
          </>
        ) : (
          <>
            <span className="mr-auto truncate text-xs text-muted">{l.reviewedBy ? `By ${l.reviewedBy.name}` : ''}</span>
            <StatusBadge status={l.status} />
          </>
        )}
      </div>
    </article>
  )
}
