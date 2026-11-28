// QR ID card dialog (spec S12): the member's card with their personal QR, plus Print and Download PNG.
// Printing uses the #qr-card rule in index.css, which hides everything except the card.
import { useCallback, useEffect, useState } from 'react'
import { api, ApiError } from '../lib/api'
import { Button } from './Button'
import { Icon } from './Icon'
import { Skeleton } from './States'
import { IdCard, downloadCardPng } from './members/IdCard'
import { useFocusTrap } from './members/useFocusTrap'

type Qr = { name: string; code: string | null; orgName: string; svg: string }

type Props = {
  memberId: number
  classes?: string // class names from the table row (the QR API does not send them)
  onClose: () => void
}

export function QrCardDialog({ memberId, classes = '', onClose }: Props) {
  const [qr, setQr] = useState<Qr | null>(null)
  const [error, setError] = useState('')
  const { ref, onKeyDown } = useFocusTrap<HTMLDivElement>(onClose)

  const load = useCallback(() => {
    setError('')
    setQr(null)
    api<Qr>(`/members/${memberId}/qr`)
      .then(setQr)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Something went wrong'))
  }, [memberId])

  useEffect(load, [load])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand-950/40 p-4" onClick={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="qr-title"
        onKeyDown={onKeyDown}
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-[420px] flex-col gap-5 rounded-2xl border border-line bg-white p-6 shadow-[var(--shadow-overlay)] max-md:p-4"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="qr-title" className="text-xl font-semibold">QR ID card</h2>
            <p className="mt-0.5 text-sm text-muted">Scan this card at the kiosk to check in.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close"
            className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            <Icon name="x" />
          </button>
        </div>

        {error ? (
          <div role="alert" className="flex flex-col items-start gap-2 rounded-xl border border-danger/30 bg-danger-subtle/40 p-4">
            <p className="font-semibold">QR couldn't be made</p>
            <p className="text-sm text-muted">{error}</p>
            <Button variant="secondary" block={false} onClick={load}>
              <Icon name="refresh" className="size-4" /> Try again
            </Button>
          </div>
        ) : qr ? (
          /* #qr-card is the only thing printed (see index.css) */
          <IdCard id="qr-card" orgName={qr.orgName} name={qr.name} code={qr.code} classes={classes} qrSvg={qr.svg} />
        ) : (
          <div role="status" aria-label="Loading">
            <Skeleton className="aspect-[85.6/54] w-full rounded-2xl" />
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" block={false} disabled={!qr}
            onClick={() => qr && downloadCardPng({ orgName: qr.orgName, name: qr.name, code: qr.code, classes, qrSvg: qr.svg })}>
            Download PNG
          </Button>
          <Button block={false} disabled={!qr} onClick={() => window.print()}>
            Print
          </Button>
        </div>
      </div>
    </div>
  )
}
