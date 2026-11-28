// Full-screen gate page (no login). The person types their ID (or a scanner types it) and presses Enter.
// It talks to the server with the shared KIOSK_KEY, which you type once on this computer.
import { useEffect, useRef, useState } from 'react'

type Shown = { ok: true; name: string; status: 'PRESENT' | 'LATE'; className: string } | { ok: false; message: string }

export default function Kiosk() {
  const [key, setKey] = useState(() => localStorage.getItem('kioskKey') ?? '')
  const [keyDraft, setKeyDraft] = useState('')
  const [code, setCode] = useState('')
  const [shown, setShown] = useState<Shown | null>(null)
  const input = useRef<HTMLInputElement>(null)

  // After a result, clear it after 3 seconds and get ready for the next person.
  useEffect(() => {
    if (!shown) {
      input.current?.focus()
      return
    }
    const t = setTimeout(() => setShown(null), 3000)
    return () => clearTimeout(t)
  }, [shown])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const value = code.trim()
    if (!value) return
    setCode('')
    try {
      const res = await fetch('/api/checkins/kiosk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-kiosk-key': key },
        body: JSON.stringify({ code: value }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 401) {
        localStorage.removeItem('kioskKey') // wrong key: ask for it again
        setKey('')
      } else if (res.ok) {
        setShown({ ok: true, name: data.checkin.name, status: data.checkin.status, className: data.checkin.className })
      } else {
        setShown({ ok: false, message: data.error ?? 'Something went wrong' })
      }
    } catch {
      setShown({ ok: false, message: 'Cannot reach the server' })
    }
  }

  if (!key) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
        <form
          className="flex w-full max-w-sm flex-col gap-4 rounded-xl border border-line bg-white p-6"
          onSubmit={(e) => {
            e.preventDefault()
            localStorage.setItem('kioskKey', keyDraft.trim())
            setKey(keyDraft.trim())
          }}
        >
          <h1 className="text-xl font-bold">Set up this kiosk</h1>
          <p className="text-sm text-muted">Enter the KIOSK_KEY from the API .env file. It is saved on this computer only.</p>
          <input
            autoFocus
            type="password"
            value={keyDraft}
            onChange={(e) => setKeyDraft(e.target.value)}
            className="rounded-lg border border-line px-3 py-[11px] text-sm outline-none focus:border-primary"
            placeholder="Kiosk key"
          />
          <button className="cursor-pointer rounded-lg bg-primary px-4 py-[11px] text-sm font-semibold text-white">Save</button>
        </form>
      </div>
    )
  }

  const bg = !shown ? 'bg-canvas' : shown.ok ? (shown.status === 'LATE' ? 'bg-amber-500' : 'bg-green-600') : 'bg-danger'
  return (
    <div className={`flex min-h-screen flex-col items-center justify-center gap-6 p-6 text-center transition-colors ${bg} ${shown ? 'text-white' : ''}`}>
      {shown ? (
        shown.ok ? (
          <>
            <div className="text-8xl">✓</div>
            <h1 className="text-5xl font-bold">{shown.name}</h1>
            <p className="text-2xl">
              {shown.status === 'LATE' ? 'Marked late' : 'Marked present'} · {shown.className}
            </p>
          </>
        ) : (
          <>
            <div className="text-8xl">!</div>
            <h1 className="text-4xl font-bold">{shown.message}</h1>
          </>
        )
      ) : (
        <form onSubmit={submit} className="flex w-full max-w-xl flex-col items-center gap-6">
          <h1 className="text-4xl font-bold">Enter your ID</h1>
          <input
            ref={input}
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value)}
            onBlur={() => setTimeout(() => input.current?.focus(), 0)}
            className="w-full rounded-2xl border-2 border-line bg-white px-6 py-5 text-center text-4xl outline-none focus:border-primary"
            placeholder="BSCS-21-001"
            autoComplete="off"
          />
          <p className="text-muted">Type your ID or scan your card, then press Enter</p>
          <button
            type="button"
            onClick={() => {
              localStorage.removeItem('kioskKey')
              setKey('')
            }}
            className="cursor-pointer text-xs text-faint"
          >
            Change kiosk key
          </button>
        </form>
      )}
    </div>
  )
}
