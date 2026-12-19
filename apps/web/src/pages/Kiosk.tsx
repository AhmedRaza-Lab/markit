// Kiosk (plan D5, spec S8): a gate or classroom-door screen that is scanner-first. People show their QR to the camera or a
// USB scanner (it types the code and presses Enter). The numpad stays as a fallback ("Type ID instead"). The device logs in
// with ITS OWN key from Settings → Devices. Each result fills the panel for 3 s; "Not you? Undo" stays for 10 s.
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import type { Html5Qrcode } from 'html5-qrcode'
import type { Device, ScanResponse } from '../api/contracts'
import { kioskUndo, scan } from '../api/endpoints/sessions'
import { lookupDevice } from '../api/endpoints/reports'
import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { Input } from '../components/Input'
import { Modal } from '../components/Modal'
import { KioskResult, outcomeText, type KioskOutcome } from '../components/kiosk/KioskResult'
import { KioskTopBar } from '../components/kiosk/KioskTopBar'
import { Numpad } from '../components/kiosk/Numpad'
import { feedback, toneOf } from '../components/scanner/scanFeedback'
import { ApiError } from '../lib/api'
import { timeOf } from '../lib/format'

const RESULT_MS = 3000
const UNDO_MS = 10000
const STORE_KEY = 'markit.deviceKey' // the key is saved on this device only
type Undo = { scanEventId: number; undoToken: string; name: string; until: number }

// Turn the server's scan answer into what the panel shows.
function toOutcome(r: ScanResponse): KioskOutcome {
  if (r.result === 'ACCEPTED' && r.status && r.status !== 'ABSENT') return { kind: r.status === 'LATE' ? 'late' : 'present', name: r.student?.name ?? '', time: timeOf(r.checkInAt), className: r.session?.groupName ?? '' }
  if (r.result === 'DUPLICATE') return { kind: 'already', message: `Already marked at ${timeOf(r.firstScanAt)}` }
  return { kind: 'error', message: r.message }
}

export default function Kiosk() {
  const [key, setKey] = useState(() => localStorage.getItem(STORE_KEY) ?? '')
  const [device, setDevice] = useState<Device | null>(null)
  const [keyDraft, setKeyDraft] = useState('')
  const [keyError, setKeyError] = useState('')
  const [code, setCode] = useState('')
  const [pad, setPad] = useState(false)
  const [camera, setCamera] = useState(false)
  const [outcome, setOutcome] = useState<KioskOutcome | null>(null)
  const [undo, setUndo] = useState<Undo | null>(null)
  const [left, setLeft] = useState(0)
  const [busy, setBusy] = useState(false)
  const [offline, setOffline] = useState(false)
  const [exitOpen, setExitOpen] = useState(false) // Exit asks for the device key, so a student can't close the kiosk
  const [exitDraft, setExitDraft] = useState('')
  const [exitError, setExitError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const sending = useRef(false)
  const last = useRef({ token: '', at: 0 })
  const focusInput = () => setTimeout(() => input.current?.focus(), 0)

  // Check the saved device key on load: shows the device name, or asks again if it was revoked.
  useEffect(() => {
    if (!key) return
    lookupDevice(key).then(setDevice).catch((e) => {
      if (e instanceof ApiError && e.status === 0) return setOffline(true) // server down: keep the key
      localStorage.removeItem(STORE_KEY); setKey(''); setKeyError('Key not accepted. Ask an admin for a new one.')
    })
  }, [key])

  useEffect(() => { if (!outcome) return; const t = setTimeout(() => setOutcome(null), RESULT_MS); return () => clearTimeout(t) }, [outcome])
  // Undo countdown (10 s from the scan)
  useEffect(() => {
    if (!undo) return
    const t = setInterval(() => { const ms = undo.until - Date.now(); if (ms <= 0) { setUndo(null); clearInterval(t) } else setLeft(ms) }, 100)
    return () => clearInterval(t)
  }, [undo])
  useEffect(() => { const back = () => setOffline(false); window.addEventListener('online', back); return () => window.removeEventListener('online', back) }, [])
  // Scanner characters typed while something else has focus still go to the input
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement
      if (!key || t.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return
      input.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [key])

  function closeExit() { setExitOpen(false); setExitDraft(''); setExitError(''); focusInput() }
  function confirmExit() {
    if (exitDraft.trim() !== key) return setExitError("That is not this kiosk's key.")
    closeExit(); exitKiosk()
  }
  function exitKiosk() { localStorage.removeItem(STORE_KEY); setKey(''); setDevice(null); setKeyDraft(''); setOutcome(null); setUndo(null) }

  const send = useCallback(async (value: string, byCode = false) => {
    const token = value.trim()
    const now = Date.now()
    if (!token || sending.current || (!byCode && last.current.token === token && now - last.current.at < 2500)) return
    sending.current = true; last.current = { token, at: now }; setBusy(true)
    try {
      const r = await scan({ token, byCode, deviceKey: key, clientEventId: crypto.randomUUID() })
      setOffline(false); setOutcome(toOutcome(r)); feedback(toneOf(r))
      setUndo(r.scanEventId && r.undoToken ? { scanEventId: r.scanEventId, undoToken: r.undoToken, name: r.student?.name ?? '', until: Date.now() + UNDO_MS } : null)
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) { exitKiosk(); setKeyError('Key not accepted'); return }
      if (e instanceof ApiError && e.status !== 0) setOutcome({ kind: 'error', message: e.message })
      else setOffline(true)
    } finally { sending.current = false; setBusy(false); focusInput() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  async function doUndo() {
    if (!undo) return
    try { await kioskUndo(undo.scanEventId, undo.undoToken, key); setUndo(null); setOutcome({ kind: 'cancelled', message: 'Check-in cancelled. Scan again.' }) }
    catch (e) { setUndo(null); setOutcome({ kind: 'error', message: (e as Error).message }) }
  }
  function submit(e: FormEvent) { e.preventDefault(); const v = code; setCode(''); send(v, pad) }

  // Camera (optional): the same send() as the USB scanner
  useEffect(() => {
    if (!camera) return
    let sc: Html5Qrcode | null = null
    const started = import('html5-qrcode')
      .then(({ Html5Qrcode }) => { sc = new Html5Qrcode('kiosk-reader'); return sc.start({ facingMode: 'user' }, { fps: 10, qrbox: { width: 240, height: 240 } }, (t) => send(t), () => {}) })
      .then(() => true).catch(() => { setCamera(false); return false })
    return () => { started.then((ok) => (ok ? sc?.stop() : undefined)).catch(() => {}) }
  }, [camera, send])

  if (!key) {
    return (
      <div className="flex min-h-screen flex-col bg-canvas">
        <KioskTopBar />
        <main className="flex flex-1 items-center justify-center p-6">
          <form className="flex w-full max-w-[420px] flex-col gap-5 rounded-card border border-line bg-white shadow-card p-8"
            onSubmit={(e) => { e.preventDefault(); const v = keyDraft.trim(); if (!v) return; localStorage.setItem(STORE_KEY, v); setKey(v); setKeyError(''); focusInput() }}>
            <div>
              <h1 className="text-title font-display font-semibold tracking-[-0.02em]">Set up this kiosk</h1>
              <p className="mt-1 text-sm text-muted">Paste the device key from Settings → Devices. It is saved on this device only.</p>
            </div>
            <Input label="Device key" type="password" autoFocus autoComplete="off" value={keyDraft} onChange={(e) => setKeyDraft(e.target.value)} error={keyError || undefined} />
            <Button type="submit" disabled={!keyDraft.trim()}>Start kiosk</Button>
          </form>
        </main>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <KioskTopBar onExit={() => setExitOpen(true)} />
      {device && <p className="border-b border-line bg-white px-10 py-1.5 text-xs text-muted max-md:px-4">{device.name}{device.place ? ` · ${device.place}` : ''}</p>}
      {offline && (
        <div role="alert" className="flex items-center justify-between gap-4 bg-danger px-10 py-3 text-sm font-semibold text-white max-md:px-4">
          <span className="flex items-center gap-2"><Icon name="alert" className="size-5" /> Not connected. Check-ins won't save.</span>
          <button type="button" onClick={() => { setOffline(false); focusInput() }} className="cursor-pointer rounded-lg border border-white/50 px-3 py-1.5 hover:bg-white/10 focus-visible:outline-3 focus-visible:outline-white">Try again</button>
        </div>
      )}
      <div aria-live="assertive" className="sr-only">{outcome ? outcomeText(outcome) : ''}</div>

      <main className="flex flex-1 items-center justify-center p-10 max-md:p-4">
        <div className={`relative w-full max-w-[1000px] ${outcome ? 'min-h-[440px]' : ''}`}>
          <form onSubmit={submit} className={`grid gap-10 rounded-card border border-line bg-white shadow-card p-10 max-md:p-5 ${pad ? 'lg:grid-cols-[1fr_380px]' : ''}`}>
            <div className="flex flex-col gap-6">
              <div>
                <h1 className="text-title font-bold tracking-[-0.02em]">{pad ? 'Enter your ID / roll number' : 'Show your QR to the scanner'}</h1>
                <p className="mt-1 text-md text-muted">{pad ? 'Type your ID, then press Enter.' : 'Hold your card or phone in front of the camera or scanner.'}</p>
              </div>
              {camera && <div className="mx-auto w-full max-w-[320px] overflow-hidden rounded-card bg-ink"><div id="kiosk-reader" /></div>}
              <input id="kiosk-code" ref={input} autoFocus value={code} disabled={offline} onChange={(e) => setCode(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false}
                aria-label={pad ? 'ID or roll number' : 'Scanner input'}
                className={`h-14 w-full rounded-panel border-2 border-primary bg-white px-5 text-2xl font-semibold tracking-wide text-ink tabular-nums outline-none placeholder:font-normal placeholder:text-faint focus:ring-4 focus:ring-focus/50 disabled:border-line-strong disabled:bg-surface-muted ${pad ? '' : 'h-12 text-base'}`}
                placeholder={pad ? 'Your ID' : 'Scanner ready'} />
              {pad && <Button type="submit" loading={busy} disabled={!code.trim() || offline} className="h-14 text-base max-md:h-14">{busy ? 'Marking…' : 'Mark present'}</Button>}
              <div className="flex flex-wrap gap-3">
                <Button type="button" variant="secondary" block={false} onClick={() => { setCamera(!camera); focusInput() }}>{camera ? 'Turn camera off' : 'Use camera'}</Button>
                <Button type="button" variant="secondary" block={false} onClick={() => { setPad(!pad); focusInput() }}>{pad ? 'Back to scanner' : 'Type ID instead'}</Button>
              </div>
            </div>
            {pad && <Numpad disabled={offline} onDigit={(d) => { setCode((c) => c + d); focusInput() }} onClear={() => { setCode(''); focusInput() }} onBackspace={() => { setCode((c) => c.slice(0, -1)); focusInput() }} />}
          </form>
          {outcome && <div className="absolute inset-0 flex"><KioskResult outcome={outcome} footer={undo && 'name' in outcome ? <UndoButton undo={undo} left={left} onUndo={doUndo} /> : undefined} /></div>}
        </div>
      </main>

      <Modal open={exitOpen} title="Exit kiosk?" confirmLabel="Exit kiosk" danger onConfirm={confirmExit} onClose={closeExit}>
        <p className="mb-4">Enter the device key from Settings → Devices. Check-ins stop until the key is entered again.</p>
        <form onSubmit={(e) => { e.preventDefault(); confirmExit() }}>
          <Input label="Device key" type="password" autoComplete="off" value={exitDraft} onChange={(e) => { setExitDraft(e.target.value); setExitError('') }} error={exitError || undefined} />
        </form>
      </Modal>

      {/* After the 3 s panel, "Not you?" stays at the bottom until 10 s have passed */}
      {undo && !outcome && (
        <div className="flex items-center justify-center gap-4 border-t border-line bg-white px-6 py-3 text-sm">
          <span><strong>{undo.name}</strong> was marked.</span><UndoButton undo={undo} left={left} onUndo={doUndo} dark />
        </div>
      )}
    </div>
  )
}

function UndoButton({ undo, left, onUndo, dark }: { undo: Undo; left: number; onUndo: () => void; dark?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <button type="button" onClick={onUndo} className={`rounded-panel px-6 py-3 text-base font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 ${dark ? 'border border-line-strong text-ink hover:bg-surface-muted focus-visible:outline-focus' : 'border border-white/60 text-white hover:bg-white/10 focus-visible:outline-white'}`}>
        Not you? Undo
      </button>
      <span aria-hidden className={`block h-1 w-40 overflow-hidden rounded-full ${dark ? 'bg-surface-muted' : 'bg-white/30'}`}><span className={`block h-full ${dark ? 'bg-primary' : 'bg-white'}`} style={{ width: `${Math.max(0, (left / UNDO_MS) * 100)}%` }} /></span>
      <span className="sr-only">{Math.ceil(Math.max(0, undo.until - Date.now()) / 1000)} seconds left to undo</span>
    </div>
  )
}
