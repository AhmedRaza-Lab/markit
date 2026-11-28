// "Am I safe?" block for a student: the big attendance %, one plain sentence that says what it means
// (how many classes they can still miss, or must attend to reach 75%), and a bar with a 75% marker.
// The sentence is worked out from the month's real counts (ADR-010: % = (present + late) / (present + late + absent)).
export const REQUIRED_PERCENT = 75

type Counts = { present: number; late: number; absent: number; percent: number | null }

// How many classes they can still miss (safe) or must attend in a row (short) to be at 75%.
export function standing({ present, late, absent }: Counts) {
  const attended = present + late
  const counted = attended + absent
  if (counted === 0) return { safe: true, text: 'No classes counted yet this month.' }
  const need = REQUIRED_PERCENT / 100
  if (attended / counted >= need) {
    const canMiss = Math.floor(attended / need - counted)
    return {
      safe: true,
      text: canMiss > 0
        ? `You can miss ${canMiss} more ${canMiss === 1 ? 'class' : 'classes'} and stay above ${REQUIRED_PERCENT}%.`
        : `You are just at ${REQUIRED_PERCENT}%. Missing the next class puts you below.`,
    }
  }
  const mustAttend = Math.ceil((need * counted - attended) / (1 - need))
  return { safe: false, text: `Attend the next ${mustAttend} ${mustAttend === 1 ? 'class' : 'classes'} to get back to ${REQUIRED_PERCENT}%.` }
}

export function RateCard({ counts, label = 'This month' }: { counts: Counts; label?: string }) {
  const { percent } = counts
  const s = standing(counts)
  const tone = percent === null ? 'text-ink' : s.safe ? 'text-success' : 'text-danger'
  return (
    <section aria-label="Attendance standing" className="rounded-2xl border border-line bg-white p-6 max-md:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[13px] font-medium text-muted">{label}</p>
        <p className={`text-xs font-semibold ${percent === null ? 'text-muted' : tone}`}>
          {percent === null ? '' : s.safe ? 'On track' : 'Short'}
        </p>
      </div>
      <p className={`mt-1 text-[56px] leading-none font-bold tracking-[-0.03em] tabular-nums ${tone}`}>
        {percent === null ? '—' : `${percent}%`}
      </p>
      <p className="mt-3 text-sm text-ink">{s.text}</p>

      {/* Bar with a fixed tick at 75% so "how far from the line" is visible at a glance */}
      <div className="relative mt-4 h-2 rounded-full bg-surface-muted" role="progressbar" aria-label="Attendance rate"
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent ?? 0}>
        <div className={`h-full rounded-full ${s.safe ? 'bg-success' : 'bg-danger'}`} style={{ width: `${percent ?? 0}%` }} />
        <span aria-hidden className="absolute -top-1 h-4 w-0.5 bg-ink" style={{ left: `${REQUIRED_PERCENT}%` }} />
      </div>
      <div className="relative mt-1.5 h-4 text-[11px] text-muted tabular-nums">
        <span className="absolute -translate-x-1/2" style={{ left: `${REQUIRED_PERCENT}%` }}>{REQUIRED_PERCENT}% needed</span>
      </div>
    </section>
  )
}
