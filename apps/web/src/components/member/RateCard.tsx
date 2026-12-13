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
  // The student's own hero, the same brand gradient as the dashboard's rate card.
  // "Short" uses the Absent on-hero colour, "On track" the Present on-hero green (both tokens in index.css).
  return (
    <section aria-label="Attendance standing" className="bg-hero-gradient rounded-hero p-7 text-white shadow-hero max-md:p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-on-hero">{label}</p>
        {percent !== null && (
          <span className={`rounded-panel px-2.5 py-1 text-xs font-semibold ${s.safe ? 'bg-present-on-hero text-present-ink' : 'bg-danger-on-hero text-danger-ink'}`}>
            {s.safe ? 'On track' : 'Short'}
          </span>
        )}
      </div>
      <p className="mt-1 font-display text-[64px] leading-[1.05] font-bold tracking-[-0.03em] tabular-nums max-sm:text-[52px]">
        {percent === null ? '—' : `${percent}%`}
      </p>
      <p className="mt-2 text-base font-semibold">{s.text}</p>

      {/* Bar with a fixed tick at 75% so "how far from the line" is visible at a glance */}
      <div className="relative mt-4 h-4 rounded-lg bg-white/20" role="progressbar" aria-label="Attendance rate"
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent ?? 0}>
        <div className="h-full rounded-lg" style={{ width: `${percent ?? 0}%`, background: s.safe ? 'var(--color-present-on-hero)' : 'var(--color-danger-on-hero)' }} />
        <span aria-hidden className="absolute -top-1 h-6 w-0.5 bg-white" style={{ left: `${REQUIRED_PERCENT}%` }} />
      </div>
      <div className="relative mt-1.5 h-4 text-xs text-on-hero tabular-nums">
        <span className="absolute -translate-x-1/2" style={{ left: `${REQUIRED_PERCENT}%` }}>{REQUIRED_PERCENT}% needed</span>
      </div>
    </section>
  )
}
