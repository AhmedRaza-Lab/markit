// Settings (admin, plan D8): organization-level things only. Class timings, class lists and custom timings moved to
// Classes → a class. Tabs: Organization, Default timing, Departments, Devices, Roles, Audit log (the tab is in the URL).
import { useNavigate, useParams } from 'react-router-dom'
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
import { useState } from 'react'

type Tab = 'organization' | 'timing' | 'departments' | 'devices' | 'roles' | 'audit'
const TYPE_LABEL = { SCHOOL: 'School', COLLEGE: 'College / University', OFFICE: 'Office / Company', OTHER: 'Other / General' }
const ZONES = ['Asia/Karachi', 'Asia/Dubai', 'Asia/Riyadh', 'Europe/London', 'America/New_York', 'UTC']

export default function Settings() {
  const { tab = 'organization' } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Settings" subtitle={['Organization-wide settings. Class timing is set in Classes → a class → Timing.']} actions={<DemoDataChip />} />
      <Tabs label="Settings sections" value={tab as Tab} onChange={(t) => navigate(`/settings/${t}`, { replace: true })}
        items={[{ value: 'organization', label: 'Organization' }, { value: 'timing', label: 'Default timing' }, { value: 'departments', label: 'Departments' }, { value: 'devices', label: 'Devices' }, { value: 'roles', label: 'Roles' }, { value: 'audit', label: 'Audit log' }]} />
      <div role="tabpanel" aria-label={tab}>
        {tab === 'organization' && <OrgTab />}
        {tab === 'timing' && <div className="max-w-4xl rounded-2xl border border-line bg-white shadow-card p-6 max-md:p-4"><TimingPanel scope="ORG" scopeId={1} title="Organization default timing" /><p className="mt-4 text-[13px] text-muted">A department or class can override any of these. Students with a custom timing keep their own.</p></div>}
        {tab === 'departments' && <DepartmentsTab />}
        {tab === 'devices' && <DevicesTab />}
        {tab === 'roles' && user && <RolesCard orgType={user.org.type} />}
        {tab === 'audit' && <AuditTab />}
      </div>
    </div>
  )
}

function OrgTab() {
  const { user, refresh } = useAuth()
  const toast = useToast()
  const { data, error, reload } = useApi(getOrg, [])
  const [f, setF] = useState<{ name: string; timezone: string } | null>(null)
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  if (error) return <ErrorCard title="Couldn't load the organization" reason={error.message} onRetry={reload} />
  if (!data) return <Skeleton className="h-64 max-w-xl rounded-2xl" />
  const cur = f ?? { name: data.name, timezone: data.timezone }
  const dirty = cur.name !== data.name || cur.timezone !== data.timezone
  async function save() {
    setBusy(true)
    try { await updateOrg(cur); toast.success('Organization saved'); setF(null); reload(); await refresh() /* the sidebar shows the new name */ } catch (e) { if (e instanceof ApiError) setErr(e.fields); else toast.error((e as Error).message) } finally { setBusy(false) }
  }
  return (
    <div className="flex max-w-xl flex-col gap-5 rounded-2xl border border-line bg-white shadow-card p-6 max-md:p-4">
      <TextField label="Organization name" value={cur.name} onChange={(e) => setF({ ...cur, name: e.target.value })} error={err.name} />
      {/* Read-only facts are shown as text, not as a box that looks editable */}
      <div className="flex flex-col gap-1">
        <span className="text-[13px] font-medium">Type</span>
        <p className="text-sm">{TYPE_LABEL[data.type] ?? user?.org.type ?? ''}</p>
        <p className="text-xs text-muted">Chosen at setup. It sets the labels people see (Student, Teacher…).</p>
      </div>
      <SelectField label="Time zone" value={cur.timezone} onChange={(v) => setF({ ...cur, timezone: v })} options={ZONES.map((z) => ({ value: z, label: z }))} hint="Used to decide what “today” means for every class." />
      <div className="flex gap-3"><Button block={false} loading={busy} disabled={!dirty || cur.name.trim().length < 2} onClick={save}>Save changes</Button>{dirty && <Button variant="secondary" block={false} onClick={() => setF(null)}>Discard</Button>}</div>
    </div>
  )
}
