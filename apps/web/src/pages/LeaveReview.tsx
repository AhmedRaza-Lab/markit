// Admin / teacher: review leave requests (a teacher only sees members of their own classes; the server decides).
import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { StatusBadge, type AnyStatus } from '../components/StatusBadge'
import { dateText } from './MyLeaves'

type Leave = {
  id: number
  type: string
  fromDate: string
  toDate: string
  reason: string | null
  status: AnyStatus
  user: { name: string; code: string | null }
  reviewedBy: { name: string } | null
}

const TABS = ['PENDING', 'APPROVED', 'REJECTED'] as const

export default function LeaveReview() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('PENDING')
  const [leaves, setLeaves] = useState<Leave[] | null>(null)
  const [error, setError] = useState('')

  const load = () => api<{ leaves: Leave[] }>(`/leaves?status=${tab}`).then((r) => setLeaves(r.leaves))
  useEffect(() => {
    load()
  }, [tab])

  async function decide(id: number, action: 'approve' | 'reject') {
    setError('')
    try {
      await api(`/leaves/${id}/${action}`, 'POST')
      await load()
      window.dispatchEvent(new Event('leaves-changed')) // tells the sidebar badge to refresh
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <h1 className="text-[28px] font-bold">Leave requests</h1>

      <div className="flex gap-2">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`cursor-pointer rounded-lg px-4 py-2 text-sm font-medium ${tab === t ? 'bg-primary-light text-primary' : 'bg-white text-muted hover:bg-canvas'}`}
          >
            {t.charAt(0) + t.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-danger">{error}</p>}

      <div className="rounded-xl border border-line bg-white p-6">
        {leaves?.length === 0 && <p className="text-sm text-muted">Nothing here.</p>}
        {leaves?.map((l) => (
          <div key={l.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-3 first:border-0 first:pt-0">
            <div>
              <div className="text-sm font-medium">
                {l.user.name} <span className="font-normal text-muted">{l.user.code}</span>
              </div>
              <div className="text-xs text-muted">
                {l.type.charAt(0) + l.type.slice(1).toLowerCase()} · {dateText(l.fromDate)}
                {l.toDate !== l.fromDate && ` – ${dateText(l.toDate)}`}
                {l.reason && ` · ${l.reason}`}
              </div>
            </div>
            {l.status === 'PENDING' ? (
              <div className="flex gap-2">
                <button onClick={() => decide(l.id, 'reject')} className="cursor-pointer rounded-lg border border-line px-3 py-1.5 text-sm font-semibold">
                  Reject
                </button>
                <button onClick={() => decide(l.id, 'approve')} className="cursor-pointer rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-white hover:bg-primary-dark">
                  Approve
                </button>
              </div>
            ) : (
              <StatusBadge status={l.status} />
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
