// "Correct" one record or many: pick the new status, optionally the check-in time, and write WHY (required, U8).
// The reason is kept in the record's history and in the audit log. Errors from the server stay on the field.
import { useState } from 'react'
import type { Status } from '../../api/contracts'
import { ApiError } from '../../lib/api'
import { Button } from '../Button'
import { Segmented, TextField, TimeField } from '../form'
import { useFocusTrap } from '../useFocusTrap'

type Props = { title: string; initial?: Status | null; withTime?: boolean; onClose: () => void; onSubmit: (v: { status: Status; time?: string; reason: string }) => Promise<void> }

export function CorrectionModal({ title, initial, withTime, onClose, onSubmit }: Props) {
  const { ref, onKeyDown } = useFocusTrap<HTMLDivElement>(onClose)
  const [status, setStatus] = useState<Status>(initial ?? 'PRESENT')
  const [time, setTime] = useState<string>()
  const [reason, setReason] = useState('')
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const needsTime = withTime && (status === 'PRESENT' || status === 'LATE')

  async function go() {
    if (reason.trim().length < 3) return setErr({ reason: 'Write a reason (3+ characters).' })
    setBusy(true); setErr({})
    try { await onSubmit({ status, time: needsTime ? time : undefined, reason: reason.trim() }) }
    catch (e) { if (e instanceof ApiError) setErr({ reason: e.fields.reason ?? e.message }); else throw e } finally { setBusy(false) }
  }
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/40 p-4" onClick={onClose}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="corr-title" onKeyDown={onKeyDown} onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-[460px] flex-col gap-4 rounded-card border border-line bg-white shadow-card p-6 shadow-[var(--shadow-overlay)] max-md:p-4">
        <h2 id="corr-title" className="text-xl font-semibold">{title}</h2>
        <Segmented<Status> label="New status" showLabel value={status} onChange={setStatus} options={[{ value: 'PRESENT', label: 'Present' }, { value: 'LATE', label: 'Late' }, { value: 'ABSENT', label: 'Absent' }, { value: 'LEAVE', label: 'Leave' }]} />
        {needsTime && <TimeField label="Check-in time (optional)" value={time} onChange={setTime} hint="Leave empty to keep the existing time, or use now." />}
        <TextField label="Why are you changing it?" value={reason} onChange={(e) => setReason(e.target.value)} error={err.reason} placeholder="e.g. Scanned the wrong card" autoFocus />
        <p className="text-xs text-muted">The old and new status, your name and this reason are kept in the record history.</p>
        <div className="flex justify-end gap-3"><Button variant="secondary" block={false} onClick={onClose}>Cancel</Button><Button block={false} loading={busy} onClick={go}>Save correction</Button></div>
      </div>
    </div>
  )
}
