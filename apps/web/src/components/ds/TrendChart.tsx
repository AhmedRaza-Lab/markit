// Attendance trend card: one bar per day (last 7 or 30 days) from GET /dashboard/trend, a dashed 75% target line,
// and a readout that follows the bar under the mouse or keyboard focus (today when nothing is hovered).
import { useState } from 'react'
import { dashboardTrend } from '../../api/endpoints/reports'
import { useApi } from '../../lib/useApi'
import { toDay } from '../leave/leaveShared'
import { Skeleton } from '../States'
import { Segmented } from './Controls'

const BAR_MAX = 160 // px for 100%

export function TrendCard({ reloadKey = 0 }: { reloadKey?: number }) {
  const [days, setDays] = useState<'7' | '30'>('7')
  const [hover, setHover] = useState(-1)
  const { data, error, reload } = useApi(() => dashboardTrend(days === '7' ? 7 : 30), [days, reloadKey])

  const n = data?.points.length ?? 0
  const target = data?.target ?? 75
  const full = (date: string) => toDay(date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
  const shown = data ? data.points[hover >= 0 && hover < n ? hover : n - 1] : undefined
  const vs = (v: number) => (v >= target ? `${v - target} points above target` : `${target - v} points below target`)

  return (
    <section aria-label="Attendance trend" className="flex min-w-0 flex-[3_1_520px] flex-col gap-4 rounded-card border border-line bg-white p-6 shadow-card max-md:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Attendance trend</h2>
          <p className="mt-0.5 text-label text-muted">
            {!data ? 'Loading…' : data.average === null ? `No attendance recorded in the last ${days} days.` : `Average ${data.average}% over ${days} days. Hover a bar for details.`}
          </p>
        </div>
        <Segmented label="Date range" value={days} onChange={(v) => { setDays(v); setHover(-1) }}
          options={[{ value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }]} />
      </div>

      {error ? (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-panel bg-danger-subtle px-3.5 py-2.5 text-sm text-danger-ink">
          Couldn't load the trend. <button type="button" onClick={reload} className="cursor-pointer font-bold underline">Try again</button>
        </div>
      ) : !data || !shown ? <Skeleton className="h-[244px] rounded-panel" /> : (
        <>
          <div role="status" className="flex min-h-11 items-center gap-3 rounded-panel bg-primary-subtle px-3.5 py-2.5 text-sm">
            <strong className="text-xl text-primary-dark tabular-nums">{shown.rate === null ? '—' : `${shown.rate}%`}</strong>
            <span className="text-muted">
              {hover >= 0 ? full(shown.date) : `Today, ${full(shown.date)}`} · {shown.rate === null ? 'no attendance recorded' : vs(shown.rate)}
            </span>
          </div>

          <div onMouseLeave={() => setHover(-1)} className={`relative flex h-[184px] items-end pt-2 ${n === 7 ? 'gap-3' : 'gap-1'}`}>
            <div className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-focus" style={{ bottom: 24 + (BAR_MAX * target) / 100 }} />
            <span className="pointer-events-none absolute right-0 bg-white px-1 text-xs font-semibold text-primary-dark" style={{ bottom: 28 + (BAR_MAX * target) / 100 }}>
              Target {target}%
            </span>
            {data.points.map((p, i) => {
              const today = i === n - 1
              const d = toDay(p.date)
              const label = n === 7 ? d.toLocaleDateString('en-US', { weekday: 'short' }) : i % 5 === 0 || today ? String(d.getDate()) : ''
              return (
                <button key={p.date} type="button" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)}
                  aria-label={`${full(p.date)}: ${p.rate === null ? 'no attendance recorded' : `${p.rate}% attendance`}`}
                  className="group flex h-full min-w-0 flex-1 cursor-default flex-col items-center justify-end p-0">
                  <span className={`grow-bar block max-w-14 rounded-t-lg rounded-b-sm group-hover:brightness-92 ${n === 7 ? 'w-[56%]' : 'w-[70%]'} ${
                    hover === i ? 'bg-primary-dark' : today ? 'bg-primary' : 'bg-bar'
                  }`} style={{ height: Math.round(((p.rate ?? 0) * BAR_MAX) / 100) }} />
                  <span className="mt-2 h-4 text-xs whitespace-nowrap text-muted">{label}</span>
                </button>
              )
            })}
          </div>
        </>
      )}
    </section>
  )
}
