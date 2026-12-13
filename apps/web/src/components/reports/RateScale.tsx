// A rate drawn as a dot on a 50–100% track, with a tick at the target. The track starts at 50 on purpose:
// a bar from 0 made 92% and 96% look the same. The scale is printed once in the list's header (ScaleLegend).
export const SCALE_MIN = 50
const pos = (rate: number) => Math.min(100, Math.max(0, ((rate - SCALE_MIN) / (100 - SCALE_MIN)) * 100))

export function RateScale({ rate, target }: { rate: number | null; target: number }) {
  const low = rate !== null && rate < target
  return (
    <div aria-hidden className="relative h-4 w-full">
      <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-canvas" />
      {rate !== null && <div className={`absolute top-1/2 left-0 h-1 -translate-y-1/2 rounded-full ${low ? 'bg-danger/25' : 'bg-present/25'}`} style={{ width: `${pos(rate)}%` }} />}
      <div className="absolute top-0 h-4 w-px bg-muted/60" style={{ left: `${pos(target)}%` }} />
      {rate !== null && (
        <div className={`absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white ${low ? 'bg-danger' : 'bg-present'}`} style={{ left: `${pos(rate)}%` }} />
      )}
    </div>
  )
}

export function ScaleLegend({ target }: { target: number }) {
  return (
    <div aria-hidden className="relative h-4 w-full text-[11px] text-muted tabular-nums">
      <span className="absolute left-0">{SCALE_MIN}%</span>
      <span className="absolute -translate-x-1/2 font-semibold text-ink" style={{ left: `${pos(target)}%` }}>{target}% target</span>
      <span className="absolute right-0">100%</span>
    </div>
  )
}
