// First-login setup for a new admin (spec S2 + S3, Figma 01 and 10). Two steps, then the dashboard.
// Step 1: pick the use case (radio cards). Step 2: organization name, classes and timing rules,
// with a "Your setup" card that shows the labels the chosen type gives.
import { DsIcon } from '../components/ds/icons'
import { useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { api, ApiError, type User } from '../lib/api'
import { roleLabels } from '../lib/labels'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { Icon } from '../components/Icon'
import { Input } from '../components/Input'
import { useToast } from '../components/Toast'
import { WorkingDays } from '../components/WorkingDays'

type OrgType = User['org']['type']

// Line icons for the four cards (same style as components/Icon: 20 px box, 1.67 stroke).
const TYPE_ICONS: Record<OrgType, string> = {
  SCHOOL: 'M3 17.5h14M4.5 17.5V8.3L10 4.2l5.5 4.1v9.2M8.3 17.5v-4.2h3.4v4.2M10 9.6v.01',
  COLLEGE: 'M18.3 7.5 10 3.3 1.7 7.5 10 11.7l8.3-4.2ZM5 9.2v4.1c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5V9.2M18.3 7.5v5',
  OFFICE: 'M3.3 17.5h13.4M4.2 17.5V3.3h7.5v14.2M11.7 7.5h4.1v10M6.7 6.7h2.5M6.7 10h2.5M6.7 13.3h2.5',
  OTHER:
    'M13.3 17.5v-1.7a3.3 3.3 0 0 0-3.3-3.3H5a3.3 3.3 0 0 0-3.3 3.3v1.7M7.5 9.2a3.3 3.3 0 1 0 0-6.7 3.3 3.3 0 0 0 0 6.7ZM18.3 17.5v-1.7a3.3 3.3 0 0 0-2.5-3.2M13.3 2.6a3.3 3.3 0 0 1 0 6.5',
}

const TYPES: { value: OrgType; title: string; short: string; text: string }[] = [
  { value: 'SCHOOL', title: 'School', short: 'School', text: 'Classes, sections and roll numbers. Teachers mark daily attendance.' },
  { value: 'COLLEGE', title: 'College / University', short: 'College', text: 'Departments, semesters and lecture-wise attendance with QR check-in.' },
  { value: 'OFFICE', title: 'Office / Company', short: 'Office', text: 'Departments and employee IDs. Track check-in time, late arrivals and leave.' },
  { value: 'OTHER', title: 'Other / General', short: 'Other', text: 'Gym, academy, training centre or event. Fully custom groups.' },
]

// Times every 30 minutes for "Day starts", and the late-after choices from the spec.
const HALF_HOURS = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`)
const niceTime = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}
const LATE_CHOICES = [5, 10, 15, 20, 30, 45, 60]

// "Classes" for schools and colleges, "Groups" for offices and others.
const groupWord = (type: OrgType) => (type === 'SCHOOL' || type === 'COLLEGE' ? 'Classes' : 'Groups')

// The top bar: logo and the 2-step stepper.
function TopBar({ step }: { step: 1 | 2 }) {
  return (
    <header className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-2.5">
        <span className="grid size-9 place-items-center rounded-[10px] bg-primary text-white">
          <DsIcon name="check" stroke={3} />
        </span>
        <span className="text-[22px] font-extrabold tracking-[-0.02em]">MarkIt</span>
      </div>
      <ol className="flex items-center gap-3 text-[13px]" aria-label="Setup steps">
        <li className="flex items-center gap-2 font-semibold" aria-current={step === 1 ? 'step' : undefined}>
          <span className={`grid size-6 place-items-center rounded-full text-xs text-white ${step === 1 ? 'bg-primary' : 'bg-primary-deep'}`}>
            {step === 1 ? '1' : <Icon name="check" className="size-3.5" />}
          </span>
          Use case
        </li>
        <li aria-hidden className={`h-px w-10 ${step === 2 ? 'bg-primary' : 'bg-line-strong'}`} />
        <li className={`flex items-center gap-2 ${step === 2 ? 'font-semibold' : 'text-muted'}`} aria-current={step === 2 ? 'step' : undefined}>
          <span className={`grid size-6 place-items-center rounded-full text-xs ${step === 2 ? 'bg-primary text-white' : 'border border-line-strong'}`}>2</span>
          Organization
        </li>
      </ol>
      <span className="hidden w-[100px] sm:block" aria-hidden />
    </header>
  )
}

export default function Onboarding() {
  const { user, refresh } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const cards = useRef<(HTMLButtonElement | null)[]>([])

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

  const picked = TYPES.find((t) => t.value === type)
  const labels = type ? roleLabels(type) : null

  // Radio group keys: arrows move to the next/previous card and select it (spec S2 accessibility).
  function onCardKey(e: KeyboardEvent, i: number) {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = (i + step + TYPES.length) % TYPES.length
    setType(TYPES[next]!.value)
    cards.current[next]?.focus()
  }

  function addClass() {
    const value = classInput.trim()
    if (!value) return
    if (classes.includes(value)) {
      setErrors({ ...errors, classes: `${value} is already in the list.` })
      return
    }
    setClasses([...classes, value])
    setClassInput('')
    setErrors({ ...errors, classes: '' })
  }

  // The same rules as the spec, checked before sending.
  function check() {
    const found: Record<string, string> = {}
    const n = name.trim()
    if (n.length < 2 || n.length > 80) found.name = 'Enter the organization name (2 to 80 characters).'
    if (classes.length === 0) found.classes = groupWord(type!) === 'Classes' ? 'Add at least one class.' : 'Add at least one group.'
    if (days.length === 0) found.workingDays = 'Pick at least one working day.'
    return found
  }

  async function finish() {
    const found = check()
    setErrors(found)
    if (Object.keys(found).length) return

    setLoading(true)
    try {
      await api('/orgs/current/onboarding', 'POST', {
        type,
        name: name.trim(),
        department: department.trim() || undefined,
        classes,
        dayStart,
        lateAfterMinutes: Number(lateAfter),
        workingDays: days,
      })
      await refresh() // org.onboarded is now true
      toast.success('MarkIt is ready. Add your members next.')
      navigate('/', { replace: true })
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 409) {
          // Setup was already finished (e.g. in another tab): just go to the dashboard.
          toast.info('Setup was already finished')
          await refresh()
          navigate('/', { replace: true })
          return
        }
        setErrors(Object.keys(err.fields).length ? err.fields : { form: err.message })
        toast.error(err.message)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-[1200px] flex-col gap-10 px-10 pt-8 max-md:px-4">
      <TopBar step={step} />

      {step === 1 ? (
        <section className="flex flex-1 flex-col items-center gap-8">
          <div className="text-center">
            <h1 className="text-4xl font-extrabold tracking-[-0.02em] max-md:text-[28px]">Where will you use MarkIt?</h1>
            <p className="mt-2 text-muted">Pick your organization type. It sets the right roles and labels.</p>
          </div>
          <div role="radiogroup" aria-label="Organization type" className="grid w-full grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {TYPES.map((t, i) => {
              const on = type === t.value
              const chips = roleLabels(t.value)
              return (
                <button
                  key={t.value}
                  ref={(el) => {
                    cards.current[i] = el
                  }}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  tabIndex={on || (!type && i === 0) ? 0 : -1}
                  onClick={() => setType(t.value)}
                  onKeyDown={(e) => onCardKey(e, i)}
                  className={`relative flex cursor-pointer flex-col gap-3 rounded-2xl border p-6 text-left transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus ${
                    on ? 'border-primary bg-primary-subtle shadow-[inset_0_0_0_1px_var(--color-primary)]' : 'border-line bg-white hover:border-line-strong'
                  }`}
                >
                  <span className="flex items-start justify-between">
                    <span className={`grid size-10 place-items-center rounded-lg ${on ? 'bg-primary text-white' : 'bg-primary-subtle text-primary'}`}>
                      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.67" strokeLinecap="round" strokeLinejoin="round" className="size-5" aria-hidden>
                        <path d={TYPE_ICONS[t.value]} />
                      </svg>
                    </span>
                    <span
                      aria-hidden
                      className={`grid size-5 place-items-center rounded-full ${on ? 'bg-primary text-white' : 'border border-line-strong bg-white'}`}
                    >
                      {on && <Icon name="check" className="size-3.5" />}
                    </span>
                  </span>
                  <span className="text-lg font-semibold">{t.title}</span>
                  <span className="text-sm text-muted">{t.text}</span>
                  <span className="mt-auto flex flex-wrap gap-1.5 pt-1">
                    {[chips.ADMIN.one, chips.MANAGER.one, chips.MEMBER.one].map((c) => (
                      <span key={c} className={`rounded-full px-2.5 py-0.5 text-xs font-medium text-muted ${on ? 'bg-white' : 'bg-surface-muted'}`}>
                        {c}
                      </span>
                    ))}
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      ) : (
        <section className="flex flex-1 flex-col gap-8">
          <div className="text-center">
            <h1 className="text-[32px] font-bold tracking-[-0.02em] max-md:text-[26px]">
              Tell us about your {picked && picked.value !== 'OTHER' ? picked.short.toLowerCase() : 'organization'}
            </h1>
            <p className="mt-2 text-muted">These details set up your {groupWord(type!).toLowerCase()}, timings and attendance rules.</p>
          </div>

          <div className="grid items-start gap-6 lg:grid-cols-[1fr_340px]">
            <Card>
              <div className="flex flex-col gap-5">
                <Input label="Organization name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name || undefined} autoFocus />
                <Input
                  label="Department (optional)"
                  hint={`Applied to every ${groupWord(type!) === 'Classes' ? 'class' : 'group'} below. You can add more departments later in Settings.`}
                  placeholder="e.g. Computer Science"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  error={errors.department}
                />

                <div className="flex flex-col gap-2">
                  <label htmlFor="class-input" className="text-[13px] font-medium">
                    {groupWord(type!)}
                  </label>
                  {classes.length > 0 && (
                    <ul className="flex flex-wrap gap-2">
                      {classes.map((c) => (
                        <li key={c} className="flex items-center gap-1 rounded-full bg-primary-subtle py-1 pr-1 pl-3 text-[13px] font-medium text-primary-dark">
                          {c}
                          <button
                            type="button"
                            aria-label={`Remove ${c}`}
                            className="grid size-6 cursor-pointer place-items-center rounded-full hover:bg-primary-light focus-visible:outline-3 focus-visible:outline-focus"
                            onClick={() => setClasses(classes.filter((x) => x !== c))}
                          >
                            <Icon name="x" className="size-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="flex gap-2">
                    <input
                      id="class-input"
                      value={classInput}
                      onChange={(e) => setClassInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          addClass()
                        }
                      }}
                      aria-invalid={!!errors.classes}
                      aria-describedby={errors.classes ? 'class-error' : 'class-hint'}
                      placeholder="e.g. BSCS 5th – A"
                      className={`h-10 w-full rounded-lg border bg-white px-3 text-sm outline-none placeholder:text-faint focus:border-primary focus:ring-2 focus:ring-primary/25 max-md:h-11 ${
                        errors.classes ? 'border-danger' : 'border-line-strong'
                      }`}
                    />
                    <Button variant="secondary" block={false} onClick={addClass}>
                      <Icon name="plus" className="size-4" /> Add
                    </Button>
                  </div>
                  {errors.classes ? (
                    <p id="class-error" className="flex items-center gap-1.5 text-xs text-danger">
                      <Icon name="alert" className="size-3.5 shrink-0" />
                      {errors.classes}
                    </p>
                  ) : (
                    <p id="class-hint" className="text-xs text-muted">
                      Type a name and press Enter. Add at least one.
                    </p>
                  )}
                </div>

                <WorkingDays value={days} onChange={setDays} error={errors.workingDays} />

                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Day starts"
                    value={dayStart}
                    options={HALF_HOURS.map((t) => ({ value: t, label: niceTime(t) }))}
                    onChange={(e) => setDayStart(e.target.value)}
                    error={errors.dayStart}
                  />
                  <Input
                    label="Mark late after"
                    value={lateAfter}
                    options={LATE_CHOICES.map((m) => ({ value: String(m), label: `${m} minutes` }))}
                    onChange={(e) => setLateAfter(e.target.value)}
                    error={errors.lateAfterMinutes}
                  />
                </div>
                {errors.type && <p className="text-xs text-danger">{errors.type}</p>}
                {errors.form && (
                  <p role="alert" className="text-xs text-danger">
                    {errors.form}
                  </p>
                )}
              </div>
            </Card>

            {/* Summary of what the chosen type sets up (labels only; nothing here is saved separately). */}
            {labels && picked && (
              <Card title="Your setup" subtitle={`Based on "${picked.title}"`}>
                <dl className="divide-y divide-line border-t border-line text-sm">
                  {[
                    ['Members are called', labels.MEMBER.many],
                    ['Managers are called', labels.MANAGER.many],
                    ['Groups are called', groupWord(type!)],
                    ['Check-in methods', 'QR code and ID'],
                  ].map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between gap-3 py-3">
                      <dt className="text-muted">{k}</dt>
                      <dd className="font-semibold">{v}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-4 flex gap-2 rounded-lg bg-primary-subtle p-3 text-xs text-primary-dark">
                  <Icon name="info" className="size-4 shrink-0" />
                  You can change the timing rules any time in Settings.
                </p>
              </Card>
            )}
          </div>
        </section>
      )}

      {/* Footer sticks to the bottom: a live summary on step 1, then Back and the next action. */}
      <footer className="sticky bottom-0 -mx-10 flex flex-wrap items-center justify-between gap-4 border-t border-line bg-canvas px-10 py-5 max-md:-mx-4 max-md:px-4">
        <p className="text-[13px] text-muted" aria-live="polite">
          {step === 1
            ? labels && picked
              ? `You picked ${picked.short}. Labels will show ${labels.MEMBER.many}, ${labels.MANAGER.many} and ${groupWord(picked.value)}.`
              : 'Pick a type to continue.'
            : 'Step 2 of 2'}
        </p>
        <div className="flex gap-3">
          <Button variant="secondary" block={false} disabled={step === 1 || loading} onClick={() => setStep(1)}>
            Back
          </Button>
          {step === 1 ? (
            <Button block={false} disabled={!type} onClick={() => setStep(2)}>
              Continue <Icon name="chevronRight" className="size-4" />
            </Button>
          ) : (
            <Button block={false} loading={loading} onClick={finish}>
              {loading ? 'Setting up…' : 'Finish setup'}
            </Button>
          )}
        </div>
      </footer>
    </div>
  )
}
