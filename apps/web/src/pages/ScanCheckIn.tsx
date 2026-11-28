// Check-in page for members (spec S7, Figma 08/18/19/20): a dark navy scan screen with the camera,
// and a white bottom sheet to type the class code instead. After a try we show the mint success screen,
// or a problem sheet (expired, already marked, wrong class, code not live). Phones: full screen. Desktop: a 420 px card.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Html5Qrcode } from 'html5-qrcode'
import { api, ApiError } from '../lib/api'
import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { Input } from '../components/Input'
import { ScanFrame } from '../components/member/ScanFrame'
import { ProblemSheet, SuccessScreen, type CheckinMethod, type Problem, type Success } from '../components/member/CheckinResult'

// Class codes: 6 characters from A–Z and 2–9, without the look-alikes 0 O 1 I L (ADR-012).
const CLASS_CODE = /^[A-HJKMNP-Z2-9]{6}$/
const CODE_MESSAGE = 'Class codes have 6 letters and numbers.'

type Camera = 'starting' | 'on' | 'blocked' | 'unavailable'

// Which problem each server error means. A 410 on a scan is an old QR; on a code it means the class has ended.
function toProblem(e: unknown, method: CheckinMethod): Problem {
  const status = e instanceof ApiError ? e.status : 0
  if (status === 409) return 'already'
  if (status === 403) return 'wrongClass'
  if (status === 410) return method === 'QR' ? 'expired' : 'notLive'
  if (status === 404) return 'notLive'
  if (status === 400 && method === 'QR') return 'notMarkIt'
  return 'failed'
}

export default function ScanCheckIn() {
  const navigate = useNavigate()
  const [success, setSuccess] = useState<Success | null>(null)
  const [problem, setProblem] = useState<{ problem: Problem; message: string } | null>(null)
  const [camera, setCamera] = useState<Camera>('starting')
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState('')
  const [sending, setSending] = useState(false)
  const busy = useRef(false) // the camera fires many times per second: only send the first hit
  const focusCodeNext = useRef(false) // "Enter class code instead" -> focus the field once the sheet is back
  const showingResult = success !== null || problem !== null
  const cameraFailed = !showingResult && (camera === 'blocked' || camera === 'unavailable')

  async function submit(method: CheckinMethod, body: object) {
    if (busy.current) return
    busy.current = true
    setSending(true)
    try {
      const path = method === 'QR' ? '/checkins/scan' : '/checkins/code'
      const r = await api<{ checkin: { status: 'PRESENT' | 'LATE'; className: string; checkedInAt: string } }>(path, 'POST', body)
      setSuccess({ ...r.checkin, method })
    } catch (e) {
      setProblem({ problem: toProblem(e, method), message: (e as Error).message })
    } finally {
      setSending(false)
    }
  }

  // Run the camera while no result is shown. It stops as soon as a result appears.
  useEffect(() => {
    if (showingResult) return
    busy.current = false
    setCamera('starting')
    const scanner = new Html5Qrcode('reader')
    const started = scanner
      .start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 220, height: 220 } }, (token) => submit('QR', { token }), () => {})
      .then(() => {
        setCamera('on')
        return true
      })
      .catch((err) => {
        // The browser says "NotAllowedError" / "Permission denied" when the user (or a setting) blocked the camera.
        setCamera(/NotAllowed|Permission/i.test(String(err)) ? 'blocked' : 'unavailable')
        return false
      })
    return () => {
      started.then((ok) => (ok ? scanner.stop() : undefined)).catch(() => {})
    }
  }, [showingResult])

  // After "Enter class code instead", put the cursor in the code field.
  useEffect(() => {
    if (!showingResult && focusCodeNext.current) {
      focusCodeNext.current = false
      document.getElementById('class-code')?.focus()
    }
  }, [showingResult])

  function sendCode(e: FormEvent) {
    e.preventDefault()
    if (!CLASS_CODE.test(code)) return setCodeError(CODE_MESSAGE)
    setCodeError('')
    submit('CODE', { classCode: code })
  }

  function backToCamera(focusCode = false) {
    focusCodeNext.current = focusCode
    setProblem(null)
    setCode('')
  }

  // Phones: covers the whole screen (above the tab bar). Desktop: a centred card.
  const shell =
    'fixed inset-0 z-40 flex flex-col overflow-y-auto md:static md:z-auto md:mx-auto md:min-h-[720px] md:max-w-[420px] md:overflow-hidden md:rounded-2xl md:border md:border-line'

  if (success) {
    return (
      <div className={shell}>
        <SuccessScreen result={success} onDone={() => navigate('/')} />
      </div>
    )
  }

  return (
    <div className={`${shell} bg-brand-950 text-white`}>
      {/* Top bar: round back button + title */}
      <div className="flex items-center gap-3 px-5 pt-6">
        <Link to="/" aria-label="Back to home"
          className="grid size-11 place-items-center rounded-full bg-white/10 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
          <Icon name="chevronLeft" />
        </Link>
        <h1 className="text-lg font-semibold">Scan class QR</h1>
      </div>

      {/* Camera area */}
      <div className="flex flex-1 flex-col items-center justify-center gap-5 px-8 py-8">
        {cameraFailed && <CameraProblem blocked={camera === 'blocked'} />}
        {/* The #reader box must exist whenever the camera effect runs, so it is only hidden (not removed) on failure */}
        <div className={cameraFailed ? 'hidden' : 'flex w-full flex-col items-center gap-5'}>
          <ScanFrame dim={showingResult}>
            {!showingResult && <div id="reader" className="h-full w-full" />}
          </ScanFrame>
          {!showingResult && (
            <p className="text-center text-sm text-white/75">
              {camera === 'starting' ? 'Starting the camera…' : 'Point at the QR code shown by your teacher'}
            </p>
          )}
        </div>
      </div>

      {/* Bottom sheet: the code form, or the problem after a try */}
      <div className="rounded-t-3xl bg-white px-5 pt-3 pb-6 text-ink" aria-live="polite">
        <span aria-hidden className="mx-auto mb-4 block h-1 w-10 rounded-full bg-line" />
        {problem ? (
          <ProblemSheet problem={problem.problem} message={problem.message}
            onRetry={() => backToCamera(false)} onUseCode={() => backToCamera(true)} />
        ) : (
          <form noValidate onSubmit={sendCode} className="flex flex-col gap-3">
            <Input id="class-code" label="Can't scan? Enter class code" placeholder="e.g. K7M2QX"
              value={code} maxLength={6} autoComplete="off" autoCapitalize="characters" spellCheck={false}
              className="[&_input]:font-semibold [&_input]:tracking-[0.2em] [&_input]:uppercase"
              error={codeError}
              onChange={(e) => {
                // Upper-case and ignore spaces as the user types
                setCode(e.target.value.toUpperCase().replace(/\s/g, '').slice(0, 6))
                setCodeError('')
              }}
              onBlur={() => code && !CLASS_CODE.test(code) && setCodeError(CODE_MESSAGE)} />
            <Button type="submit" loading={sending}>{sending ? 'Checking…' : 'Mark attendance'}</Button>
          </form>
        )}
      </div>
    </div>
  )
}

// Shown in place of the camera when it can't start. The code field below always works.
function CameraProblem({ blocked }: { blocked: boolean }) {
  return (
    <div className="flex max-w-[320px] flex-col items-start gap-3" role="status">
      <span className="grid size-12 place-items-center rounded-full bg-white/10"><Icon name="alert" className="size-6" /></span>
      <h2 className="text-lg font-semibold">{blocked ? 'Camera is blocked' : 'Camera is not available'}</h2>
      {blocked ? (
        <ol className="list-decimal space-y-1 pl-5 text-sm text-white/80">
          <li>Open your browser's site settings for this page.</li>
          <li>Set Camera to Allow.</li>
          <li>Reload the page.</li>
        </ol>
      ) : (
        <p className="text-sm text-white/80">This device has no camera we can use. On a phone the page must be opened over https.</p>
      )}
      <Button variant="secondary" block={false} className="mt-1" onClick={() => document.getElementById('class-code')?.focus()}>
        Enter class code
      </Button>
    </div>
  )
}
