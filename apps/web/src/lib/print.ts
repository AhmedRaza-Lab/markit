// Opens a clean print window with a given HTML body (reports, QR sheets, registers) and starts printing.
// Call it inside a click so the browser does not block the new window.
import { BRAND, PRINT_DISPLAY_FONT, PRINT_FONT } from './brand'

export const esc = (s: string | number | null | undefined) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

export function printHtml(title: string, body: string, opts: { landscape?: boolean; css?: string } = {}) {
  const win = window.open('', '_blank')
  if (!win) throw new Error('Allow pop-ups for this site to print.')
  win.document.write(`<!doctype html><html><head><title>${esc(title)}</title><style>
    @page { size: A4 ${opts.landscape ? 'landscape' : 'portrait'}; margin: 12mm; }
    body { margin: 0; font-family: ${PRINT_FONT}; font-size: 10pt; color: ${BRAND.ink}; }
    h1 { font-family: ${PRINT_DISPLAY_FONT}; font-size: 16pt; margin: 0 0 2mm; } p { margin: 0 0 1mm; color: ${BRAND.muted}; }
    table { width: 100%; border-collapse: collapse; margin-top: 4mm; font-variant-numeric: tabular-nums; }
    thead { display: table-header-group; } tr { break-inside: avoid; }
    th, td { text-align: left; padding: 1.5mm 2mm; border-bottom: 0.2mm solid ${BRAND.line}; } th { background: ${BRAND.soft}; font-size: 8.5pt; }
    .foot { margin-top: 4mm; font-size: 8pt; color: ${BRAND.faint}; }
    ${opts.css ?? ''}
  </style></head><body>${body}</body></html>`)
  win.document.close()
  win.focus()
  setTimeout(() => win.print(), 250)
}

// Plain CSV download (Excel opens it). Every value is quoted, so commas in names are safe.
export function downloadCsv(name: string, rows: (string | number | null | undefined)[][]) {
  const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }))
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}

// Download a file the API makes (the Excel register). Uses fetch so errors can be shown; returns the file name.
export async function downloadFile(path: string) {
  const res = await fetch(`/api${path}`)
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'The file could not be made.')
  const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? 'download'
  const link = document.createElement('a')
  link.href = URL.createObjectURL(await res.blob())
  link.download = name
  link.click()
  URL.revokeObjectURL(link.href)
  return name
}
