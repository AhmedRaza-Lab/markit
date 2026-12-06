// "Showing 1–25 of 2,340", page numbers with ellipses, previous / next, and a page-size select.
import { Icon } from './Icon'

type Props = { page: number; pageSize: number; total: number; onPage: (p: number) => void; onSize?: (n: number) => void; sizes?: number[] }

function pages(cur: number, last: number): (number | '…')[] {
  const set = new Set([1, last, cur - 1, cur, cur + 1].filter((n) => n >= 1 && n <= last))
  const out: (number | '…')[] = []
  let prev = 0
  for (const n of [...set].sort((a, b) => a - b)) { if (n - prev > 1) out.push('…'); out.push(n); prev = n }
  return out
}

export function Pagination({ page, pageSize, total, onPage, onSize, sizes = [25, 50, 100] }: Props) {
  const last = Math.max(1, Math.ceil(total / pageSize))
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)
  const btn = 'grid size-9 cursor-pointer place-items-center rounded-lg text-sm font-medium tabular-nums focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus max-md:size-11'
  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
      <p className="text-[13px] text-muted tabular-nums">Showing {from.toLocaleString()}–{to.toLocaleString()} of {total.toLocaleString()}</p>
      <div className="flex items-center gap-1">
        {onSize && (
          <label className="mr-3 flex items-center gap-2 text-[13px] text-muted max-md:hidden">
            Rows
            <select value={pageSize} onChange={(e) => onSize(Number(e.target.value))} className="h-9 rounded-lg border border-line-strong bg-white px-2 text-sm text-ink">
              {sizes.map((n) => <option key={n}>{n}</option>)}
            </select>
          </label>
        )}
        <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)} className={`${btn} text-muted hover:bg-primary-subtle disabled:opacity-40`}><Icon name="chevronLeft" className="size-4" /></button>
        {pages(page, last).map((n, i) => n === '…'
          ? <span key={`e${i}`} className="px-1 text-muted">…</span>
          : <button key={n} type="button" aria-current={n === page ? 'page' : undefined} onClick={() => onPage(n)}
              className={`${btn} max-md:hidden ${n === page ? 'bg-primary text-white' : 'text-ink hover:bg-primary-subtle'}`}>{n}</button>)}
        <span className="px-2 text-[13px] text-muted tabular-nums md:hidden">{page} / {last}</span>
        <button type="button" aria-label="Next page" disabled={page >= last} onClick={() => onPage(page + 1)} className={`${btn} text-muted hover:bg-primary-subtle disabled:opacity-40`}><Icon name="chevronRight" className="size-4" /></button>
      </div>
    </nav>
  )
}
