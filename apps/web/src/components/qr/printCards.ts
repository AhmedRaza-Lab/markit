// Prints ID cards (QR + name) on an A4 sheet, 8 per page with cut lines. Used by My QR (one card) and Students (many).
// Works from card data we already have (name, id, org, classes, svg), so it needs no extra API call.
import { esc } from '../../lib/print'
import { BRAND, PRINT_DISPLAY_FONT, PRINT_FONT } from '../../lib/brand'

export type PrintCard = { name: string; code: string; orgName: string; classes: string; svg: string }

export function printCards(cards: PrintCard[]) {
  const win = window.open('', '_blank')
  if (!win) throw new Error('Allow pop-ups for this site to print the cards.')
  const html = cards.map((c) => `<div class="card"><div class="text"><div class="org">${esc(c.orgName)}</div>
    <div><div class="name">${esc(c.name)}</div><div class="details">${esc([c.code, c.classes].filter(Boolean).join(' · '))}</div></div></div>
    <div class="qr">${c.svg}</div></div>`).join('')
  win.document.write(`<!doctype html><html><head><title>QR cards</title><style>
    @page { size: A4; margin: 12mm; }
    body { margin: 0; font-family: ${PRINT_FONT}; }
    .sheet { display: flex; flex-wrap: wrap; gap: 8mm; width: 179.2mm; margin: 0 auto; }
    .card { box-sizing: border-box; width: 85.6mm; height: 54mm; padding: 5mm; border-radius: 3mm; background: ${BRAND.primary}; color: #fff; display: flex; justify-content: space-between; gap: 4mm;
      outline: 0.3mm dashed ${BRAND.faint}; outline-offset: 2mm; break-inside: avoid; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
    .text { display: flex; flex-direction: column; justify-content: space-between; min-width: 0; }
    .org { font-size: 9pt; font-weight: 600; } .name { font-family: ${PRINT_DISPLAY_FONT}; font-size: 14pt; font-weight: 700; } .details { font-size: 8pt; opacity: .85; }
    .qr { width: 28mm; height: 28mm; align-self: center; background: #fff; border-radius: 2mm; padding: 1.5mm; flex-shrink: 0; } .qr svg { width: 100%; height: 100%; display: block; }
  </style></head><body><div class="sheet">${html}</div></body></html>`)
  win.document.close()
  win.focus()
  setTimeout(() => win.print(), 300)
}
