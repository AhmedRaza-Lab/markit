// Keyboard-wedge scanners (USB or Bluetooth) behave like a keyboard: they type the code and press Enter.
// This input keeps the cursor so those scans always land here. It is visible on purpose: it shows "Scanner input ready"
// and lets someone type a code by hand. If you click into another field, we only take focus back when nothing else is focused.
import { useEffect, useRef, useState } from 'react'

export function WedgeInput({ onCode, disabled }: { onCode: (code: string) => void; disabled?: boolean }) {
  const ref = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [ready, setReady] = useState(false)

  useEffect(() => {
    // Touch phones and tablets use the camera; grabbing focus there would open the on-screen keyboard and scroll the page.
    if (window.matchMedia('(pointer: coarse)').matches) return
    ref.current?.focus({ preventScroll: true })
    const t = setInterval(() => { if (document.activeElement === document.body && !disabled) ref.current?.focus({ preventScroll: true }) }, 1000)
    return () => clearInterval(t)
  }, [disabled])

  return (
    <form onSubmit={(e) => { e.preventDefault(); const c = text.trim(); if (c) { onCode(c); setText('') } }} className="flex flex-col gap-1.5">
      <label htmlFor="wedge" className="flex items-center gap-2 text-[13px] font-medium">
        <span className={`size-2 rounded-full ${ready ? 'bg-success' : 'bg-faint'}`} aria-hidden />
        {ready ? 'Scanner input ready' : 'Click here to use a USB scanner'}
      </label>
      <input ref={ref} id="wedge" value={text} disabled={disabled} autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="A USB scanner types here. Or paste a code and press Enter."
        onFocus={() => setReady(true)} onBlur={() => setReady(false)} onChange={(e) => setText(e.target.value)}
        className="h-11 rounded-[10px] border border-line-strong bg-white px-3 text-sm outline-none placeholder:text-faint focus:border-primary focus:ring-2 focus:ring-primary/20" />
    </form>
  )
}
