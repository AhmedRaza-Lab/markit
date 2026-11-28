// First-login setup for a new admin (Figma screens 01 and 10). Two steps, then the dashboard.
// Step 1: pick the use case. Step 2: organization details + timing rules.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { api, ApiError, type User } from '../lib/api'
import { Button } from '../components/Button'
import { Input } from '../components/Input'
import { WorkingDays } from '../components/WorkingDays'

type OrgType = User['org']['type']

const TYPES: { value: OrgType; title: string; text: string; roles: string }[] = [
  { value: 'SCHOOL', title: 'School', text: 'Classes, sections & roll numbers. Teachers mark daily attendance.', roles: 'Admin · Teacher · Student' },
  { value: 'COLLEGE', title: 'College / University', text: 'Departments, semesters & lecture-wise attendance with QR check-in.', roles: 'Admin · Teacher · Student' },
  { value: 'OFFICE', title: 'Office / Company', text: 'Departments & employee IDs. Track check-in time, late arrivals and leaves.', roles: 'Admin · Manager · Employee' },
  { value: 'OTHER', title: 'Other / General', text: 'Gym, academy, training centre or event. Fully custom groups.', roles: 'Admin · Manager · Member' },
]

export default function Onboarding() {
  const { user, refresh } = useAuth()
  const navigate = useNavigate()

  const [step, setStep] = useState<1 | 2>(1)
  const [type, setType] = useState<OrgType | null>(null)
  const [name, setName] = useState(user?.org.name ?? '')
  const [department, setDepartment] = useState('')
  const [classes, setClasses] = useState<string[]>([])
  const [classInput, setClassInput] = useState('')
  const [dayStart, setDayStart] = useState('09:00')
  const [lateAfter, setLateAfter] = useState('15')
  const [days, setDays] = useState(['MON', 'TUE', 'WED', 'THU', 'FRI'])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)

  function addClass() {
    const value = classInput.trim()
    if (value && !classes.includes(value)) setClasses([...classes, value])
    setClassInput('')
  }

  async function finish() {
    setErrors({})
    setLoading(true)
    try {
      await api('/orgs/current/onboarding', 'POST', {
        type,
        name,
        department: department || undefined,
        classes,
        dayStart,
        lateAfterMinutes: Number(lateAfter),
        workingDays: days,
      })
      await refresh() // org.onboarded is now true
      navigate('/', { replace: true })
    } catch (err) {
      if (err instanceof ApiError) setErrors(Object.keys(err.fields).length ? err.fields : { form: err.message })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-[1100px] flex-col gap-10 px-6 py-10">
      <header className="flex items-center justify-between">
        <span className="text-xl font-bold">MarkIt</span>
        <span className="text-[13px] text-muted">Step {step} of 2</span>
      </header>

      {step === 1 ? (
        <section className="flex flex-col items-center gap-8">
          <div className="text-center">
            <h1 className="text-4xl font-bold">Where will you use MarkIt?</h1>
            <p className="mt-2 text-muted">Pick your organization type. You can change it later.</p>
          </div>
          <div className="grid w-full grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setType(t.value)}
                className={`flex cursor-pointer flex-col gap-3 rounded-2xl p-6 text-left ${
                  type === t.value ? 'border-2 border-primary bg-primary-light' : 'border border-line bg-white'
                }`}
              >
                <span className="text-lg font-semibold">{t.title}</span>
                <span className="text-sm text-muted">{t.text}</span>
                <span className="text-xs text-muted">{t.roles}</span>
              </button>
            ))}
          </div>
          <div className="w-full max-w-[200px]">
            <Button disabled={!type} onClick={() => setStep(2)}>
              Continue →
            </Button>
          </div>
        </section>
      ) : (
        <section className="mx-auto flex w-full max-w-[720px] flex-col gap-6">
          <div className="text-center">
            <h1 className="text-[32px] font-bold">Tell us about your organization</h1>
            <p className="mt-2 text-muted">These details set up your classes, timings and attendance rules.</p>
          </div>

          <div className="flex flex-col gap-5 rounded-xl border border-line bg-white p-6">
            <Input label="Organization name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
            <Input
              label="Department (optional, applied to the classes below)"
              placeholder="e.g. Computer Science"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
            />

            <div className="flex flex-col gap-2">
              <span className="text-[13px] font-medium">Classes / groups</span>
              <div className="flex flex-wrap gap-2">
                {classes.map((c) => (
                  <span key={c} className="flex items-center gap-1.5 rounded-full bg-primary-light px-3 py-1.5 text-[13px] font-medium text-primary">
                    {c}
                    <button type="button" aria-label={`Remove ${c}`} className="cursor-pointer" onClick={() => setClasses(classes.filter((x) => x !== c))}>
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={classInput}
                  onChange={(e) => setClassInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      addClass()
                    }
                  }}
                  placeholder="e.g. BSCS 5th – A, then press Enter"
                  className="w-full rounded-lg border border-line bg-white px-3 py-[11px] text-sm outline-none placeholder:text-faint focus:border-primary"
                />
                <button type="button" onClick={addClass} className="cursor-pointer rounded-lg border border-line px-4 text-sm font-semibold">
                  Add
                </button>
              </div>
            </div>

            <WorkingDays value={days} onChange={setDays} error={errors.workingDays} />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Day starts" type="time" value={dayStart} onChange={(e) => setDayStart(e.target.value)} error={errors.dayStart} />
              <Input
                label="Mark late after (minutes)"
                type="number"
                min={0}
                value={lateAfter}
                onChange={(e) => setLateAfter(e.target.value)}
                error={errors.lateAfterMinutes}
              />
            </div>
            {errors.type && <p className="text-xs text-danger">{errors.type}</p>}
            {errors.form && <p className="text-xs text-danger">{errors.form}</p>}
          </div>

          <div className="flex justify-between gap-3">
            <button type="button" onClick={() => setStep(1)} className="cursor-pointer rounded-lg border border-line bg-white px-[18px] py-[11px] text-sm font-semibold">
              Back
            </button>
            <div className="w-40">
              <Button loading={loading} onClick={finish}>
                Finish setup
              </Button>
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
