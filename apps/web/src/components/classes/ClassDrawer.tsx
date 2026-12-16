// New / Edit class (plan D6). Name must be unique; a class belongs to a department and may sit under a parent class (sections).
// An admin picks the teachers; a teacher who creates a class becomes its teacher automatically (U10).
import { useState } from 'react'
import type { ClassGroup, ClassInput } from '../../api/contracts'
import { createClass, listClasses, listDepartments, listTeachers, updateClass } from '../../api/endpoints/classes'
import { useAuth } from '../../auth/AuthContext'
import { ApiError } from '../../lib/api'
import { useApi } from '../../lib/useApi'
import { Button } from '../Button'
import { Drawer } from '../Drawer'
import { ChipSelect, SelectField, TextField } from '../form'
import { useToast } from '../Toast'

export function ClassDrawer({ cls, onClose, onSaved }: { cls?: ClassGroup; onClose: () => void; onSaved: (c: ClassGroup) => void }) {
  const { user } = useAuth()
  const toast = useToast()
  const admin = user?.role === 'ADMIN'
  const depts = useApi(listDepartments, [])
  const teachers = useApi(listTeachers, [])
  const parents = useApi(() => listClasses({ pageSize: 100, status: 'ACTIVE' }), [])
  const [f, setF] = useState({ name: cls?.name ?? '', code: cls?.code ?? '', departmentId: cls?.departmentId ? String(cls.departmentId) : '', room: cls?.room ?? '', parentId: cls?.parentId ? String(cls.parentId) : '', teacherIds: cls?.teachers.map((t) => t.id) ?? [] })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }))

  async function submit() {
    const e: Record<string, string> = {}
    if (f.name.trim().length < 2) e.name = 'Enter a class name (2+ characters).'
    if (!f.departmentId) e.departmentId = 'Pick a department.'
    setErrors(e)
    if (Object.keys(e).length) return
    const body: ClassInput = { name: f.name.trim(), code: f.code.trim(), departmentId: Number(f.departmentId), room: f.room.trim(), parentId: f.parentId ? Number(f.parentId) : null, teacherIds: f.teacherIds }
    setSaving(true)
    try {
      const saved = cls ? await updateClass(cls.id, body) : await createClass(body)
      toast.success(cls ? 'Class saved' : `${saved.name} created`)
      onSaved(saved)
    } catch (err) {
      if (err instanceof ApiError) { setErrors(err.fields); toast.error(err.message) } else throw err
    } finally { setSaving(false) }
  }

  return (
    <Drawer title={cls ? `Edit ${cls.name}` : 'New class'} subtitle="Students, schedule and timing are set on the class page." onClose={onClose}
      footer={<><Button variant="secondary" block={false} onClick={onClose}>Cancel</Button><Button block={false} loading={saving} onClick={submit}>{cls ? 'Save changes' : 'Create class'}</Button></>}>
      <TextField label="Class name" value={f.name} onChange={(e) => set({ name: e.target.value })} error={errors.name} placeholder="e.g. BSCS 5th – A" />
      <TextField label="Label (optional)" value={f.code} onChange={(e) => set({ code: e.target.value })} hint="A short name shown next to the class, like DS-204. It is not a code students type." />
      <SelectField label="Department" value={f.departmentId} onChange={(v) => set({ departmentId: v })} placeholder="Pick a department" error={errors.departmentId}
        options={(depts.data ?? []).filter((d) => !d.archived).map((d) => ({ value: String(d.id), label: d.name }))} />
      <TextField label="Room (optional)" value={f.room} onChange={(e) => set({ room: e.target.value })} />
      <SelectField label="Part of (optional)" value={f.parentId} onChange={(v) => set({ parentId: v })} placeholder="None, this is a top-level class"
        options={(parents.data?.items ?? []).filter((c) => c.id !== cls?.id && !c.parentId).map((c) => ({ value: String(c.id), label: c.name }))} hint="Use this for sections, like Section A under BSCS 5th." />
      {admin ? (
        <ChipSelect label="Teachers" value={f.teacherIds} onChange={(v) => set({ teacherIds: v })} options={(teachers.data ?? []).map((t) => ({ value: t.id, label: t.name }))} />
      ) : (
        <p className="rounded-panel bg-surface-muted p-3 text-label text-muted">You will be the teacher of this class. An admin can add co-teachers.</p>
      )}
    </Drawer>
  )
}
