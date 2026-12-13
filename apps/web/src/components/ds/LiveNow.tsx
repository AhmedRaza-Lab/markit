// Sidebar panel for admins and teachers (2026-12-13): fills the empty middle of the sidebar with what is happening now.
// Live classes with their check-in progress, otherwise the next class today, otherwise "No classes today".
// Real data from GET /sessions/today; refreshed when the page changes and every minute.
import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { todaySessions } from '../../api/endpoints/sessions'
import { timeOf } from '../../lib/format'
import { useApi } from '../../lib/useApi'

export function LiveNow({ onNavigate }: { onNavigate?: () => void }) {
  const location = useLocation()
  const { data, refresh } = useApi(todaySessions, [])
  useEffect(() => { refresh() }, [location.pathname]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const id = setInterval(refresh, 60_000)
    return () => clearInterval(id)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!data) return null

  const live = data.filter((s) => s.status === 'LIVE')
  const next = data.find((s) => s.status === 'SCHEDULED' && new Date(s.startsAt).getTime() > Date.now() - 60 * 60000)
  const box = 'flex flex-col gap-3 rounded-panel border border-white/15 bg-white/8 p-3.5'

  if (live.length > 0) {
    return (
      <section aria-label="Live now" className={box}>
        <h2 className="flex items-center gap-2 text-xs font-semibold text-on-dark">
          <span aria-hidden className="live-dot size-2 rounded-full bg-white" />
          Live now · {live.length}
        </h2>
        <ul className="flex flex-col gap-2.5">
          {live.slice(0, 3).map((s) => {
            const done = s.counts.present + s.counts.late
            const share = s.counts.expected ? Math.round((done / s.counts.expected) * 100) : 0
            return (
              <li key={s.id}>
                <Link to={`/today/${s.id}`} onClick={onNavigate} className="flex flex-col gap-1.5 rounded-lg p-1 -m-1 hover:bg-white/10">
                  <span className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="truncate font-semibold">{s.groupName}</span>
                    <span className="shrink-0 text-xs text-on-dark tabular-nums">{done}/{s.counts.expected}</span>
                  </span>
                  <span className="h-1.5 rounded-full bg-white/20" role="progressbar" aria-label={`${s.groupName} check-ins`} aria-valuenow={share} aria-valuemin={0} aria-valuemax={100}>
                    <span className="block h-full rounded-full bg-white" style={{ width: `${share}%` }} />
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
        {live.length > 3 && <Link to="/today" onClick={onNavigate} className="text-xs font-semibold text-white underline">{live.length - 3} more live</Link>}
      </section>
    )
  }

  return (
    <section aria-label="Today" className={box}>
      <h2 className="text-xs font-semibold text-on-dark">{next ? 'Next class' : 'Today'}</h2>
      {next ? (
        <Link to="/today" onClick={onNavigate} className="-m-1 flex flex-col rounded-lg p-1 hover:bg-white/10">
          <span className="text-2xl font-display font-semibold tracking-[-0.02em] tabular-nums">{timeOf(next.startsAt)}</span>
          <span className="truncate text-sm font-semibold">{next.groupName}</span>
          <span className="text-xs text-on-dark">{next.counts.expected} expected{next.room ? ` · ${next.room}` : ''}</span>
        </Link>
      ) : (
        <p className="text-sm text-on-dark">{data.length === 0 ? 'No classes today.' : 'No more classes today.'}</p>
      )}
    </section>
  )
}
