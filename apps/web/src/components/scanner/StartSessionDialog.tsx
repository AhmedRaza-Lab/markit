// "Start session": confirm the class and, if needed, change the timing for TODAY ONLY (U7), for example "starts at 09:15".
// Empty fields keep the class timing. The server then creates (or opens) the session and returns it.
import { useState } from 'react'
import type { Session, TimingFields } from '../../api/contracts'
import { startSession } from '../../api/endpoints/sessions'
import { ApiError } from '../../lib/api'
import { validateTiming } from '../../lib/validate'
import { Button } from '../Button'
import { NumberField, TimeField } from '../form'
import { EffectiveTimingSummary } from '../timing/EffectiveTimingSummary'
import { useToast } from '../Toast'
import { useFocusTrap } from '../useFocusTrap'

type Props = { groupId: number; groupName: string; session?: Session; onClose: () => void; onStarted: (s: Session) => void }

export function StartSessionDialog({ groupId, groupName, session, onClose, onStarted }: Props) {
  const toast = useToast()
  const { ref, onKeyDown } = useFocusTrap<HTMLDivElement>(onClose)
  const [o, setO] = useState<TimingFields>({})
  const [busy, setBusy] = useState(false)
  const [serverError, setServerError] = useState('')
  const errors = validateTiming(o)
  const set = (p: TimingFields) => setO((x) => { const n = { ...x, ...p }; for (const k of Object.keys(n) as (keyof TimingFields)[]) if (n[k] === undefined) delete n[k]; return n })

  async function go() {
    setBusy(true); setServerError('')
    try {
      const s = await startSession({ groupId, scheduleSlotId: session?.scheduleSlotId, sessionId: session?.id, override: Object.keys(o).length ? o : undefined })
      toast.success(`${groupName} is live`)
      onStarted(s)
    } catch (e) {
      if (e instanceof ApiError) setServerError(e.message); else throw e
    } finally { setBusy(false) }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" onClick={onClose}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="start-title" onKeyDown={onKeyDown} onClick={(e) => e.stopPropagation()}
        className="flex max-h-full w-full max-w-[480px] flex-col gap-4 overflow-auto rounded-card border border-line bg-white shadow-card p-6 shadow-[var(--shadow-overlay)] max-md:p-4">
        <div>
          <h2 id="start-title" className="text-xl font-semibold">Start {groupName}</h2>
          <p className="mt-0.5 text-sm text-muted">Scans from the class timing below. You can change it for today only.</p>
        </div>
        {session && <EffectiveTimingSummary timing={session.timing} compact />}
        <fieldset className="grid grid-cols-2 gap-3 rounded-panel border border-line p-4">
          <legend className="px-1 text-label font-semibold">Today only (optional)</legend>
          <TimeField label="Starts at" value={o.startTime} onChange={(v) => set({ startTime: v })} error={errors.startTime} />
          <TimeField label="Ends at" value={o.endTime} onChange={(v) => set({ endTime: v })} error={errors.endTime} />
          <NumberField label="Grace" value={o.graceMin} onChange={(v) => set({ graceMin: v })} error={errors.graceMin} />
          <NumberField label="Late cutoff" value={o.lateCutoffMin} onChange={(v) => set({ lateCutoffMin: v })} error={errors.lateCutoffMin} />
        </fieldset>
        {serverError && <p role="alert" className="text-sm text-danger">{serverError}</p>}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" block={false} onClick={onClose}>Cancel</Button>
          <Button block={false} loading={busy} disabled={Object.keys(errors).length > 0} onClick={go}>Start session</Button>
        </div>
      </div>
    </div>
  )
}
