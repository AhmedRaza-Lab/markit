// The last 20 scans of this session, newest first. They are also kept in sessionStorage, so a refresh does not lose the feed.
import { useEffect, useState } from 'react'
import type { ScanResponse } from '../../api/contracts'
import { timeOf } from '../../lib/format'
import { toneOf, type Tone } from './scanFeedback'

export type Recent = { at: string; r: ScanResponse }
const DOT: Record<Tone, string> = { good: 'bg-present', late: 'bg-warning', info: 'bg-notyet', bad: 'bg-danger' }
const WORD: Record<Tone, string> = { good: 'Present', late: 'Late', info: 'Already marked', bad: 'Not marked' }

export function useRecentScans(sessionId: number) {
  const key = `markit.recent.${sessionId}`
  const [items, setItems] = useState<Recent[]>(() => { try { return JSON.parse(sessionStorage.getItem(key) ?? '[]') } catch { return [] } })
  useEffect(() => { sessionStorage.setItem(key, JSON.stringify(items)) }, [items, key])
  return { items, add: (r: ScanResponse) => setItems((l) => [{ at: new Date().toISOString(), r }, ...l].slice(0, 20)) }
}

export function RecentScans({ items }: { items: Recent[] }) {
  return (
    <section aria-label="Recent scans" className="rounded-card border border-line bg-white shadow-card">
      <h3 className="border-b border-line px-4 py-3 text-sm font-semibold">Recent scans</h3>
      {items.length === 0 ? <p className="px-4 py-6 text-sm text-muted">Scans will appear here.</p> : (
        <ul className="max-h-72 divide-y divide-line overflow-auto">
          {items.map((x, i) => {
            const tone = toneOf(x.r)
            return (
              <li key={`${x.at}${i}`} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <span className={`size-2 shrink-0 rounded-full ${DOT[tone]}`} aria-hidden />
                <span className="min-w-0 flex-1 truncate">{x.r.student?.name ?? 'Unknown card'}</span>
                <span className="text-xs text-muted">{WORD[tone]}{tone === 'late' ? ` ${x.r.lateByMin} min` : ''}</span>
                <time className="text-xs text-muted tabular-nums" dateTime={x.at}>{timeOf(x.at)}</time>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
