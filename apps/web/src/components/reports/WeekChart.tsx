// Week-by-week attendance as a line: one point per week, a dashed target line, and a readout that follows
// the point under the mouse or keyboard focus (the last week when nothing is picked). A line needs no zero
// baseline, so the scale starts near the lowest week and small changes stay visible. A hidden table repeats the data.
import { useState } from 'react'

type Week = { label: string; rate: number | null }
const W = 640, H = 200, PAD = { l: 36, r: 16, t: 16, b: 28 }

export function WeekChart({ weeks, target }: { weeks: Week[]; target: number }) {
  const [pick, setPick] = useState(-1)
  const rates = weeks.map((w) => w.rate).filter((r): r is number => r !== null)
  const lo = Math.min(50, Math.floor(Math.min(...rates, target) / 10) * 10)
  const ticks = [lo, ...[60, 70, 80, 90].filter((t) => t > lo), 100]
  const x = (i: number) => PAD.l + (weeks.length === 1 ? (W - PAD.l - PAD.r) / 2 : (i * (W - PAD.l - PAD.r)) / (weeks.length - 1))
  const y = (r: number) => PAD.t + ((100 - r) * (H - PAD.t - PAD.b)) / (100 - lo)
  const pts = weeks.map((w, i) => (w.rate === null ? null : { i, x: x(i), y: y(w.rate), rate: w.rate }))
  const path = pts.reduce((d, p, i) => (p ? `${d}${d && pts[i - 1] ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}` : d), '')
  const shown = pick >= 0 ? pick : weeks.length - 1
  const cur = weeks[shown]
  const prev = shown > 0 ? weeks[shown - 1]!.rate : null
  const diff = cur?.rate != null && prev !== null ? cur.rate - prev : null

  if (weeks.length === 0) return null
  return (
    <div className="flex flex-col gap-3">
      <p role="status" className="flex min-h-6 flex-wrap items-baseline gap-x-2 text-sm text-muted">
        <span className="font-medium text-ink">{cur?.label}</span>
        <strong className="text-lg font-bold text-ink tabular-nums">{cur?.rate == null ? 'No one marked' : `${cur.rate}%`}</strong>
        {diff !== null && <span className="tabular-nums">{diff === 0 ? 'same as the week before' : `${diff > 0 ? 'up' : 'down'} ${Math.abs(diff)} points from the week before`}</span>}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full overflow-visible" role="img"
        aria-label={`Weekly attendance: ${weeks.map((w) => `${w.label} ${w.rate ?? 'no data'}${w.rate === null ? '' : '%'}`).join(', ')}`}
        onMouseLeave={() => setPick(-1)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeWidth="1" />
            <text x={PAD.l - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted text-[11px] tabular-nums">{t}</text>
          </g>
        ))}
        <line x1={PAD.l} x2={W - PAD.r} y1={y(target)} y2={y(target)} stroke="var(--color-muted)" strokeWidth="1.5" strokeDasharray="6 4" />
        <text x={W - PAD.r} y={y(target) - 6} textAnchor="end" className="fill-muted text-[11px] font-semibold">Target {target}%</text>
        {pick >= 0 && <line x1={x(pick)} x2={x(pick)} y1={PAD.t} y2={H - PAD.b} stroke="var(--color-focus)" strokeWidth="1" />}
        <path d={path} fill="none" stroke="var(--color-primary)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {pts.map((p) => p && (
          <g key={p.i}>
            <circle cx={p.x} cy={p.y} r={p.i === shown ? 6 : 4.5} fill={p.rate < target ? 'var(--color-danger)' : 'var(--color-primary)'} stroke="white" strokeWidth="2" />
            <circle cx={p.x} cy={p.y} r="16" fill="transparent" tabIndex={0} role="button" aria-label={`${weeks[p.i]!.label}: ${p.rate}%`}
              className="cursor-pointer outline-none focus-visible:stroke-focus focus-visible:stroke-[3]"
              onMouseEnter={() => setPick(p.i)} onFocus={() => setPick(p.i)} onBlur={() => setPick(-1)} />
          </g>
        ))}
        {weeks.map((w, i) => (weeks.length <= 8 || i % Math.ceil(weeks.length / 8) === 0 || i === weeks.length - 1) && (
          <text key={w.label} x={x(i)} y={H - 8} textAnchor="middle" className="fill-muted text-[11px]">{w.label.replace('Week of ', '')}</text>
        ))}
      </svg>
      <table className="sr-only"><caption>Attendance by week</caption>
        <thead><tr><th>Week</th><th>Rate</th></tr></thead>
        <tbody>{weeks.map((w) => <tr key={w.label}><td>{w.label}</td><td>{w.rate === null ? 'No one marked' : `${w.rate}%`}</td></tr>)}</tbody>
      </table>
    </div>
  )
}
