// The brand indigo ID card (Figma "ID card preview", spec S12): org name, person's name, ID and class, and the QR.
// Same look in the Add/Edit drawer (live preview) and the QR card dialog. Ratio 85.6 x 54 mm like a real card.
// downloadCardPng() draws the same card on a canvas and saves it as a PNG file.

import { BRAND } from '../../lib/brand'

type Props = {
  orgName: string
  name: string
  code: string | null
  classes: string // e.g. "BSCS 5th - A" or "3 classes"; empty when none
  qrSvg: string | null // null = no QR yet (new member, or still loading)
  qrNote?: string // text in the white box when there is no QR
  id?: string // "qr-card" in the dialog, so only the card is printed
}

export function IdCard({ orgName, name, code, classes, qrSvg, qrNote = 'QR after saving', id }: Props) {
  const details = [code, classes].filter(Boolean).join(' · ')
  return (
    <div id={id} className="flex aspect-[85.6/54] w-full items-center justify-between gap-4 relative overflow-hidden rounded-card bg-primary p-5 text-white">
      <div className="flex h-full min-w-0 flex-col justify-between">
        <div className="flex items-center gap-2 text-xs font-medium">
          <span className="grid size-5 shrink-0 place-items-center rounded-md bg-white text-present">
            <svg viewBox="0 0 20 20" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M4.5 10.5l3.5 3.5 7.5-8" />
            </svg>
          </span>
          <span className="truncate">{orgName}</span>
        </div>
        <div className="min-w-0">
          <div className="truncate font-display text-xl font-bold tracking-[-0.01em]">{name || 'Full name'}</div>
          {details && <div className="mt-0.5 truncate text-xs text-white/85 tabular-nums">{details}</div>}
        </div>
      </div>
      <div className="grid aspect-square w-[34%] max-w-32 shrink-0 place-items-center rounded-panel bg-white p-1.5">
        {qrSvg ? (
          <div className="size-full [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: qrSvg }} />
        ) : (
          <span className="px-2 text-center text-2xs leading-tight text-muted">{qrNote}</span>
        )}
      </div>
      <span aria-hidden className="absolute bottom-0 left-5 h-1 w-1/5 rounded-t-full bg-brand-green" />
    </div>
  )
}

// Draw the card on a 856 x 540 canvas (10 px per mm) and download it.
export function downloadCardPng(card: { orgName: string; name: string; code: string | null; classes: string; qrSvg: string }) {
  const img = new Image()
  img.onload = () => {
    const canvas = document.createElement('canvas')
    canvas.width = 856
    canvas.height = 540
    const ctx = canvas.getContext('2d')!
    const font = (weight: number, size: number) => `${weight} ${size}px "Inter Variable", system-ui, sans-serif`

    // Brand indigo card with round corners, and a thin logo-green line along the bottom
    ctx.fillStyle = BRAND.primary
    ctx.beginPath()
    ctx.roundRect(0, 0, 856, 540, 40)
    ctx.fill()
    ctx.fillStyle = BRAND.green
    ctx.fillRect(60, 500, 160, 8)

    // White QR box on the right
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.roundRect(476, 110, 320, 320, 28)
    ctx.fill()
    ctx.drawImage(img, 492, 126, 288, 288)

    // Text on the left
    ctx.fillStyle = '#ffffff'
    ctx.font = font(600, 30)
    ctx.fillText(card.orgName, 60, 90, 390)
    ctx.font = font(700, 52)
    ctx.fillText(card.name, 60, 420, 390)
    ctx.font = font(500, 28)
    ctx.fillStyle = 'rgba(255,255,255,0.85)'
    ctx.fillText([card.code, card.classes].filter(Boolean).join(' · '), 60, 470, 390)

    const a = document.createElement('a')
    a.href = canvas.toDataURL('image/png')
    a.download = `id-card-${card.code ?? card.name}.png`.replace(/\s+/g, '-')
    a.click()
  }
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(card.qrSvg)}`
}
