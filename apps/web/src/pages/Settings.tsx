// Settings page (admin, spec S19 / Figma 16). V1 tabs: Attendance rules, Custom timings, Classes, Roles.
// Discard / Save changes in the header belong to the Attendance rules form and only work when something changed.
// The other tabs save on their own (each row has its own buttons).
import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { api, ApiError } from '../lib/api'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { CustomTimings } from '../components/CustomTimings'
import { Groups } from '../components/Groups'
import { Input } from '../components/Input'
import { PageHeader } from '../components/PageHeader'
import { ErrorCard, Skeleton } from '../components/States'
import { Tabs } from '../components/Tabs'
import { useToast } from '../components/Toast'
import { WorkingDays } from '../components/WorkingDays'
import { RolesCard } from '../components/settings/RolesCard'

type Org = { dayStart: string; lateAfterMinutes: number; workingDays: string }
type Tab = 'rules' | 'timings' | 'classes' | 'roles'

const TYPE_LABEL = { SCHOOL: 'School', COLLEGE: 'College / University', OFFICE: 'Office / Company', OTHER: 'Other / General' }

// Times every 30 minutes, "00:00" to "23:30", for the "Day starts at" dropdown.
const HALF_HOURS = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`)
const LATE_MINUTES = [0, 5, 10, 15, 20, 30, 45, 60, 90, 120]

// Show "08:30" as "8:30 AM" (or the browser's own clock style).
const niceTime = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

// A row in the rules card: label + help on the left, the control on the right (Figma 16).
function Row({ label, help, children }: { label: string; help?: string; children: React.ReactNode }) {
  return (
    <div className="grid items-center gap-3 py-4 sm:grid-cols-[1fr_220px]">
      <div>
        <p className="text-sm font-medium">{label}</p>
        {help && <p className="text-xs text-muted">{help}</p>}
      </div>
      {children}
    </div>
  )
}

export default function Settings() {
  const { user } = useAuth()
  const toast = useToast()
  const [tab, setTab] = useState<Tab>('rules')
  const [saved, setSaved] = useState<Org | null>(null) // what the server has
  const [loadError, setLoadError] = useState('')
  const [dayStart, setDayStart] = useState('')
  const [lateAfter, setLateAfter] = useState('')
  const [days, setDays] = useState<string[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  // Put the saved values into the form fields (used on load and by "Discard").
  function fill(org: Org) {
    setSaved(org)
    setDayStart(org.dayStart)
    setLateAfter(String(org.lateAfterMinutes))
    setDays(org.workingDays.split(','))
    setErrors({})
  }

  function load() {
    setLoadError('')
    api<{ org: Org }>('/orgs/current')
      .then((r) => fill(r.org))
      .catch((err) => setLoadError(err instanceof ApiError ? err.message : 'Something went wrong'))
  }
  useEffect(load, [])

  // Something changed compared with what the server has?
  const changed =
    !!saved &&
    (dayStart !== saved.dayStart ||
      lateAfter !== String(saved.lateAfterMinutes) ||
      [...days].sort().join() !== saved.workingDays.split(',').sort().join())

  // Closing or reloading the tab with unsaved changes asks first (the browser shows its own question).
  useEffect(() => {
    if (!changed) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [changed])

  async function save() {
    if (days.length === 0) {
      setErrors({ workingDays: 'Pick at least one working day.' })
      return
    }
    setErrors({})
    setSaving(true)
    try {
      const r = await api<{ org: Org }>('/orgs/current', 'PATCH', {
        dayStart,
        lateAfterMinutes: Number(lateAfter),
        workingDays: days,
      })
      fill(r.org)
      toast.success('Settings saved')
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fields)
        toast.error(err.message)
      }
    } finally {
      setSaving(false)
    }
  }

  // Keep a saved value in the list even if it is not one of the usual choices (e.g. 08:15 or 25 minutes).
  const timeOptions = (dayStart && !HALF_HOURS.includes(dayStart) ? [...HALF_HOURS, dayStart].sort() : HALF_HOURS).map((t) => ({
    value: t,
    label: niceTime(t),
  }))
  const lateOptions = (lateAfter !== '' && !LATE_MINUTES.includes(Number(lateAfter))
    ? [...LATE_MINUTES, Number(lateAfter)].sort((a, b) => a - b)
    : LATE_MINUTES
  ).map((m) => ({ value: String(m), label: m === 0 ? 'On time only (0 minutes)' : `${m} minutes` }))

  const subtitle = user ? [`${user.org.name} · ${TYPE_LABEL[user.org.type]}`] : []
  const classesLabel = user?.org.type === 'OFFICE' || user?.org.type === 'OTHER' ? 'Groups' : 'Classes'

  return (
    <div className="max-w-[880px]">
      <PageHeader
        title="Settings"
        subtitle={subtitle}
        actions={
          <>
            <Button variant="secondary" block={false} disabled={!changed || saving} onClick={() => saved && fill(saved)}>
              Discard
            </Button>
            <Button block={false} disabled={!changed} loading={saving} onClick={save}>
              {saving ? 'Saving…' : 'Save changes'}
            </Button>
          </>
        }
      />

      <div className="mb-6">
        <Tabs<Tab>
          label="Settings sections"
          value={tab}
          onChange={setTab}
          items={[
            { value: 'rules', label: 'Attendance rules' },
            { value: 'timings', label: 'Custom timings' },
            { value: 'classes', label: classesLabel },
            { value: 'roles', label: 'Roles' },
          ]}
        />
      </div>

      {tab === 'rules' &&
        (loadError ? (
          <ErrorCard title="Couldn't load settings" reason={loadError} onRetry={load} />
        ) : !saved ? (
          <div role="status" aria-label="Loading" className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-6">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-2/3" />
          </div>
        ) : (
          <Card title="Attendance rules" subtitle="When people count as present or late" icon="clock">
            <div className="divide-y divide-line border-t border-line">
              <Row label="Day starts at" help="Lateness is counted from this time.">
                <Input label="Day starts at" className="[&>label]:sr-only" value={dayStart} options={timeOptions} onChange={(e) => setDayStart(e.target.value)} error={errors.dayStart} />
              </Row>
              <Row label="Mark late after" help="Arriving after this counts as Late.">
                <Input
                  label="Mark late after"
                  className="[&>label]:sr-only"
                  value={lateAfter}
                  options={lateOptions}
                  onChange={(e) => setLateAfter(e.target.value)}
                  error={errors.lateAfterMinutes}
                />
              </Row>
              <div className="py-4">
                <WorkingDays value={days} onChange={setDays} error={errors.workingDays} />
              </div>
            </div>
            <p className="mt-2 text-xs text-muted">Custom timings can change these rules for single people.</p>
          </Card>
        ))}

      {tab === 'timings' && <CustomTimings />}
      {tab === 'classes' && <Groups />}
      {tab === 'roles' && user && <RolesCard orgType={user.org.type} />}
    </div>
  )
}
