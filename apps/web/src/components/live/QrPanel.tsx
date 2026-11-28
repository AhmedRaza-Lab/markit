// QR tab of the live session (Figma 12, spec S6): the rotating QR card on the left,
// progress + "Checked in / Not yet" list on the right. The QR card can go full screen for a projector.
import { useEffect, useRef, useState } from 'react'
import { api, ApiError } from '../../lib/api'
import { Avatar } from '../Avatar'
import { Button } from '../Button'
import { Card } from '../Card'
import { Icon } from '../Icon'
import { StatusBadge, timeOf } from '../StatusBadge'
import { Tabs } from '../Tabs'
import { METHOD, splitCode, type Qr, type Snapshot } from './types'

export function LiveChip() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md bg-danger-subtle px-2 py-0.5 text-xs font-semibold text-danger">
      <span className="size-1.5 rounded-full bg-danger" aria-hidden /> LIVE
    </span>
  )
}

// Loads a fresh QR just after the current one runs out, and counts the seconds down.
function useRotatingQr(sessionId: number) {
  const [qr, setQr] = useState<Qr | null>(null)
  const [left, setLeft] = useState(0)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    let stopped = false
    const load = async () => {
      try {
        const r = await api<Qr>(`/sessions/${sessionId}/qr`)
        if (stopped) return
        setFailed(false)
        setQr(r)
        setLeft(r.secondsLeft)
        timer = setTimeout(load, r.secondsLeft * 1000 + 300)
      } catch (e) {
        if (!stopped && !(e instanceof ApiError && e.status === 409)) setFailed(true)
      }
    }
    load()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [sessionId, attempt])

  useEffect(() => {
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000)
    return () => clearInterval(t)
  }, [])

  return { qr, left, failed, retry: () => setAttempt((a) => a + 1) }
}

export function QrPanel({ snap, onManual }: { snap: Snapshot; onManual: () => void }) {
  const { qr, left, failed, retry } = useRotatingQr(snap.session.id)
  const qrCard = useRef<HTMLDivElement>(null)
  const [list, setList] = useState<'IN' | 'NOT_YET'>('IN')
  const c = snap.counts
  const inCount = c.present + c.late
  const checkedIn = snap.rows.filter((r) => r.status === 'PRESENT' || r.status === 'LATE')
    .sort((a, b) => (b.checkedInAt ?? '').localeCompare(a.checkedInAt ?? ''))
  const notYet = snap.rows.filter((r) => r.status === null)
  const code = snap.session.classCode

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
      {/* QR card. In full screen it fills the projector with the QR and the class code. */}
      <div ref={qrCard} className="flex flex-col gap-5 rounded-2xl border border-line bg-white p-6 [&:fullscreen]:items-center [&:fullscreen]:justify-center [&:fullscreen]:gap-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <LiveChip />
            <span className="text-sm text-muted">Students scan this code to mark attendance</span>
          </div>
          <Button block={false} variant="secondary" onClick={() => document.fullscreenElement ? document.exitFullscreen() : qrCard.current?.requestFullscreen()}>
            Full screen
          </Button>
        </div>

        <div className="mx-auto grid aspect-square w-full max-w-[320px] place-items-center rounded-2xl border border-line p-4 [:fullscreen_&]:max-w-[min(70vh,640px)]">
          {failed ? (
            <div className="flex flex-col items-start gap-2 text-sm">
              <p className="font-semibold">Code not loading</p>
              <p className="text-muted">The class code below still works.</p>
              <Button block={false} variant="secondary" onClick={retry}>Retry</Button>
            </div>
          ) : qr ? (
            <div className="w-full [&_svg]:h-auto [&_svg]:w-full" role="img" aria-label="Rotating attendance QR code"
              dangerouslySetInnerHTML={{ __html: qr.svg }} />
          ) : (
            <div className="skeleton size-full rounded-lg" />
          )}
        </div>

        {/* Countdown: text + a bar that empties over the 30 s window */}
        <div className="mx-auto flex w-full max-w-[320px] flex-col gap-2">
          <p className="flex items-center gap-2 text-[13px] text-muted">
            <Icon name="refresh" className="size-4" />
            New code in <span className="font-semibold text-ink tabular-nums">{left}s</span> — screenshots won't work
          </p>
          <div className="h-1 overflow-hidden rounded-full bg-surface-muted" role="progressbar" aria-label="Time until the next code"
            aria-valuemin={0} aria-valuemax={30} aria-valuenow={left}>
            <div className="h-full rounded-full bg-primary transition-[width] duration-1000 ease-linear" style={{ width: `${(left / 30) * 100}%` }} />
          </div>
        </div>

        <div className="mx-auto flex w-full max-w-[320px] flex-col gap-1 rounded-[10px] bg-surface-muted p-4">
          <span className="text-xs font-semibold tracking-wide text-muted uppercase">Class code</span>
          <span className="font-mono text-[32px] leading-tight font-bold tracking-[0.12em] tabular-nums">{splitCode(code)}</span>
          <span className="text-xs text-muted">Can't scan? MarkIt → Check-in → Enter code</span>
        </div>
      </div>

      {/* Right column: progress, then who is in / who is not yet */}
      <div className="flex flex-col gap-6">
        <Card>
          <p className="text-sm text-muted">Checked in</p>
          <p className="mt-1 text-[32px] leading-tight font-bold tabular-nums">
            {inCount} <span className="text-lg font-semibold text-muted">/ {c.total}</span>
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-muted" role="progressbar" aria-label="Checked in"
            aria-valuemin={0} aria-valuemax={c.total} aria-valuenow={inCount}>
            <div className="h-full rounded-full bg-success" style={{ width: `${c.total ? (inCount / c.total) * 100 : 0}%` }} />
          </div>
          <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold tabular-nums">
            <span className="rounded-md bg-success-subtle px-2 py-1 text-success">Present {c.present}</span>
            <span className="rounded-md bg-warning-subtle px-2 py-1 text-warning">Late {c.late}</span>
            <span className="rounded-md bg-surface-muted px-2 py-1 text-muted">Not yet {c.notYet}</span>
          </div>
        </Card>

        <Card>
          <Tabs label="Live list" value={list} onChange={setList}
            items={[{ value: 'IN', label: 'Checked in', count: checkedIn.length }, { value: 'NOT_YET', label: 'Not yet', count: notYet.length }]} />
          <ul aria-live="polite" className="mt-2 max-h-[360px] divide-y divide-line overflow-y-auto">
            {(list === 'IN' ? checkedIn : notYet).map((r) => (
              <li key={r.userId} className="flex items-center gap-3 py-2.5">
                <Avatar name={r.name} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{r.name}</div>
                  <div className="text-xs text-muted">
                    {r.code}
                    {r.checkedInAt && <> · <time dateTime={r.checkedInAt}>{timeOf(r.checkedInAt)}</time></>}
                    {r.method && ` · ${METHOD[r.method] ?? r.method}`}
                  </div>
                </div>
                <StatusBadge status={r.status ?? 'NOT_YET'} />
              </li>
            ))}
            {(list === 'IN' ? checkedIn : notYet).length === 0 && (
              <li className="py-6 text-sm text-muted">
                {list === 'IN' ? 'No one has checked in yet. Show the QR or use Roster.' : 'Everyone has a status.'}
              </li>
            )}
          </ul>
          <button type="button" onClick={onManual} className="mt-3 text-sm font-semibold text-primary hover:underline">
            Mark a student manually
          </button>
        </Card>
      </div>
    </div>
  )
}
