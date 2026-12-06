// "Apply for leave" form (spec S18, Figma 23): type as a segmented control, From / To side by side,
// a live total of days, an optional reason with a counter. It sends POST /leaves and calls onSent() after.
import { useState, type FormEvent } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { api, ApiError } from '../../lib/api'
import { Button } from '../Button'
import { Input } from '../Input'
import { useToast } from '../Toast'
import { dayCount, daysText, LEAVE_TYPES, todayText, weekdaysText, type LeaveType } from './leaveShared'

const MAX_REASON = 500
const END_BEFORE_START = 'End date must be on or after start date.'

export function ApplyLeaveForm({ onSent, onCancel }: { onSent: () => void; onCancel?: () => void }) {
  const toast = useToast()
  const teacher = useAuth().user?.role === 'MANAGER' // a teacher's own request is reviewed by an admin
  const [type, setType] = useState<LeaveType>('SICK')
  const [fromDate, setFromDate] = useState(todayText)
  const [toDate, setToDate] = useState(todayText)
  const [reason, setReason] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [sending, setSending] = useState(false)

  const total = dayCount(fromDate, toDate)

  // Same rule as the server: To must not be before From
  function checkDates(from: string, to: string) {
    setErrors((e) => {
      const next = { ...e }
      if (from && to && to < from) next.toDate = END_BEFORE_START
      else delete next.toDate
      return next
    })
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!fromDate || !toDate) return setErrors({ toDate: 'Pick both dates.' })
    if (toDate < fromDate) return setErrors({ toDate: END_BEFORE_START })
    setErrors({})
    setSending(true)
    try {
      await api('/leaves', 'POST', { type, fromDate, toDate, reason: reason.trim() || undefined })
      setReason('')
      toast.success('Leave request sent')
      onSent()
    } catch (err) {
      const fields = err instanceof ApiError ? err.fields : {}
      setErrors(fields) // keeps the user's input, shows the field error if the API names one
      toast.error(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setSending(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5 rounded-2xl border border-line bg-white shadow-card p-6 max-md:p-4">
      <h2 className="text-lg font-bold">New leave request</h2>

      {/* Segmented control: real radio buttons, so arrow keys work */}
      <fieldset>
        <legend className="mb-1.5 text-[13px] font-medium">Leave type</legend>
        <div className="grid grid-cols-4 gap-2 max-sm:grid-cols-2">
          {LEAVE_TYPES.map((t) => (
            <label key={t.value} className="relative">
              <input type="radio" name="leave-type" value={t.value} checked={type === t.value}
                onChange={() => setType(t.value)} className="peer sr-only" />
              <span className="flex h-10 cursor-pointer items-center justify-center rounded-[18px] border border-chip-line bg-white text-sm font-semibold text-primary-deep transition-colors hover:bg-primary-light
                peer-checked:border-primary peer-checked:bg-primary peer-checked:text-white
                peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus max-md:h-11">
                {t.short}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <Input label="From" type="date" value={fromDate} required
          onChange={(e) => { setFromDate(e.target.value); checkDates(e.target.value, toDate) }} />
        <Input label="To" type="date" value={toDate} min={fromDate} required error={errors.toDate}
          onChange={(e) => { setToDate(e.target.value); checkDates(fromDate, e.target.value) }} />
      </div>
      {/* Live total. Calendar days: the API has no per-person working days for this form yet. */}
      {total > 0 && (
        <p className="-mt-2 text-xs text-muted tabular-nums" aria-live="polite">
          Total: {daysText(total)} ({weekdaysText(fromDate, toDate)})
        </p>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="leave-reason" className="text-[13px] font-medium">Reason (optional)</label>
        <textarea id="leave-reason" rows={3} value={reason} maxLength={MAX_REASON} aria-describedby="leave-reason-count"
          onChange={(e) => setReason(e.target.value)} placeholder={teacher ? 'Why do you need leave?' : 'Tell your teacher why you need leave'}
          aria-invalid={!!errors.reason}
          className={`w-full resize-y rounded-lg border bg-white px-3 py-2.5 text-sm outline-none placeholder:text-faint focus:border-primary focus:ring-2 focus:ring-focus/50 ${errors.reason ? 'border-danger' : 'border-line'}`} />
        <div className="flex justify-between gap-3 text-xs">
          <span className="text-danger">{errors.reason}</span>
          <span id="leave-reason-count" className="text-muted tabular-nums">{reason.length} / {MAX_REASON}</span>
        </div>
      </div>

      <p className="text-xs text-muted">Goes to: {teacher ? 'the admins' : 'your class teacher(s) and admins'}.</p>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={sending} className="md:w-auto">
          {sending ? 'Sending…' : 'Submit request'}
        </Button>
        {onCancel && <Button type="button" variant="secondary" className="md:w-auto" onClick={onCancel}>Cancel</Button>}
      </div>
    </form>
  )
}
