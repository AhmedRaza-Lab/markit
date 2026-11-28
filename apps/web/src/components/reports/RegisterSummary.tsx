// Phone view of the register (spec S16, responsive): a simple list with name, ID, % and Regular / Short.
// The full grid is one tap away (toggle on the Reports page).
import { Avatar } from '../Avatar'
import { StandingTag } from './RegisterGrid'
import type { RegisterMember } from './register'

export function RegisterSummary({ members }: { members: RegisterMember[] }) {
  return (
    <ul aria-label="Summary">
      {members.map((m) => (
        <li key={m.userId} className="flex min-h-14 items-center gap-3 border-b border-line px-4 py-2.5 last:border-b-0">
          <Avatar name={m.name} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium">{m.name}</div>
            {m.code && <div className="text-xs text-muted">{m.code}</div>}
          </div>
          <span className={`text-sm font-semibold tabular-nums ${m.short ? 'text-danger' : ''}`}>
            {m.summary.percent === null ? '—' : `${m.summary.percent}%`}
          </span>
          <StandingTag member={m} />
        </li>
      ))}
    </ul>
  )
}
