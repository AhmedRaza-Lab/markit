// Confirm dialog (spec: title says the action, body says the result). Uses the browser's <dialog>,
// which traps focus and closes on Esc. For a dangerous action the Cancel button gets the focus first.
import { useEffect, useRef, type ReactNode } from 'react'
import { Button } from './Button'

type Props = {
  open: boolean
  title: string
  children: ReactNode
  confirmLabel: string
  onConfirm: () => void
  onClose: () => void
  danger?: boolean
  success?: boolean // green confirm button, e.g. "Approve" leave
  loading?: boolean
  extra?: ReactNode // a third button, e.g. "Discard" in the unsaved-changes dialog
}

export function Modal({ open, title, children, confirmLabel, onConfirm, onClose, danger, success, loading, extra }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) {
      d.showModal()
      if (danger) cancelRef.current?.focus()
    }
    if (!open && d.open) d.close()
  }, [open, danger])

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="modal-title"
      className="m-auto w-[min(440px,calc(100%-32px))] rounded-card border border-line p-0 text-ink shadow-[var(--shadow-overlay)] backdrop:bg-ink/40">
      <div className="p-6">
        <h2 id="modal-title" className="text-xl font-bold tracking-[-0.01em]">{title}</h2>
        <div className="mt-2 text-sm text-muted">{children}</div>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button ref={cancelRef} variant="secondary" block={false} onClick={onClose}>Cancel</Button>
          {extra}
          <Button variant={danger ? 'danger' : success ? 'success' : 'primary'} block={false} loading={loading} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  )
}
