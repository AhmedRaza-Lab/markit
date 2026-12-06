// Top bar of the kiosk screen (Figma 05): logo, "Kiosk", a live clock with today's date, and Exit kiosk.
// The clock updates itself every few seconds; the org name is not shown because the kiosk has no login to read it.
import { DsIcon } from '../ds/icons'
import { useEffect, useState } from 'react'
import { Button } from '../Button'

function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 5_000)
    return () => clearInterval(t)
  }, [])
  return now
}

export function KioskTopBar({ onExit }: { onExit?: () => void }) {
  const now = useNow()
  const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  const date = now.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

  return (
    <header className="flex items-center justify-between gap-4 border-b border-line bg-white px-10 py-4 max-md:px-4">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-[10px] bg-primary text-white">
            <DsIcon name="check" stroke={3} />
          </span>
          <span className="text-[22px] font-extrabold tracking-[-0.02em]">MarkIt</span>
        </div>
        <span className="h-8 w-px bg-line" aria-hidden />
        <span className="text-sm font-semibold text-muted">Kiosk</span>
      </div>

      <div className="flex items-center gap-5">
        <div className="text-right">
          <time dateTime={now.toISOString()} className="block text-2xl leading-tight font-bold tracking-[-0.02em]">
            {time}
          </time>
          <span className="text-xs text-muted">{date}</span>
        </div>
        {onExit && (
          <Button variant="secondary" block={false} onClick={onExit}>
            Exit kiosk
          </Button>
        )}
      </div>
    </header>
  )
}
