// Bulk "Print QR cards" (spec S12): opens a new tab with an A4 sheet of ID cards (8 per page, dashed cut lines)
// and starts printing. It asks GET /members/:id/qr for each selected member, so no new API is needed.
import { api } from '../../lib/api'

type Qr = { name: string; code: string | null; orgName: string; svg: string }

// Names come from users, so make them safe before putting them into HTML.
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

export async function printQrCards(people: { id: number; classes: string }[]) {
  // Open the tab right away (inside the click), otherwise the browser blocks the pop-up.
  const win = window.open('', '_blank')
  if (!win) throw new Error('Allow pop-ups for this site to print the cards.')
  win.document.write('<p style="font-family:system-ui;padding:24px">Preparing cards…</p>')

  try {
    const cards = await Promise.all(people.map(async (p) => ({ ...(await api<Qr>(`/members/${p.id}/qr`)), classes: p.classes })))
    const html = cards
      .map((c) => {
        const details = esc([c.code, c.classes].filter(Boolean).join(' · '))
        return `<div class="card"><div class="text"><div class="org">${esc(c.orgName)}</div>
          <div><div class="name">${esc(c.name)}</div><div class="details">${details}</div></div></div>
          <div class="qr">${c.svg}</div></div>`
      })
      .join('')

    win.document.open()
    win.document.write(`<!doctype html><html><head><title>QR cards</title><style>
      @page { size: A4; margin: 12mm; }
      body { margin: 0; font-family: Inter, system-ui, sans-serif; }
      .sheet { display: flex; flex-wrap: wrap; gap: 8mm; width: 179.2mm; margin: 0 auto; } /* 2 across, 4 down = 8 per A4 page */
      .card { box-sizing: border-box; width: 85.6mm; height: 54mm; padding: 5mm; border-radius: 3mm; background: #2563eb; color: #fff;
        display: flex; justify-content: space-between; gap: 4mm; outline: 0.3mm dashed #8a94ad; outline-offset: 2mm;
        break-inside: avoid; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
      .text { display: flex; flex-direction: column; justify-content: space-between; min-width: 0; }
      .org { font-size: 9pt; font-weight: 600; }
      .name { font-size: 14pt; font-weight: 700; }
      .details { font-size: 8pt; opacity: .85; }
      .qr { width: 28mm; height: 28mm; align-self: center; background: #fff; border-radius: 2mm; padding: 1.5mm; flex-shrink: 0; }
      .qr svg { width: 100%; height: 100%; display: block; }    </style></head><body><div class="sheet">${html}</div></body></html>`)
    win.document.close()
    win.focus()
    win.print()
  } catch (err) {
    win.close()
    throw err
  }
}
