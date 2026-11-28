// Settings page (admin). V1 has one card: Attendance rules (day start, late after, working days).
// Below it: the Custom timings card (per-person overrides).
import { useEffect, useState } from 'react'
import { api, ApiError } from '../lib/api'
import { Button } from '../components/Button'
import { CustomTimings } from '../components/CustomTimings'
import { Groups } from '../components/Groups'
import { Input } from '../components/Input'
import { WorkingDays } from '../components/WorkingDays'

type Org = { dayStart: string; lateAfterMinutes: number; workingDays: string }

export default function Settings() {
  const [saved, setSaved] = useState<Org | null>(null) // what the server has
  const [dayStart, setDayStart] = useState('')
  const [lateAfter, setLateAfter] = useState('')
  const [days, setDays] = useState<string[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  // Put the saved values into the form fields (used on load and by "Discard").
  function fill(org: Org) {
    setSaved(org)
    setDayStart(org.dayStart)
    setLateAfter(String(org.lateAfterMinutes))
    setDays(org.workingDays.split(','))
  }

  useEffect(() => {
    api<{ org: Org }>('/orgs/current').then((r) => fill(r.org))
  }, [])

  async function save() {
    setErrors({})
    setMessage('')
    setLoading(true)
    try {
      const r = await api<{ org: Org }>('/orgs/current', 'PATCH', {
        dayStart,
        lateAfterMinutes: Number(lateAfter),
        workingDays: days,
      })
      fill(r.org)
      setMessage('Saved')
    } catch (err) {
      if (err instanceof ApiError) setErrors(Object.keys(err.fields).length ? err.fields : { form: err.message })
    } finally {
      setLoading(false)
    }
  }

  if (!saved) return null

  return (
    <div className="max-w-[720px]">
      <h1 className="text-[28px] font-bold">Settings</h1>

      <div className="mt-6 flex flex-col gap-5 rounded-xl border border-line bg-white p-6">
        <div>
          <h2 className="text-lg font-semibold">Attendance rules</h2>
          <p className="text-sm text-muted">When people count as present or late. Custom timings can override this per person.</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Day starts at" type="time" value={dayStart} onChange={(e) => setDayStart(e.target.value)} error={errors.dayStart} />
          <Input
            label="Mark late after (minutes)"
            type="number"
            min={0}
            value={lateAfter}
            onChange={(e) => setLateAfter(e.target.value)}
            error={errors.lateAfterMinutes}
          />
        </div>
        <WorkingDays value={days} onChange={setDays} error={errors.workingDays} />

        {errors.form && <p className="text-xs text-danger">{errors.form}</p>}
        <div className="flex items-center justify-end gap-3">
          {message && <span className="text-sm text-muted">{message}</span>}
          <button type="button" onClick={() => fill(saved)} className="cursor-pointer rounded-lg border border-line bg-white px-[18px] py-[11px] text-sm font-semibold">
            Discard
          </button>
          <div className="w-40">
            <Button loading={loading} onClick={save}>
              Save changes
            </Button>
          </div>
        </div>
      </div>

      <CustomTimings />
      <Groups />
    </div>
  )
}
