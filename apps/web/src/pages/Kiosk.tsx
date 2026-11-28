// Kiosk page (spec S8, Figma 05): a gate tablet where people type their ID (numpad or keyboard) or scan
// their card with a USB scanner (it types the ID and presses Enter). No login: it sends the shared
// KIOSK_KEY, typed once on this device. Each result fills the panel for 3 seconds, then it is ready again.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { Input } from '../components/Input'
import { KioskResult, outcomeText, type KioskOutcome } from '../components/kiosk/KioskResult'
import { KioskTopBar } from '../components/kiosk/KioskTopBar'
import { Numpad } from '../components/kiosk/Numpad'

const RESULT_MS = 3000

const clockTime = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

// Turn the server's answer into what the panel shows.
function toOutcome(status: number, data: { checkin?: { name: string; status: string; className: string; checkedInAt: string }; error?: string }): KioskOutcome {
  if (status < 300 && data.checkin) {
    const c = data.checkin
    return { kind: c.status === 'LATE' ? 'late' : 'present', name: c.name, time: clockTime(c.checkedInAt), className: c.className }
  }
  if (status === 409 && data.error?.toLowerCase().includes('already marked')) return { kind: 'already', message: 'Already marked' }
  if (status === 404) return { kind: 'error', message: 'ID not found' }
  return { kind: 'error', message: data.error ?? 'Something went wrong. Try again.' }
}

export default function Kiosk() {
  const [key, setKey] = useState(() => localStorage.getItem('kioskKey') ?? '')
  const [keyDraft, setKeyDraft] = useState('')
  const [keyRejected, setKeyRejected] = useState(false)
  const [code, setCode] = useState('')
  const [outcome, setOutcome] = useState<KioskOutcome | null>(null)
  const [busy, setBusy] = useState(false)
  const [offline, setOffline] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const focusInput = () => setTimeout(() => input.current?.focus(), 0)

  // Hide the result after 3 seconds. The input stays focused under the panel, so the next person can already scan.
  useEffect(() => {
    if (!outcome) return
    const t = setTimeout(() => setOutcome(null), RESULT_MS)
    return () => clearTimeout(t)
  }, [outcome])

  // When the network comes back, clear the "Not connected" bar.
  useEffect(() => {
    const back = () => setOffline(false)
    window.addEventListener('online', back)
    return () => window.removeEventListener('online', back)
  }, [])

  // If something else has focus (e.g. after a tap on Exit), typed or scanned characters still go to the ID field.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement
      if (!key || target.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return
      input.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [key])

  function exitKiosk() {
    localStorage.removeItem('kioskKey')
    setKey('')
    setKeyDraft('')
    setOutcome(null)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const value = code.trim()
    if (!value || busy) return
    setCode('')
    setBusy(true)
    try {
      const res = await fetch('/api/checkins/kiosk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-kiosk-key': key },
        body: JSON.stringify({ code: value }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 401) {
        exitKiosk() // wrong key: ask for it again
        setKeyRejected(true)
        return
      }
      setOffline(false)
      setOutcome(toOutcome(res.status, data))
    } catch {
      setOffline(true) // the request never reached the server
    } finally {
      setBusy(false)
      focusInput()
    }
  }

  // First visit on this device: ask for the kiosk key.
  if (!key) {
    return (
      <div className="flex min-h-screen flex-col bg-canvas">
        <KioskTopBar />
        <main className="flex flex-1 items-center justify-center p-6">
          <form
            className="flex w-full max-w-[420px] flex-col gap-5 rounded-2xl border border-line bg-white p-8"
            onSubmit={(e) => {
              e.preventDefault()
              const value = keyDraft.trim()
              if (!value) return
              localStorage.setItem('kioskKey', value)
              setKey(value)
              setKeyRejected(false)
              focusInput()
            }}
          >
            <div>
              <h1 className="text-2xl font-bold tracking-[-0.02em]">Set up this kiosk</h1>
              <p className="mt-1 text-sm text-muted">Enter the kiosk key from the server settings. It is saved on this device only.</p>
            </div>
            <Input
              label="Kiosk key"
              type="password"
              autoFocus
              autoComplete="off"
              value={keyDraft}
              onChange={(e) => setKeyDraft(e.target.value)}
              error={keyRejected ? 'Key not accepted' : undefined}
            />
            <Button type="submit" disabled={!keyDraft.trim()}>
              Start kiosk
            </Button>
          </form>
        </main>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <KioskTopBar onExit={exitKiosk} />

      {offline && (
        <div role="alert" className="flex items-center justify-between gap-4 bg-danger px-10 py-3 text-sm font-semibold text-white max-md:px-4">
          <span className="flex items-center gap-2">
            <Icon name="alert" className="size-5" />
            Not connected. Check-ins won't save.
          </span>
          <button
            type="button"
            onClick={() => {
              setOffline(false)
              focusInput()
            }}
            className="cursor-pointer rounded-lg border border-white/50 px-3 py-1.5 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white"
          >
            Try again
          </button>
        </div>
      )}

      {/* Screen readers hear every result here, even though the panel itself is only shown for 3 seconds. */}
      <div aria-live="assertive" className="sr-only">
        {outcome ? outcomeText(outcome) : ''}
      </div>

      <main className="flex flex-1 items-center justify-center p-10 max-md:p-4">
        <div className="relative w-full max-w-[1000px]">
          <form
            onSubmit={submit}
            className="grid gap-10 rounded-2xl border border-line bg-white p-10 max-md:p-5 lg:grid-cols-[1fr_380px]"
          >
            <div className="flex flex-col gap-6">
              <div>
                <h1 className="text-[28px] leading-tight font-bold tracking-[-0.02em]">Enter your ID / roll number</h1>
                <p className="mt-1 text-[15px] text-muted">Type your ID or scan your card, then press Enter.</p>
              </div>
              <label htmlFor="kiosk-code" className="sr-only">
                ID or roll number
              </label>
              <input
                id="kiosk-code"
                ref={input}
                autoFocus
                value={code}
                disabled={offline}
                onChange={(e) => setCode(e.target.value)}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                className="h-14 w-full rounded-xl border-2 border-primary bg-white px-5 text-2xl font-semibold tracking-wide text-ink tabular-nums outline-none placeholder:font-normal placeholder:text-faint focus:ring-4 focus:ring-primary/20 disabled:border-line-strong disabled:bg-surface-muted"
                placeholder="Your ID"
              />
              <Button type="submit" loading={busy} disabled={!code.trim() || offline} className="h-14 text-base max-md:h-14">
                {busy ? 'Marking…' : 'Mark present'}
              </Button>
            </div>

            <Numpad
              disabled={offline}
              onDigit={(d) => {
                setCode((c) => c + d)
                focusInput()
              }}
              onClear={() => {
                setCode('')
                focusInput()
              }}
              onBackspace={() => {
                setCode((c) => c.slice(0, -1))
                focusInput()
              }}
            />
          </form>

          {outcome && (
            <div className="absolute inset-0 flex">
              <KioskResult outcome={outcome} />
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
