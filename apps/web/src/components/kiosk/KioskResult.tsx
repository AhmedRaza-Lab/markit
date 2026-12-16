// The big coloured panel the kiosk shows for 3 seconds after each ID (spec S8 "Result").
// Green = present, amber = late, red = not found or another problem, slate = already marked.
// `footer` is an empty slot for the later "Not you? Undo" button (ADR-014, needs API change D3).
import type { ReactNode } from 'react'
import { Icon, type IconName } from '../Icon'
import { initials } from '../Avatar'

export type KioskOutcome =
  | { kind: 'present' | 'late'; name: string; time: string; className: string }
  | { kind: 'already' | 'error' | 'cancelled'; message: string }

const LOOK: Record<KioskOutcome['kind'], { panel: string; icon: IconName }> = {
  present: { panel: 'bg-present-strong', icon: 'check' },
  late: { panel: 'bg-warning', icon: 'clock' },
  already: { panel: 'bg-notyet', icon: 'info' },
  error: { panel: 'bg-danger', icon: 'alert' },
  cancelled: { panel: 'bg-muted', icon: 'x' },
}

// One sentence for the screen reader (the live region in the kiosk page reads it out).
export function outcomeText(o: KioskOutcome) {
  if ('name' in o) return `${o.name}, ${o.kind === 'late' ? 'Late' : 'Present'} at ${o.time}, ${o.className}`
  return o.message
}

export function KioskResult({ outcome, footer }: { outcome: KioskOutcome; footer?: ReactNode }) {
  const look = LOOK[outcome.kind]
  const marked = 'name' in outcome ? outcome : null

  return (
    <div className={`flex flex-1 flex-col items-center justify-center gap-5 rounded-card px-8 py-12 text-center text-white ${look.panel}`}>
      {marked ? (
        <>
          <span aria-hidden className="grid size-24 place-items-center rounded-full bg-white/20 text-3xl font-semibold">
            {initials(marked.name)}
          </span>
          <h2 className="text-[40px] leading-tight font-bold tracking-[-0.02em]">{marked.name}</h2>
          <p className="flex items-center gap-2 text-2xl font-semibold">
            <Icon name={look.icon} className="size-7" />
            {marked.kind === 'late' ? 'Late' : 'Present'} · <time className="tabular-nums">{marked.time}</time>
          </p>
          <p className="text-xl text-white/85">{marked.className}</p>
        </>
      ) : (
        <>
          <span className="grid size-24 place-items-center rounded-full bg-white/20">
            <Icon name={look.icon} className="size-12" />
          </span>
          <h2 className="max-w-xl text-[40px] leading-tight font-bold tracking-[-0.02em]">{'message' in outcome && outcome.message}</h2>
        </>
      )}

      {footer}
    </div>
  )
}
