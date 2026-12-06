// One leave request on the review page (spec S17, Figma 15): avatar, name, type chip, dates with a
// "2 days" chip, the reason in quotes, and Reject / Approve while it is pending (a checkbox selects it for bulk).
import { Avatar } from '../Avatar'
import { Button } from '../Button'
import { Icon } from '../Icon'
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

export function RequestCard({ leave: l, memberLabel, selected, onSelect, onApprove, onReject }: Props) {
  const pending = l.status === 'PENDING'
  return (
    <article aria-label={`Leave request from ${l.user.name}`}
      className={`flex flex-col gap-3 rounded-2xl border-2 p-5 shadow-card max-md:p-4 ${selected ? 'border-primary bg-primary-subtle' : 'border-line bg-white'}`}>
      <div className="flex items-start gap-3">
        {pending && (
          <input type="checkbox" checked={selected} onChange={onSelect} aria-label={`Select request from ${l.user.name}`}
            className="mt-3 size-4 shrink-0 accent-primary" />
        )}
        <Avatar tone="plain" size="base" name={l.user.name} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{l.user.name}</p>
          <p className="text-xs text-muted">{[l.user.code, memberLabel].filter(Boolean).join(' · ')}</p>
        </div>
        <TypeChip type={l.type} />
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Icon name="calendar" className="size-4 text-muted" />
        <span className="font-semibold tabular-nums">{rangeText(l.fromDate, l.toDate)}</span>
        <span className="rounded-xl bg-primary-light px-2 py-0.5 text-xs font-semibold text-primary-deep tabular-nums">
          {daysText(dayCount(l.fromDate, l.toDate))}
        </span>
      </div>

      {l.reason ? <p className="text-sm">“{l.reason}”</p> : <p className="text-sm text-faint">No reason given</p>}

      <div className="flex flex-wrap items-center justify-end gap-3">
        {pending ? (
          <>
            <Button variant="secondary" block={false} onClick={onReject} aria-label={`Reject request from ${l.user.name}`}>Reject</Button>
            <Button block={false} onClick={onApprove} aria-label={`Approve request from ${l.user.name}`}>Approve</Button>
          </>
        ) : (
          <>
            {l.reviewedBy && <span className="mr-auto text-xs text-muted">Reviewed by {l.reviewedBy.name}</span>}
            <StatusBadge status={l.status} />
          </>
        )}
      </div>
    </article>
  )
}
