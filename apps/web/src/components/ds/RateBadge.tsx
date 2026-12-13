// An attendance % as a pill: red (Absent colours) under the target, green (Present colours) at or above it, grey "—" when nothing counted.
// Used in ranked lists and tables where the number alone has to say "fine" or "act on this".
export function RateBadge({ rate, target = 75 }: { rate: number | null; target?: number }) {
  const look = rate === null ? 'border-notyet/20 bg-notyet-subtle text-notyet-ink' : rate < target ? 'border-danger/25 bg-danger-subtle text-danger-ink' : 'border-present/30 bg-present-subtle text-present-ink'
  return (
    <span className={`inline-flex min-w-12 justify-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${look}`}>
      {rate === null ? '—' : `${rate}%`}
    </span>
  )
}
