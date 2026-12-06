// One line that says what timing applies, plus chips that say where each part comes from.
// Used on Home, Today, the class list and attendance records, so nobody has to guess why a student is Late.
import type { EffectiveTiming, Source } from '../../api/contracts'
import { DAY_LABEL } from '../../lib/format'

const SOURCE_LABEL: Record<Source, string> = {
  PERSON: 'Your custom timing', SESSION: 'Today only', SCHEDULE: 'Schedule', GROUP: 'Class', DEPARTMENT: 'Department', CAMPUS: 'Campus', ORG: 'Organization',
}
const SOURCE_TONE: Record<Source, string> = {
  PERSON: 'border-warning/40 bg-warning-subtle text-warning-ink', SESSION: 'border-primary/30 bg-primary-light text-primary-deep',
  SCHEDULE: 'border-line bg-surface-muted text-muted', GROUP: 'border-line bg-surface-muted text-muted', DEPARTMENT: 'border-line bg-surface-muted text-muted',
  CAMPUS: 'border-line bg-surface-muted text-muted', ORG: 'border-line bg-surface-muted text-muted',
}

export function SourceChip({ source, name }: { source: Source; name?: string }) {
  return <span title={name} className={`inline-flex items-center rounded-xl border px-2 py-0.5 text-[11px] font-semibold ${SOURCE_TONE[source]}`}>{name && source !== 'ORG' && source !== 'PERSON' && source !== 'SESSION' ? name : SOURCE_LABEL[source]}</span>
}

export const timingLine = (t: EffectiveTiming) =>
  `${t.startTime.value}–${t.endTime.value} · grace ${t.graceMin.value} min · late until ${t.lateCutoffMin.value} min`

export function EffectiveTimingSummary({ timing, compact }: { timing: EffectiveTiming; compact?: boolean }) {
  // Distinct sources, most specific first, so "Department: Computer Science" shows once.
  const seen = new Map<string, { source: Source; name: string }>()
  for (const f of [timing.startTime, timing.graceMin, timing.lateCutoffMin, timing.afterCutoff, timing.opensBeforeMin]) seen.set(`${f.source}${f.sourceName}`, { source: f.source, name: f.sourceName })
  const rows: [string, { value: unknown; source: Source; sourceName: string }][] = [
    ['Starts', timing.startTime], ['Ends', timing.endTime], ['Opens before', timing.opensBeforeMin], ['Grace', timing.graceMin], ['Late cutoff', timing.lateCutoffMin],
    ['After cutoff', timing.afterCutoff], ['Closes after end', timing.closesAfterEndMin], ['Working days', timing.workingDays],
  ]
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-sm tabular-nums">{timingLine(timing)}</p>
      <div className="flex flex-wrap gap-1.5">{[...seen.values()].map((s) => <SourceChip key={s.source + s.name} {...s} />)}</div>
      {!compact && (
        <details className="mt-1 text-xs text-muted">
          <summary className="w-fit cursor-pointer font-semibold text-primary-dark focus-visible:outline-3 focus-visible:outline-focus">How is this decided?</summary>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            {rows.map(([label, f]) => (
              <div key={label} className="contents">
                <dt>{label}</dt>
                <dd className="text-ink tabular-nums">{Array.isArray(f.value) ? (f.value as string[]).map((d) => DAY_LABEL[d]).join(', ') : String(f.value)}{typeof f.value === 'number' ? ' min' : ''} <span className="text-muted">· {f.sourceName}</span></dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </div>
  )
}
