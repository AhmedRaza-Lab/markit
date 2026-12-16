// Add / edit a student (plan D11): name, ID, email, classes (grouped by department) and an optional custom timing
// ("Use class timing" or your own start, grace and late cutoff). Duplicate IDs are caught by the server and shown on the field.
import { useState } from 'react'
import type { Student, TimingFields } from '../../api/contracts'
import { listClasses } from '../../api/endpoints/classes'
import { createStudent, updateStudent } from '../../api/endpoints/people'
import { ApiError } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { Button } from '../Button'
import { Drawer } from '../Drawer'
import { ChipSelect, NumberField, TextField, TimeField, Toggle } from '../form'
import { useToast } from '../Toast'
import { isEmail } from '../../lib/validate'

export function StudentDrawer({ student, onClose, onSaved, label = 'Student' }: { student?: Student; onClose: () => void; onSaved: () => void; label?: string }) {
  const toast = useToast()
  const classes = useApi(() => listClasses({ pageSize: 100, status: 'ACTIVE' }), [])
  const [f, setF] = useState({ name: student?.name ?? '', code: student?.code ?? '', email: student?.email ?? '', classIds: student?.classes.map((c) => c.id) ?? [] as number[], active: student?.active ?? true })
  const [custom, setCustom] = useState<TimingFields | null>(student?.hasCustomTiming ? student.custom ?? {} : null)
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }))

  async function submit() {
    const e: Record<string, string> = {}
    if (f.name.trim().length < 2) e.name = 'Enter a full name (2+ characters).'
    if (!f.code.trim()) e.code = 'Enter the roll number or ID.'
    if (f.email.trim() && !isEmail(f.email.trim())) e.email = 'Enter a valid email address.'
    if (!student && password && password.length < 6) e.password = 'At least 6 characters.'
    if (!student && !password && f.code.trim() && f.code.trim().length < 6) e.password = 'The ID is shorter than 6 characters, so type a password.'
    setErrors(e)
    if (Object.keys(e).length) return
    setBusy(true)
    try {
      const body = { name: f.name.trim(), code: f.code.trim(), email: f.email.trim() || undefined, classIds: f.classIds, active: f.active }
      // custom: null removes the student's own timing (the switch was turned off)
      if (student) await updateStudent(student.id, { ...body, ...(custom ? { custom } : student.custom ? { custom: null } : {}) })
      else await createStudent({ ...body, ...(custom ? { custom } : {}), ...(password ? { password } : {}) })
      toast.success(student ? 'Changes saved' : `${f.name.trim()} added`)
      onSaved()
    } catch (err) {
      if (err instanceof ApiError) { setErrors(err.fields); toast.error(err.message) } else throw err
    } finally { setBusy(false) }
  }

  return (
    <Drawer title={student ? `Edit ${student.name}` : `Add ${label.toLowerCase()}`} subtitle="A personal QR card is made automatically." onClose={onClose}
      footer={<><Button variant="secondary" block={false} onClick={onClose}>Cancel</Button><Button block={false} loading={busy} onClick={submit}>{student ? 'Save changes' : `Add ${label.toLowerCase()}`}</Button></>}>
      <TextField label="Full name" value={f.name} onChange={(e) => set({ name: e.target.value })} error={errors.name} />
      <TextField label="Roll number / ID" value={f.code} onChange={(e) => set({ code: e.target.value })} error={errors.code} placeholder="e.g. BSCS-21-007" hint="Unique in the organization." />
      <TextField label="Email (optional)" type="email" value={f.email} onChange={(e) => set({ email: e.target.value })} error={errors.email} />
      {!student && <TextField label="Password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} hint="At least 6 characters. Leave empty to use the ID as the password." />}
      <ChipSelect label="Classes" value={f.classIds} onChange={(v) => set({ classIds: v })} options={(classes.data?.items ?? []).map((c) => ({ value: c.id, label: c.name, group: c.departmentName }))} hint="A student can be in many classes." />
      <fieldset className="flex flex-col gap-4 rounded-panel border border-line p-4">
        <legend className="px-1 text-label font-semibold">Timing</legend>
        <Toggle label="Custom timing for this student" checked={custom !== null} onChange={(on) => setCustom(on ? {} : null)} hint="Off means the student follows each class's timing." />
        {custom && (
          <div className="grid gap-4 sm:grid-cols-2">
            <TimeField label="Starts at" value={custom.startTime} onChange={(v) => setCustom({ ...custom, startTime: v })} />
            <NumberField label="Grace" value={custom.graceMin} onChange={(v) => setCustom({ ...custom, graceMin: v })} />
            <NumberField label="Late cutoff" value={custom.lateCutoffMin} onChange={(v) => setCustom({ ...custom, lateCutoffMin: v })} />
          </div>
        )}
      </fieldset>
      {student && <Toggle label="Active" checked={f.active} onChange={(v) => set({ active: v })} hint="An inactive student can't be marked and their card is rejected." />}
    </Drawer>
  )
}
