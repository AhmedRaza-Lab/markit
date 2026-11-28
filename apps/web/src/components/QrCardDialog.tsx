// Shows a member's personal QR on an ID-card style box (Figma "ID card preview"), with Print and Download PNG.
import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { Button } from './Button'

type Qr = { name: string; code: string | null; orgName: string; svg: string }

export function QrCardDialog({ memberId, onClose }: { memberId: number; onClose: () => void }) {
  const [qr, setQr] = useState<Qr | null>(null)

  useEffect(() => {
    api<Qr>(`/members/${memberId}/qr`).then(setQr)
  }, [memberId])

  // Draw the SVG QR onto a canvas, then save the canvas as a PNG file.
  function download() {
    if (!qr) return
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 600
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, 600, 600)
      ctx.drawImage(img, 0, 0, 600, 600)
      const a = document.createElement('a')
      a.href = canvas.toDataURL('image/png')
      a.download = `qr-${qr.code ?? qr.name}.png`.replace(/\s+/g, '-')
      a.click()
    }
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qr.svg)}`
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4" onClick={onClose}>
      <div className="flex w-full max-w-[380px] flex-col gap-4 rounded-xl bg-white p-6" onClick={(e) => e.stopPropagation()}>
        {qr ? (
          <>
            {/* #qr-card is the only thing printed (see index.css) */}
            <div id="qr-card" className="flex items-center justify-between gap-4 rounded-xl bg-primary p-5 text-white">
              <div className="min-w-0">
                <div className="text-xs font-medium opacity-90">{qr.orgName}</div>
                <div className="mt-1 truncate text-xl font-bold">{qr.name}</div>
                <div className="text-xs opacity-90">{qr.code ?? ''}</div>
              </div>
              <div className="size-28 shrink-0 rounded-lg bg-white p-1 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: qr.svg }} />
            </div>
            <div className="flex gap-3">
              <Button onClick={() => window.print()}>Print</Button>
              <Button onClick={download}>Download PNG</Button>
            </div>
          </>
        ) : (
          <p className="text-sm text-muted">Loading…</p>
        )}
        <button onClick={onClose} className="cursor-pointer text-[13px] font-semibold text-muted">
          Close
        </button>
      </div>
    </div>
  )
}
