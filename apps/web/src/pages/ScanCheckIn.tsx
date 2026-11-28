// Check-in page for members: scan the teacher's QR with the camera, or type the class code.
// After a try we show a result screen (success, expired, already marked, wrong class...).
import { useEffect, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { api, ApiError } from '../lib/api'
import { Button } from '../components/Button'
import { Input } from '../components/Input'

type Result =
  | { kind: 'success'; status: 'PRESENT' | 'LATE'; className: string; time: string }
  | { kind: 'error'; title: string; message: string }

// Which title each server error shows
function errorResult(e: unknown): Result {
  const status = e instanceof ApiError ? e.status : 0
  const message = (e as Error).message
  if (status === 410) return { kind: 'error', title: 'Code expired', message }
  if (status === 409) return { kind: 'error', title: 'Already marked', message }
  if (status === 403) return { kind: 'error', title: 'Wrong class', message }
  if (status === 404 || status === 400) return { kind: 'error', title: 'Not recognised', message }
  return { kind: 'error', title: 'Something went wrong', message }
}

export default function ScanCheckIn() {
  const [result, setResult] = useState<Result | null>(null)
  const [cameraError, setCameraError] = useState('')
  const [code, setCode] = useState('')
  const [sending, setSending] = useState(false)
  const busy = useRef(false) // the camera fires many times per second: only send the first hit

  async function submit(path: string, body: object) {
    if (busy.current) return
    busy.current = true
    setSending(true)
    try {
      const r = await api<{ checkin: { status: 'PRESENT' | 'LATE'; className: string; checkedInAt: string } }>(path, 'POST', body)
      const time = new Date(r.checkin.checkedInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      setResult({ kind: 'success', status: r.checkin.status, className: r.checkin.className, time })
    } catch (e) {
      setResult(errorResult(e))
    } finally {
      setSending(false)
    }
  }

  // Run the camera while no result is shown.
  useEffect(() => {
    if (result) return
    busy.current = false
    const scanner = new Html5Qrcode('reader')
    const started = scanner
      .start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 240, height: 240 } }, (token) => submit('/checkins/scan', { token }), () => {})
      .then(() => true)
      .catch(() => {
        setCameraError('Camera is not available here (it needs permission, and https on a phone). Type the class code instead.')
        return false
      })
    return () => {
      started.then((ok) => (ok ? scanner.stop() : undefined)).catch(() => {})
    }
  }, [result])

  if (result) {
    const ok = result.kind === 'success'
    return (
      <div className="mx-auto flex max-w-sm flex-col items-center gap-4 rounded-xl border border-line bg-white p-8 text-center">
        <div className={`flex size-16 items-center justify-center rounded-full text-3xl ${ok ? 'bg-green-100 text-green-700' : 'bg-red-100 text-danger'}`}>
          {ok ? '✓' : '!'}
        </div>
        {ok ? (
          <>
            <h1 className="text-2xl font-bold">{result.status === 'LATE' ? 'Marked late' : "You're marked present"}</h1>
            <p className="text-sm text-muted">
              {result.className} · {result.time}
            </p>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-bold">{result.title}</h1>
            <p className="text-sm text-muted">{result.message}</p>
          </>
        )}
        <Button
          onClick={() => {
            setCode('')
            setResult(null)
          }}
        >
          {ok ? 'Done' : 'Try again'}
        </Button>
      </div>
    )
  }

  return (
    <div className="mx-auto flex max-w-sm flex-col gap-5">
      <h1 className="text-[28px] font-bold">Check-in</h1>
      <div className="overflow-hidden rounded-xl border border-line bg-white p-4">
        <div id="reader" className="w-full" />
        {cameraError && <p className="text-sm text-muted">{cameraError}</p>}
      </div>
      <form
        className="flex flex-col gap-3 rounded-xl border border-line bg-white p-4"
        onSubmit={(e) => {
          e.preventDefault()
          submit('/checkins/code', { classCode: code })
        }}
      >
        <Input label="Or enter the class code" placeholder="e.g. K7M2QX" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={6} autoComplete="off" />
        <Button type="submit" loading={sending} disabled={code.length < 6}>
          Check in
        </Button>
      </form>
    </div>
  )
}
