// The brand hero of the dashboard: today's attendance rate in big type, how far it is from the target,
// and one stacked bar showing where everyone expected today stands (Present, Late, Absent, On leave, Not yet).
import type { DashboardV2 } from '../../api/contracts'
import { STATUS_META, STATUS_ORDER } from './status'

export function HeroRate({ summary, target = 75 }: { summary: DashboardV2['summary']; target?: number }) {
  const count = { PRESENT: summary.present, LATE: summary.late, ABSENT: summary.absent, LEAVE: summary.leave, NOT_YET: summary.notYet }
  const parts = STATUS_ORDER.filter((k) => count[k] > 0)
  const r = summary.rate
  const vsTarget = r === null ? 'Nobody has been marked yet today'
    : r >= target ? `${r - target} points above the ${target}% target` : `${target - r} points below the ${target}% target`
  const line = summary.expected === 0 ? 'No class has started yet today.'
    : summary.notYet === 0 ? 'Everyone expected has checked in.' : `${summary.notYet} still to check in.`

  return (
    <section aria-label="Attendance summary"
      className="bg-hero-gradient flex flex-wrap items-center gap-8 rounded-hero p-7 text-white shadow-hero max-sm:p-5">
      <div className="min-w-[200px] flex-none">
        <div className="text-sm font-medium text-on-hero">Attendance rate today</div>
        <div className="text-7xl leading-[1.05] font-display font-semibold tracking-[-0.03em] tabular-nums max-sm:text-[56px]">{r === null ? '—' : `${r}%`}</div>
        <div className="mt-1 text-sm text-on-hero">{vsTarget}</div>
      </div>
      <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-3.5">
        <div className="text-lg font-semibold">{line}</div>
        <div role="img" aria-label={STATUS_ORDER.map((k) => `${STATUS_META[k].label} ${count[k]}`).join(', ')}
          className="flex h-4 overflow-hidden rounded-lg bg-white/20">
          {parts.map((k) => (
            <div key={k} style={{ flex: `${count[k]} 1 0`, background: STATUS_META[k].onHero }} className="border-r-2 border-primary last:border-r-0" />
          ))}
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {parts.map((k) => (
            <span key={k} className="inline-flex items-center gap-2 text-label">
              <span className="size-2.5 rounded-full" style={{ background: STATUS_META[k].onHero }} aria-hidden />
              {STATUS_META[k].label} <strong className="tabular-nums">{count[k]}</strong>
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}
