// The Scanner tab of a live session (plan D4). Two inputs feed the same `POST /scans`: the phone / laptop camera and a
// USB / Bluetooth keyboard-wedge scanner. Each scan gets a big result card, a sound, and a line in "Recent scans".
// Wrong class? "Mark anyway" adds the student by hand (needs a reason, goes to the audit log).
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Html5Qrcode } from 'html5-qrcode'
import type { ScanResponse, Session } from '../../api/contracts'
import { MOCKS } from '../../api/client'
import { demoCards } from '../../api/endpoints/demo'
import { correctRecord, scan } from '../../api/endpoints/sessions'
import { ApiError } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { Button } from '../Button'
import { Icon } from '../Icon'
import { Modal } from '../Modal'
import { useToast } from '../Toast'
import { RecentScans, useRecentScans } from './RecentScans'
import { ScanFrame } from './ScanFrame'
import { ScanResultCard } from './ScanResultCard'
import { feedback, isMuted, setMuted, toneOf } from './scanFeedback'
import { WedgeInput } from './WedgeInput'

type Camera = 'off' | 'starting' | 'on' | 'blocked' | 'unavailable'

export function ScannerPanel({ session, onScanned }: { session: Session; onScanned: () => void }) {
  const toast = useToast()
  const [result, setResult] = useState<ScanResponse | null>(null)
  const [camera, setCamera] = useState<Camera>('off')
  const [facing, setFacing] = useState<'environment' | 'user'>('environment')
  const [muted, setMute] = useState(isMuted)
  const [anyway, setAnyway] = useState<ScanResponse | null>(null)
  const [reason, setReason] = useState('')
  const recent = useRecentScans(session.id)
  const busy = useRef(false)
  const last = useRef({ token: '', at: 0 })
  const live = session.status === 'LIVE'

  const send = useCallback(async (token: string) => {
    // The camera reads the same card many times a second: ignore the same token for 2.5 s, and only one request at a time.
    const now = Date.now()
    if (busy.current || (last.current.token === token && now - last.current.at < 2500)) return
    busy.current = true; last.current = { token, at: now }
    try {
      const r = await scan({ token, sessionId: session.id, clientEventId: crypto.randomUUID() })
      setResult(r); recent.add(r); feedback(toneOf(r)); onScanned()
    } catch (e) {
      const r: ScanResponse = { result: 'UNKNOWN', message: e instanceof ApiError ? e.message : 'Couldn’t reach MarkIt. Scan again.' }
      setResult(r); feedback('bad')
    } finally { busy.current = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id, onScanned])

  // Camera: start / stop with the toggle and the front/back choice.
  useEffect(() => {
    if (camera === 'off' || !live) return
    // The camera library is large, so it loads only when the camera is turned on.
    let scanner: Html5Qrcode | null = null
    const started = import('html5-qrcode')
      .then(({ Html5Qrcode }) => { scanner = new Html5Qrcode('reader'); return scanner.start({ facingMode: facing }, { fps: 10, qrbox: { width: 220, height: 220 } }, (t) => send(t), () => {}) })
      .then(() => { setCamera('on'); return true })
      .catch((err) => { setCamera(/NotAllowed|Permission/i.test(String(err)) ? 'blocked' : 'unavailable'); return false })
    return () => { started.then((ok) => (ok ? scanner?.stop() : undefined)).catch(() => {}) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facing, camera === 'off', live])

  async function markAnyway() {
    if (!anyway?.student) return
    if (reason.trim().length < 3) return toast.error('Write a reason (3+ characters).')
    try {
      await correctRecord(0, { sessionId: session.id, userId: anyway.student.id, status: 'PRESENT', reason: reason.trim() })
      toast.success(`${anyway.student.name} marked Present`); setAnyway(null); setReason(''); onScanned()
      setResult({ result: 'ACCEPTED', status: 'PRESENT', student: anyway.student, message: 'Marked by hand', checkInAt: new Date().toISOString() })
    } catch (e) { toast.error((e as Error).message) }
  }

  if (!live) return <div className="rounded-card border border-line bg-white shadow-card p-6 text-sm text-muted">This session is {session.status.toLowerCase()}. Scanning is only available while it is live.</div>
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
      <div className="flex flex-col gap-4">
        <ScanResultCard result={result} idle="Show a card to the camera, or scan with a USB scanner."
          action={result?.result === 'WRONG_CLASS' && result.student ? <Button variant="secondary" block={false} onClick={() => setAnyway(result)}>Mark anyway</Button> : undefined} />
        <WedgeInput onCode={send} />
        {MOCKS && <DemoCards sessionId={session.id} onScan={send} />}
        <RecentScans items={recent.items} />
      </div>
      {/* On phones the camera is the scanner, so it comes first */}
      <div className="flex flex-col gap-3 max-lg:order-first">
        <div className="flex flex-col items-center gap-3 bg-nav-gradient rounded-card p-5 text-white shadow-hero">
          {camera === 'off' ? (
            <div className="grid aspect-square w-full max-w-[260px] place-items-center rounded-lg border border-white/20 text-center text-sm text-white/70">
              <div><Icon name="camera" className="mx-auto mb-2 size-6" />Camera is off</div></div>
          ) : (
            <ScanFrame dim={camera !== 'on'}><div id="reader" /></ScanFrame>
          )}
          {(camera === 'blocked' || camera === 'unavailable') && <p role="alert" className="text-center text-sm text-white/80">{camera === 'blocked' ? 'The camera is blocked. Allow it in the browser, or use a USB scanner or the Roster.' : 'No camera found. Use a USB scanner or the Roster.'}</p>}
          <div className="flex w-full flex-wrap justify-center gap-2">
            <button type="button" onClick={() => setCamera(camera === 'off' ? 'starting' : 'off')}
              className="h-10 rounded-control bg-white px-4 text-sm font-semibold text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white">{camera === 'off' ? 'Turn camera on' : 'Turn camera off'}</button>
            {camera !== 'off' && <button type="button" onClick={() => { setCamera('starting'); setFacing(facing === 'user' ? 'environment' : 'user') }} className="h-10 rounded-control border border-white/30 px-4 text-sm font-semibold focus-visible:outline-3 focus-visible:outline-white">{facing === 'user' ? 'Use back camera' : 'Use front camera'}</button>}
          </div>
        </div>
        <label className="flex h-10 items-center gap-2 text-label text-muted"><input type="checkbox" className="size-4 accent-primary" checked={muted} onChange={(e) => { setMute(e.target.checked); setMuted(e.target.checked) }} /> Mute scan sounds</label>
      </div>
      <Modal open={!!anyway} title={`Mark ${anyway?.student?.name} anyway?`} confirmLabel="Mark Present" onConfirm={markAnyway} onClose={() => { setAnyway(null); setReason('') }}>
        They are not enrolled in {session.groupName}. This is recorded as a manual change with your name and reason.
        <label className="mt-3 block text-label font-medium text-ink">Reason<input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Joining this class today" className="mt-1.5 h-11 w-full rounded-control border border-line-strong px-3 text-sm font-normal outline-none focus:border-primary" /></label>
      </Modal>
    </div>
  )
}

// Demo only (shown while mocks are on): scan a student without a printed card.
function DemoCards({ sessionId, onScan }: { sessionId: number; onScan: (token: string) => void }) {
  const { data } = useApi(() => demoCards(sessionId), [sessionId])
  if (!data?.length) return null
  return (
    <details className="rounded-card border border-dashed border-line-strong bg-white px-4 py-3 text-sm">
      <summary className="cursor-pointer font-semibold text-primary-dark focus-visible:outline-3 focus-visible:outline-focus">Demo cards (try a scan without a printed card)</summary>
      <ul className="mt-3 flex flex-col gap-1.5">
        {data.map((c) => (
          <li key={c.token} className="flex items-center gap-3"><span className="min-w-0 flex-1"><span className="block truncate font-medium">{c.label}</span><span className="block text-xs text-muted">{c.hint}</span></span>
            <Button variant="secondary" block={false} onClick={() => onScan(c.token)}>Scan</Button></li>
        ))}
      </ul>
    </details>
  )
}
