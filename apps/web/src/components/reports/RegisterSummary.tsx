// Phone view of the register (spec S16, responsive; redesigned 2026-12-13): one line per person with their
// marks bar (Present, Late, On leave, Absent), % and Regular / Short. The full grid is one tap away (toggle on the Reports page).
import { StandingTag } from './RegisterGrid'
import { MixBar, Person } from './parts'
import type { RegisterMember } from './register'

export function RegisterSummary({ members }: { members: RegisterMember[] }) {
  return (
    <ul aria-label="Summary">
      {members.map((m) => (
        <li key={m.userId} className="flex flex-col gap-2.5 border-b border-line px-4 py-3 last:border-b-0">
          <div className="flex items-center justify-between gap-3">
            <Person name={m.name} code={m.code} />
            <div className="flex shrink-0 items-center gap-2">
              <span className={`text-sm font-semibold tabular-nums ${m.short ? 'text-danger-ink' : ''}`}>{m.summary.percent === null ? '—' : `${m.summary.percent}%`}</span>
              <StandingTag member={m} />
            </div>
          </div>
          <MixBar mix={m.summary} />
        </li>
      ))}
    </ul>
  )
}
