// The live panel of one session: big rotating QR, class code, countdown, live list and the End button.
// Two things keep it fresh: we ask the server for a new QR when the old one runs out,
// and we listen to /sessions/:id/live (Server-Sent Events) so every check-in appears at once.
import { useEffect, useState } from 'react'
import { api, ApiError } from '../lib/api'
import { Button } from './Button'

type Status = 'PRESENT' | 'LATE' | 'ABSENT' | 'LEAVE'
type Row = { userId: number; name: string; code: string | null; status: Status | null; method: string | null; checkedInAt: string | null }
type Snapshot = {
  session: { id: number; classCode: string; status: 'LIVE' | 'ENDED'; isGate: boolean }
  rows: Row[]
  counts: { total: number; present: number; late: number; absent: number; leave: number; notYet: number }
}
type Qr = { svg: string; secondsLeft: number; classCode: string }

const BADGE: Record<Status, string> = {
  PRESENT: 'bg-green-100 text-green-700',
  LATE: 'bg-amber-100 text-amber-700',
  ABSENT: 'bg-red-100 text-danger',
  LEAVE: 'bg-primary-light text-primary',
}

export function LiveSession({ id, className, onClose }: { id: number; className: string; onClose: () => void }) {
  const [snap, setSnap] = useState<Snapshot | null>(null)
  const [qr, setQr] = useState<Qr | null>(null)
  const [left, setLeft] = useState(0)
  const [error, setError] = useState('')
  const [ending, setEnding] = useState(false)
  const ended = snap?.session.status === 'ENDED'

  // Live list: the browser keeps one connection open and the server pushes a new snapshot on every change.
  useEffect(() => {
    const source = new EventSource(`/api/sessions/${id}/live`)
    source.onmessage = (e) => setSnap(JSON.parse(e.data))
    return () => source.close()
  }, [id])

  // Rotating QR: fetch a new one just after the current one expires. Stops once the session has ended.
  useEffect(() => {
    if (ended) return
    let timer: ReturnType<typeof setTimeout>
    let stopped = false
    const load = async () => {
      try {
        const r = await api<Qr>(`/sessions/${id}/qr`)
        if (stopped) return
        setQr(r)
        setLeft(r.secondsLeft)
        timer = setTimeout(load, r.secondsLeft * 1000 + 300)
      } catch (e) {
        if (!stopped && !(e instanceof ApiError && e.status === 409)) setError((e as Error).message)
      }
    }
    load()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [id, ended])

  // Countdown number under the QR
  useEffect(() => {
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000)
    return () => clearInterval(t)
  }, [])

  async function end() {
    if (!window.confirm('End this session? Everyone who has not checked in will be marked absent.')) return
    setEnding(true)
    try {
      await api(`/sessions/${id}/end`, 'POST')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setEnding(false)
    }
  }

  async function mark(userId: number, status: Status) {
    try {
      await api(`/sessions/${id}/manual`, 'POST', { userId, status })
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const c = snap?.counts
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">
            {className}
            {snap?.session.isGate && <span className="ml-2 rounded bg-canvas px-2 py-0.5 text-xs font-medium text-muted">Gate</span>}
          </h2>
          <p className="text-sm text-muted">{ended ? 'Session ended' : 'Live now'}</p>
        </div>
        <div className="flex gap-3">
          <button onClick={onClose} className="cursor-pointer rounded-lg border border-line bg-white px-4 py-2.5 text-sm font-semibold">
            Back
          </button>
          {!ended && (
            <Button loading={ending} onClick={end} className="!w-auto !bg-danger">
              End session
            </Button>
          )}
        </div>
      </div>

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-danger">{error}</p>}

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        {!ended && (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-line bg-white p-6">
            {qr ? (
              <div className="w-full max-w-[260px]" dangerouslySetInnerHTML={{ __html: qr.svg }} />
            ) : (
              <div className="size-[260px] animate-pulse rounded-lg bg-canvas" />
            )}
            <p className="text-xs text-muted">New QR in {left}s</p>
            <div className="text-center">
              <p className="text-xs text-muted">Or type this class code</p>
              <p className="text-3xl font-bold tracking-[0.25em]">{snap?.session.classCode ?? qr?.classCode ?? '······'}</p>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-4 rounded-xl border border-line bg-white p-6">
          {c && (
            <div className="flex flex-wrap gap-2 text-sm">
              <Count label="Present" n={c.present} cls={BADGE.PRESENT} />
              <Count label="Late" n={c.late} cls={BADGE.LATE} />
              <Count label="Absent" n={c.absent} cls={BADGE.ABSENT} />
              <Count label="Leave" n={c.leave} cls={BADGE.LEAVE} />
              <Count label="Not yet" n={c.notYet} cls="bg-canvas text-muted" />
            </div>
          )}
          <ul className="divide-y divide-line">
            {snap?.rows.map((r) => (
              <li key={r.userId} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{r.name}</div>
                  <div className="text-xs text-muted">
                    {r.code}
                    {r.checkedInAt && ` · ${new Date(r.checkedInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                    {r.method && ` · ${r.method.toLowerCase()}`}
                  </div>
                </div>
                <select
                  value={r.status ?? ''}
                  onChange={(e) => mark(r.userId, e.target.value as Status)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold outline-none ${r.status ? BADGE[r.status] : 'bg-canvas text-muted'}`}
                  aria-label={`Status of ${r.name}`}
                >
                  {!r.status && <option value="">Not yet</option>}
                  <option value="PRESENT">Present</option>
                  <option value="LATE">Late</option>
                  <option value="ABSENT">Absent</option>
                  <option value="LEAVE">Leave</option>
                </select>
              </li>
            ))}
            {snap && snap.rows.length === 0 && <li className="py-6 text-center text-sm text-muted">No members in this class yet.</li>}
          </ul>
        </div>
      </div>
    </div>
  )
}

function Count({ label, n, cls }: { label: string; n: number; cls: string }) {
  return (
    <span className={`rounded-full px-3 py-1 font-semibold ${cls}`}>
      {n} {label}
    </span>
  )
}
