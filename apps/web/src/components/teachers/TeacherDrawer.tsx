// Add / edit a teacher (a MANAGER; called "Manager" in offices): name, email, ID, first password and the classes
// they teach. Duplicate emails and IDs are caught by the server and shown on the field.
import { useState } from 'react'
import type { Teacher } from '../../api/contracts'
import { listClasses } from '../../api/endpoints/classes'
import { createTeacher, updateTeacher } from '../../api/endpoints/people'
import { ApiError } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { isEmail } from '../../lib/validate'
import { Button } from '../Button'
import { Drawer } from '../Drawer'
import { ChipSelect, TextField, Toggle } from '../form'
import { useToast } from '../Toast'

export function TeacherDrawer({ teacher, label, onClose, onSaved }: { teacher?: Teacher; label: string; onClose: () => void; onSaved: () => void }) {
  const toast = useToast()
  const classes = useApi(() => listClasses({ pageSize: 100, status: 'ACTIVE' }), [])
  const [f, setF] = useState({ name: teacher?.name ?? '', email: teacher?.email ?? '', code: teacher?.code ?? '', password: '', classIds: teacher?.classes.map((c) => c.id) ?? [] as number[], active: teacher?.active ?? true })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }))

  async function submit() {
    const e: Record<string, string> = {}
    if (f.name.trim().length < 2) e.name = 'Enter a full name (2+ characters).'
    if (!f.email.trim() && !f.code.trim()) e.email = 'Enter an email or an ID code.'
    else if (f.email.trim() && !isEmail(f.email.trim())) e.email = 'Enter a valid email address.'
    if (!teacher && f.password.length < 6) e.password = 'At least 6 characters.'
    setErrors(e)
    if (Object.keys(e).length) return
    setBusy(true)
    try {
      const body = { name: f.name.trim(), email: f.email.trim(), code: f.code.trim(), classIds: f.classIds }
      if (teacher) await updateTeacher(teacher.id, { ...body, active: f.active }); else await createTeacher({ ...body, password: f.password })
      toast.success(teacher ? 'Changes saved' : `${body.name} added`)
      onSaved()
    } catch (err) {
      if (err instanceof ApiError) { setErrors(err.fields); toast.error(err.message) } else throw err
    } finally { setBusy(false) }
  }

  return (
    <Drawer title={teacher ? `Edit ${teacher.name}` : `Add ${label.toLowerCase()}`} subtitle="They log in with the email or the ID." onClose={onClose}
      footer={<><Button variant="secondary" block={false} onClick={onClose}>Cancel</Button><Button block={false} loading={busy} onClick={submit}>{teacher ? 'Save changes' : `Add ${label.toLowerCase()}`}</Button></>}>
      <TextField label="Full name" value={f.name} onChange={(e) => set({ name: e.target.value })} error={errors.name} />
      <TextField label="Email" type="email" value={f.email} onChange={(e) => set({ email: e.target.value })} error={errors.email} />
      <TextField label="ID (optional)" value={f.code} onChange={(e) => set({ code: e.target.value })} error={errors.code} placeholder="e.g. T-001" />
      {!teacher && <TextField label="Password" type="password" autoComplete="new-password" value={f.password} onChange={(e) => set({ password: e.target.value })} error={errors.password} hint="At least 6 characters. Give it to them yourself." />}
      <ChipSelect label="Classes" value={f.classIds} onChange={(v) => set({ classIds: v })} options={(classes.data?.items ?? []).map((c) => ({ value: c.id, label: c.name, group: c.departmentName }))} hint="They can start sessions and correct attendance in these classes." />
      {teacher && <Toggle label="Active" checked={f.active} onChange={(v) => set({ active: v })} hint="An inactive account can't log in." />}
    </Drawer>
  )
}
