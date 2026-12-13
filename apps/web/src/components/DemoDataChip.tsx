// A small grey "Demo data" chip while mocks are on, so nobody mistakes the sample data for real records.
// Click it for the explanation and a "Reset demo data" button (it rebuilds today's sample classes and scans).
import { useState } from 'react'
import { MOCKS } from '../api/client'
import { Modal } from './Modal'

export function DemoDataChip() {
  const [open, setOpen] = useState(false)
  if (!MOCKS) return null
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} title="This screen shows sample data kept in your browser"
        className="inline-flex items-center rounded-md border border-line bg-surface-muted px-2 py-0.5 text-xs font-medium text-muted hover:text-ink focus-visible:outline-3 focus-visible:outline-focus">Demo data</button>
      <Modal open={open} title="This is demo data" confirmLabel="Reset demo data" danger onConfirm={() => { void import('../mocks/db').then((m) => { m.resetDb(); location.reload() }) }} onClose={() => setOpen(false)}>
        Classes, students, scans, reports and the audit log on the new screens come from sample data stored in this browser, not from the server.
        Leave requests and sign-in are real. Resetting rebuilds today’s sample day and forgets the changes you made here.
      </Modal>
    </>
  )
}
