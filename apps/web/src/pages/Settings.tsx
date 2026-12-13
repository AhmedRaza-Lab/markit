// Settings (admin, plan D8): organization-level things only. Class timings, class lists and custom timings moved to
// Classes → a class. 2026-12-13 pass: a side menu where each section says what it is for (chips on phones),
// and an Organization page that leads with the organization itself. The section is in the URL.
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getOrg, updateOrg } from '../api/endpoints/org'
import { useAuth } from '../auth/AuthContext'
import { ApiError } from '../lib/api'
import { useApi } from '../lib/useApi'
import { AuditTab } from '../components/settings/AuditTab'
import { Button } from '../components/Button'
import { DemoDataChip } from '../components/DemoDataChip'
import { DepartmentsTab } from '../components/settings/DepartmentsTab'
import { DevicesTab } from '../components/settings/DevicesTab'
import { SelectField, TextField } from '../components/form'
import { PageHeader } from '../components/PageHeader'
import { ErrorCard, Skeleton } from '../components/States'
import { Tabs } from '../components/Tabs'
import { TimingPanel } from '../components/timing/TimingPanel'
import { useToast } from '../components/Toast'
import { RolesCard } from '../components/settings/RolesCard'
import { useEffect, useState } from 'react'
import { DsIcon, type DsIconName } from '../components/ds/icons'
import { initials } from '../components/Avatar'

type Tab = 'organization' | 'timing' | 'departments' | 'devices' | 'roles' | 'audit'
const TYPE_LABEL = { SCHOOL: 'School', COLLEGE: 'College / University', OFFICE: 'Office / Company', OTHER: 'Other / General' }
const ZONES = ['Asia/Karachi', 'Asia/Dubai', 'Asia/Riyadh', 'Europe/London', 'America/New_York', 'UTC']

const SECTIONS: { value: Tab; label: string; help: string; icon: DsIconName }[] = [
  { value: 'organization', label: 'Organization', help: 'Name, type and time zone', icon: 'dashboard' },
  { value: 'timing', label: 'Default timing', help: 'When a class opens, late and closes', icon: 'calendar' },
  { value: 'departments', label: 'Departments', help: 'Group classes, set their timing', icon: 'classes' },
  { value: 'devices', label: 'Devices', help: 'Kiosks and scanners', icon: 'today' },
  { value: 'roles', label: 'Roles', help: 'Who can do what', icon: 'teachers' },
  { value: 'audit', label: 'Audit log', help: 'Every change, who and when', icon: 'reports' },
]

export default function Settings() {
  const { tab: raw = 'organization' } = useParams()
  const tab = (SECTIONS.some((x) => x.value === raw) ? raw : 'organization') as Tab
  const navigate = useNavigate()
  const { user } = useAuth()
  const cur = SECTIONS.find((x) => x.value === tab)!
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Settings" subtitle={['Settings for the whole organization. Class timing lives in Classes → a class → Timing.']} actions={<DemoDataChip />} />
      {/* Phones: the sections as chips */}
      <div className="lg:hidden"><Tabs style="pill" label="Settings sections" value={tab} onChange={(t) => navigate(`/settings/${t}`, { replace: true })} items={SECTIONS.map(({ value, label }) => ({ value, label }))} /></div>
      <div className="grid items-start gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <nav aria-label="Settings sections" className="sticky top-6 flex flex-col gap-1 max-lg:hidden">
          {SECTIONS.map((x) => {
            const on = x.value === tab
            return (
              <Link key={x.value} to={`/settings/${x.value}`} replace aria-current={on ? 'page' : undefined}
                className={`flex items-start gap-3 rounded-panel px-3 py-2.5 transition-colors ${on ? 'border border-accent-line bg-white shadow-card' : 'border border-transparent hover:bg-white/70'}`}>
                <span className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg ${on ? 'bg-accent-soft text-accent-ink' : 'bg-white text-muted ring-1 ring-line ring-inset'}`}><DsIcon name={x.icon} className="size-[18px]" /></span>
                <span className="min-w-0">
                  <span className={`block text-sm ${on ? 'font-bold' : 'font-semibold'}`}>{x.label}</span>
                  <span className="block text-xs leading-snug text-muted">{x.help}</span>
                </span>
              </Link>
            )
          })}
        </nav>
        <section role="tabpanel" aria-label={cur.label} className="flex min-w-0 flex-col gap-4">
          {tab !== 'organization' && (
            <header>
              <h2 className="text-xl font-bold">{cur.label}</h2>
              <p className="text-sm text-muted">{cur.help}.</p>
            </header>
          )}
          {tab === 'organization' && <OrgTab />}
          {tab === 'timing' && <div className="rounded-card border border-line bg-white p-6 shadow-card max-md:p-4"><TimingPanel scope="ORG" scopeId={1} title="Organization default timing" /><p className="mt-4 text-label text-muted">A department or class can override any of these. Students with a custom timing keep their own.</p></div>}
          {tab === 'departments' && <DepartmentsTab />}
          {tab === 'devices' && <DevicesTab />}
          {tab === 'roles' && user && <RolesCard orgType={user.org.type} />}
          {tab === 'audit' && <AuditTab />}
        </section>
      </div>
    </div>
  )
}

// The clock in the organization's time zone, so the admin can check the zone is right at a glance.
function useZoneClock(zone: string) {
  const fmt = () => { try { return new Date().toLocaleString([], { timeZone: zone, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }) } catch { return '' } }
  const [now, setNow] = useState(fmt)
  useEffect(() => { setNow(fmt()); const id = setInterval(() => setNow(fmt()), 30_000); return () => clearInterval(id) }, [zone]) // eslint-disable-line react-hooks/exhaustive-deps
  return now
}

function OrgTab() {
  const { user, refresh } = useAuth()
  const toast = useToast()
  const { data, error, reload } = useApi(getOrg, [])
  const [f, setF] = useState<{ name: string; timezone: string } | null>(null)
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const zone = f?.timezone ?? data?.timezone ?? 'UTC'
  const clock = useZoneClock(zone)
  if (error) return <ErrorCard title="Couldn't load the organization" reason={error.message} onRetry={reload} />
  if (!data) return <Skeleton className="h-64 rounded-card" />
  const cur = f ?? { name: data.name, timezone: data.timezone }
  const dirty = cur.name !== data.name || cur.timezone !== data.timezone
  const typeLabel = TYPE_LABEL[data.type] ?? user?.org.type ?? ''
  async function save() {
    setBusy(true)
    try { await updateOrg(cur); toast.success('Organization saved'); setF(null); reload(); await refresh() /* the sidebar shows the new name */ } catch (e) { if (e instanceof ApiError) setErr(e.fields); else toast.error((e as Error).message) } finally { setBusy(false) }
  }
  return (
    <div className="flex flex-col gap-4">
      {/* Who this is: the organization as people will see it */}
      <section aria-label="Organization" className="bg-hero-gradient flex flex-wrap items-center gap-5 rounded-hero p-6 text-white shadow-hero max-sm:p-5">
        <span aria-hidden className="grid size-16 shrink-0 place-items-center rounded-card bg-white text-2xl font-display font-semibold text-primary-deep">{initials(cur.name || data.name)}</span>
        <div className="min-w-0 flex-1 basis-56">
          <p className="text-[26px] leading-tight font-display font-semibold tracking-[-0.02em] break-words">{cur.name || data.name}</p>
          <p className="mt-1 text-sm text-on-hero">{typeLabel}</p>
        </div>
        <div className="rounded-panel bg-white/12 px-4 py-3 text-right max-sm:w-full max-sm:text-left">
          <p className="text-xs text-on-hero">Local time · {zone}</p>
          <p className="text-lg font-bold tabular-nums">{clock}</p>
        </div>
      </section>

      <section className="rounded-card border border-line bg-white p-6 shadow-card max-md:p-4">
        <h2 className="text-lg font-bold">Details</h2>
        <p className="text-sm text-muted">The name shows in the menu, on ID cards and on reports.</p>
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <TextField label="Organization name" value={cur.name} onChange={(e) => setF({ ...cur, name: e.target.value })} error={err.name} />
          <SelectField label="Time zone" value={cur.timezone} onChange={(v) => setF({ ...cur, timezone: v })} options={ZONES.map((z) => ({ value: z, label: z }))} hint="Decides what “today” means for every class." />
          {/* Read-only facts are shown as text, not as a box that looks editable */}
          <div className="flex flex-col gap-1 md:col-span-2">
            <span className="text-label font-medium">Type</span>
            <p className="text-sm font-semibold">{typeLabel}</p>
            <p className="text-xs text-muted">Chosen at setup. It sets the words people see, like Student and Teacher.</p>
          </div>
        </div>
      </section>

      {/* Appears only when something changed, and stays in view */}
      {dirty && (
        <div role="region" aria-label="Unsaved changes" className="sticky bottom-4 z-20 flex flex-wrap items-center gap-3 rounded-card border border-accent-line bg-white px-5 py-3 shadow-[var(--shadow-overlay)]">
          <span className="text-sm font-semibold">You have unsaved changes</span>
          <div className="ml-auto flex gap-2">
            <Button variant="secondary" block={false} onClick={() => { setF(null); setErr({}) }}>Discard</Button>
            <Button block={false} loading={busy} disabled={cur.name.trim().length < 2} onClick={save}>Save changes</Button>
          </div>
        </div>
      )}
    </div>
  )
}
