// A horizontal bar of one class window: scans open → on time (Present) → Late → after the cutoff → class ends → scans close.
// Colours match the status colours; each part also has a text label, so it never relies on colour alone.
type Props = { start: string; end: string; opens: number; grace: number; cutoff: number; closes: number; after: 'LATE' | 'ABSENT' }

const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h! * 60 + m! }
const hm = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(Math.round(min % 60)).padStart(2, '0')}`

export function TimingTimeline({ start, end, opens, grace, cutoff, closes, after }: Props) {
  const s = toMin(start), e = toMin(end)
  const t0 = s - opens, t1 = s, t2 = s + grace, t3 = Math.min(Math.max(s + cutoff, t2), Math.max(e, t2)), t4 = Math.max(e, t3), t5 = t4 + closes
  const total = Math.max(1, t5 - t0)
  const w = (a: number, b: number) => `${(Math.max(0, b - a) / total) * 100}%`
  const parts = [
    { label: 'Opens', from: t0, to: t1, cls: 'bg-notyet-subtle text-notyet-ink' },
    { label: 'Present', from: t1, to: t2, cls: 'bg-present-subtle text-present-ink' },
    { label: 'Late', from: t2, to: t3, cls: 'bg-warning-subtle text-warning' },
    { label: after === 'ABSENT' ? 'Absent' : 'Late', from: t3, to: t4, cls: after === 'ABSENT' ? 'bg-danger-subtle text-danger' : 'bg-warning-subtle text-warning' },
    { label: 'Closes', from: t4, to: t5, cls: 'bg-notyet-subtle text-notyet-ink' },
  ].filter((p) => p.to > p.from)
  const w2 = (a: number, b: number) => ((Math.max(0, b - a) / total) * 100)
  // The bar shows proportions; the legend under it always has the exact times (narrow parts cannot hold text).
  return (
    <figure aria-label={`Timeline: scans open ${hm(t0)}, on time until ${hm(t2)}, late until ${hm(t3)}, class ends ${hm(t4)}`}>
      <div className="flex h-8 overflow-hidden rounded-lg border border-line text-[11px] font-semibold">
        {parts.map((p) => <div key={p.label + p.from} style={{ width: w(p.from, p.to) }} className={`grid min-w-0 place-items-center overflow-hidden px-1 ${p.cls}`}>{w2(p.from, p.to) > 12 ? p.label : ""}</div>)}
      </div>
      <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted tabular-nums">
        <div className="flex gap-1.5"><dt>Scans open</dt><dd className="font-medium text-ink">{hm(t0)}</dd></div>
        <div className="flex gap-1.5"><dt className="text-present-ink">Present until</dt><dd className="font-medium text-ink">{hm(t2)}</dd></div>
        <div className="flex gap-1.5"><dt className="text-warning">{after === "ABSENT" ? "Late until" : "Late"}</dt><dd className="font-medium text-ink">{hm(t3)}{after === "ABSENT" ? "" : ", then still late"}</dd></div>
        <div className="flex gap-1.5"><dt>Ends</dt><dd className="font-medium text-ink">{hm(t4)}</dd></div>
        <div className="flex gap-1.5"><dt>Scans close</dt><dd className="font-medium text-ink">{hm(t5)}</dd></div>
      </dl>
    </figure>
  )
}
