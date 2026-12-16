// One student's record in one session: what happened (scan attempts, edits) and the correction history
// (who, when, before → after, reason), plus the expected timing and a Correct button (plan D9).
import type { AttendanceRecord } from '../../api/contracts'
import { hoursText, METHOD_TEXT, timeOf } from '../../lib/format'
import { Avatar } from '../Avatar'
import { Button } from '../Button'
import { Drawer } from '../Drawer'
import { StatusBadge, type AnyStatus } from '../StatusBadge'

const DOT = { ok: 'bg-present', warn: 'bg-warning', bad: 'bg-danger', info: 'bg-primary' } as const
const word = (s: string | null) => (s ? s[0] + s.slice(1).toLowerCase() : 'Not marked')

export function RecordDrawer({ record, className, onClose, onCorrect }: { record: AttendanceRecord; className: string; onClose: () => void; onCorrect?: () => void }) {
  const items = [...record.events].sort((a, b) => b.at.localeCompare(a.at))
  return (
    <Drawer title={record.student.name} subtitle={`${className} · ${record.student.code ?? ''}`} onClose={onClose}
      footer={onCorrect ? <Button block={false} onClick={onCorrect}>Correct this record</Button> : undefined}>
      <div className="flex items-center gap-3"><Avatar name={record.student.name} size="lg" />{record.status ? <StatusBadge status={record.status as AnyStatus} /> : <StatusBadge status="NOT_YET" />}</div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
        {[
          ['Checked in', record.checkInAt ? timeOf(record.checkInAt) : '—'], ['Late by', record.lateByMin ? `${record.lateByMin} min` : '—'],
          ['Expected', `${timeOf(record.expectedStart)}–${timeOf(record.expectedEnd)}`], ['Expected hours', hoursText(record.expectedMinutes)],
          ['Marked by', record.markedBy?.name ?? '—'], ['Method', record.method ? METHOD_TEXT[record.method] : '—'],
        ].map(([k, v]) => (
          <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="font-medium tabular-nums">{v}</dd></div>
        ))}
      </dl>
      {record.locked && <p className="rounded-panel bg-leave-subtle p-3 text-label text-leave-ink">Approved leave covers this day, so the status is locked.</p>}

      <section aria-label="Timeline"><h3 className="mb-2 text-sm font-semibold">What happened</h3>
        {items.length === 0 ? <p className="text-sm text-muted">No scans yet.</p> : (
          <ol className="flex flex-col gap-3 border-l border-line pl-4">
            {items.map((e, i) => (
              <li key={i} className="relative text-sm"><span className={`absolute top-1.5 -left-[21px] size-2.5 rounded-full ring-2 ring-white ${DOT[e.tone]}`} aria-hidden /><time className="mr-2 text-xs text-muted tabular-nums" dateTime={e.at}>{timeOf(e.at)}</time>{e.text}</li>
            ))}
          </ol>
        )}
      </section>
      <section aria-label="Corrections"><h3 className="mb-2 text-sm font-semibold">Corrections</h3>
        {record.corrections.length === 0 ? <p className="text-sm text-muted">Not corrected.</p> : (
          <ul className="flex flex-col gap-3">
            {[...record.corrections].reverse().map((c, i) => (
              <li key={i} className="rounded-panel border border-line p-3 text-sm">
                <p><span className="rounded bg-danger-subtle px-1.5 py-0.5 text-xs text-danger line-through">{word(c.from)}</span> → <span className="rounded bg-present-subtle px-1.5 py-0.5 text-xs text-present-ink">{word(c.to)}</span></p>
                <p className="mt-1.5">“{c.reason}”</p><p className="mt-1 text-xs text-muted">{c.by.name} · {new Date(c.at).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Drawer>
  )
}
