// Side drawer to add a member, or edit one (details, classes, deactivate, reset password). Figma screen 14.
import { useState } from 'react'
import { api, ApiError } from '../lib/api'
import { roleLabels } from '../lib/labels'
import { Button } from './Button'
import { Input } from './Input'

type Role = 'ADMIN' | 'MANAGER' | 'MEMBER'
export type EditableMember = {
  id: number
  name: string
  email: string | null
  code: string | null
  role: Role
  active: boolean
  groups: { id: number; name: string }[]
}
type Props = {
  member: EditableMember | null // null = adding a new member
  orgType: 'SCHOOL' | 'COLLEGE' | 'OFFICE' | 'OTHER'
  groups: { id: number; name: string }[]
  defaultRole: Role
  onClose: () => void
  onSaved: () => void // the list reloads after this
}

export function MemberDrawer({ member, orgType, groups, defaultRole, onClose, onSaved }: Props) {
  const labels = roleLabels(orgType)
  const [name, setName] = useState(member?.name ?? '')
  const [role, setRole] = useState<Role>(member?.role ?? defaultRole)
  const [code, setCode] = useState(member?.code ?? '')
  const [email, setEmail] = useState(member?.email ?? '')
  const [groupIds, setGroupIds] = useState<number[]>(member?.groups.map((g) => g.id) ?? [])
  const [password, setPassword] = useState('') // new member's password, or the reset password when editing
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [note, setNote] = useState('')

  // Run a request; on error show the messages under the fields.
  async function run(call: () => Promise<unknown>, done: () => void) {
    setErrors({})
    setNote('')
    setLoading(true)
    try {
      await call()
      done()
    } catch (err) {
      if (err instanceof ApiError) setErrors(Object.keys(err.fields).length ? err.fields : { form: err.message })
    } finally {
      setLoading(false)
    }
  }

  const save = () =>
    run(
      () =>
        member
          ? api(`/members/${member.id}`, 'PATCH', { name, role, code: code.trim() || null, email: email.trim() || null, groupIds })
          : api('/members', 'POST', { name, role, code, email, password, groupIds }),
      onSaved,
    )

  const toggleActive = () => run(() => api(`/members/${member!.id}`, 'PATCH', { active: !member!.active }), onSaved)
  const resetPassword = () =>
    run(
      () => api(`/members/${member!.id}/password`, 'POST', { password }),
      () => {
        setPassword('')
        setNote('Password changed')
      },
    )

  const toggleGroup = (id: number) => setGroupIds(groupIds.includes(id) ? groupIds.filter((g) => g !== id) : [...groupIds, id])

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-ink/60" onClick={onClose}>
      <aside className="flex h-full w-full max-w-[460px] flex-col gap-5 overflow-y-auto bg-white p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-xl font-bold">{member ? 'Edit member' : 'Add member'}</h2>
            <p className="text-sm text-muted">{member ? member.name : 'They get a login and a personal QR.'}</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="cursor-pointer text-2xl leading-none text-muted">
            ×
          </button>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium">Role</span>
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-canvas p-1">
            {(['MEMBER', 'MANAGER', 'ADMIN'] as Role[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                className={`cursor-pointer rounded-md py-2 text-[13px] font-semibold ${role === r ? 'bg-white text-ink shadow-sm' : 'text-muted'}`}
              >
                {labels[r].one}
              </button>
            ))}
          </div>
        </div>

        <Input label="Full name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
        <Input label="Roll no. / employee ID" value={code} onChange={(e) => setCode(e.target.value)} error={errors.code} />
        <Input label="Email (optional if there is an ID)" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
        {!member && <Input label="Password (the member can log in with it)" type="text" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} />}

        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-medium">Classes</span>
          <div className="flex flex-wrap gap-2">
            {groups.length === 0 && <span className="text-sm text-muted">No classes yet. Add some in Settings.</span>}
            {groups.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => toggleGroup(g.id)}
                className={`cursor-pointer rounded-full px-3 py-1.5 text-[13px] font-medium ${groupIds.includes(g.id) ? 'bg-primary text-white' : 'border border-line text-muted'}`}
              >
                {g.name}
              </button>
            ))}
          </div>
          {errors.groupIds && <p className="text-xs text-danger">{errors.groupIds}</p>}
        </div>

        {errors.form && <p className="text-xs text-danger">{errors.form}</p>}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="cursor-pointer rounded-lg border border-line bg-white px-[18px] py-[11px] text-sm font-semibold">
            Cancel
          </button>
          <div className="w-36">
            <Button loading={loading} onClick={save}>
              {member ? 'Save' : 'Add member'}
            </Button>
          </div>
        </div>

        {member && (
          <div className="mt-2 flex flex-col gap-4 border-t border-line pt-5">
            <div className="flex flex-col gap-2">
              <Input label="Reset password" type="text" placeholder="New password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} />
              <button type="button" onClick={resetPassword} className="cursor-pointer self-start text-[13px] font-semibold text-primary">
                Set new password
              </button>
              {note && <p className="text-xs text-muted">{note}</p>}
            </div>
            <button type="button" onClick={toggleActive} className={`cursor-pointer self-start text-[13px] font-semibold ${member.active ? 'text-danger' : 'text-primary'}`}>
              {member.active ? 'Deactivate member' : 'Reactivate member'}
            </button>
          </div>
        )}
      </aside>
    </div>
  )
}
