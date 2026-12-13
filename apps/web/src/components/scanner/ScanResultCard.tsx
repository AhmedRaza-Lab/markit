// The big card that answers every scan (v3 colours): green Present, amber Late by N min, slate Already marked, red a reason.
// It is an aria-live "assertive" region, so a screen reader announces the result without moving focus.
import type { ReactNode } from 'react'
import type { ScanResponse } from '../../api/contracts'
import { initials } from '../Avatar'
import { Icon, type IconName } from '../Icon'
import { timeOf } from '../../lib/format'
import { toneOf, type Tone } from './scanFeedback'

const LOOK: Record<Tone, { panel: string; icon: IconName; word: string }> = {
  good: { panel: 'border-present/40 bg-present-subtle text-present-ink', icon: 'check', word: 'Present' },
  late: { panel: 'border-warning/40 bg-warning-subtle text-warning-ink', icon: 'clock', word: 'Late' },
  info: { panel: 'border-notyet/30 bg-notyet-subtle text-notyet-ink', icon: 'info', word: 'Already marked' },
  bad: { panel: 'border-danger/40 bg-danger-subtle text-danger-ink', icon: 'alert', word: 'Not marked' },
}
const BAD_TITLE: Record<string, string> = {
  WRONG_CLASS: 'Not in this class', UNKNOWN: 'Unknown card', REVOKED: 'Card replaced', TOO_EARLY: 'Too early', CLOSED: 'Session closed', INACTIVE: 'Account inactive', NO_SESSION: 'No class right now',
}

export function ScanResultCard({ result, action, idle }: { result: ScanResponse | null; action?: ReactNode; idle?: string }) {
  if (!result)
    return <div aria-live="assertive" className="grid min-h-28 place-items-center rounded-card border border-dashed border-line-strong bg-white px-4 text-center text-sm text-muted">{idle ?? 'Waiting for a card…'}</div>
  const tone = toneOf(result), look = LOOK[tone]
  const title = tone === 'bad' ? (result.result === 'ACCEPTED' ? 'Counted as Absent' : BAD_TITLE[result.result] ?? 'Not marked') : tone === 'late' ? `Late by ${result.lateByMin ?? 0} min` : tone === 'info' ? `Already marked ${timeOf(result.firstScanAt)}` : 'Present'
  return (
    <div aria-live="assertive" role="status" className={`flex items-center gap-4 rounded-card border p-4 ${look.panel}`}>
      <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full bg-white/70 text-lg font-bold">{result.student ? initials(result.student.name) : <Icon name={look.icon} className="size-7" />}</span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-xl font-bold tracking-[-0.01em]"><Icon name={look.icon} className="size-5 shrink-0" />{title}</p>
        {result.student && <p className="truncate text-base font-semibold text-ink">{result.student.name} <span className="text-sm font-normal text-muted tabular-nums">{result.student.code}</span></p>}
        <p className="text-sm text-ink/80">{result.checkInAt ? <time className="tabular-nums" dateTime={result.checkInAt}>{timeOf(result.checkInAt)}</time> : null}{result.checkInAt ? ' · ' : ''}{result.message}</p>
      </div>
      {action}
    </div>
  )
}
