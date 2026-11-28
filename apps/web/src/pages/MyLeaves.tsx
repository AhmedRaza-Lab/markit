// Member: apply for leave (type, dates, reason) and see my requests with their status.
// File attachments are not part of V1.
import { useEffect, useState } from 'react'
import { api, ApiError } from '../lib/api'
import { Button } from '../components/Button'
import { Input } from '../components/Input'
import { StatusBadge, type AnyStatus } from '../components/StatusBadge'

type Leave = { id: number; type: string; fromDate: string; toDate: string; reason: string | null; status: AnyStatus; reviewedBy: { name: string } | null }

const TYPES = [
  { value: 'SICK', label: 'Sick leave' },
  { value: 'CASUAL', label: 'Casual leave' },
  { value: 'ANNUAL', label: 'Annual leave' },
  { value: 'OTHER', label: 'Other' },
]

export const dateText = (iso: string) => new Date(iso.slice(0, 10) + 'T00:00').toLocaleDateString([], { day: 'numeric', month: 'short' })

export default function MyLeaves() {
  const today = new Date().toLocaleDateString('en-CA') // 2026-11-25
  const [type, setType] = useState('SICK')
  const [fromDate, setFromDate] = useState(today)
  const [toDate, setToDate] = useState(today)
  const [reason, setReason] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [sending, setSending] = useState(false)
  const [leaves, setLeaves] = useState<Leave[]>([])

  const load = () => api<{ leaves: Leave[] }>('/leaves?mine=1').then((r) => setLeaves(r.leaves))
  useEffect(() => {
    load()
  }, [])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setErrors({})
    setSending(true)
    try {
      await api('/leaves', 'POST', { type, fromDate, toDate, reason: reason || undefined })
      setReason('')
      await load()
    } catch (err) {
      setErrors(err instanceof ApiError ? { ...err.fields, form: err.message } : { form: 'Something went wrong' })
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="grid max-w-4xl gap-6 lg:grid-cols-[360px_1fr]">
      <form onSubmit={submit} className="flex flex-col gap-4 self-start rounded-xl border border-line bg-white p-6">
        <h1 className="text-xl font-bold">Apply for leave</h1>
        <Input label="Type" value={type} onChange={(e) => setType(e.target.value)} options={TYPES} />
        <Input label="From" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
        <Input label="To" type="date" value={toDate} min={fromDate} onChange={(e) => setToDate(e.target.value)} error={errors.toDate} />
        <Input label="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
        {errors.form && !errors.toDate && <p className="text-sm text-danger">{errors.form}</p>}
        <Button type="submit" loading={sending}>
          Send request
        </Button>
      </form>

      <div className="flex flex-col gap-3 self-start rounded-xl border border-line bg-white p-6">
        <h2 className="text-base font-semibold">My requests</h2>
        {leaves.length === 0 && <p className="text-sm text-muted">No requests yet.</p>}
        {leaves.map((l) => (
          <div key={l.id} className="flex items-center justify-between gap-3 border-t border-line pt-3 first:border-0 first:pt-0">
            <div>
              <div className="text-sm font-medium">
                {TYPES.find((t) => t.value === l.type)?.label} · {dateText(l.fromDate)}
                {l.toDate !== l.fromDate && ` – ${dateText(l.toDate)}`}
              </div>
              {l.reason && <div className="text-xs text-muted">{l.reason}</div>}
            </div>
            <StatusBadge status={l.status} />
          </div>
        ))}
      </div>
    </div>
  )
}
