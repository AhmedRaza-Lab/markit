// Add / edit member drawer (spec S10, Figma 14): role, name, ID, email, classes, password (add only)
// and a live ID card preview. Closing with unsaved changes asks "Discard changes?".
// Edit mode also offers Reset password and Deactivate; the Members page opens those dialogs.
import { useEffect, useState } from 'react'
import { api, ApiError } from '../lib/api'
import { roleLabels } from '../lib/labels'
import { Button } from './Button'
import { Modal } from './Modal'
import { useToast } from './Toast'
import { Drawer } from './members/Drawer'
import { PasswordField, Segmented, TextField } from './members/Fields'
import { IdCard } from './members/IdCard'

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
  orgName: string // shown on the ID card preview
  groups: { id: number; name: string }[]
  defaultRole: Role
  isSelf: boolean // the admin editing their own row: no role change, no deactivate
  onClose: () => void
  onSaved: (saved: { id: number; name: string }, isNew: boolean) => void // the list reloads after this
  onSwitchToBulk?: () => void // only when adding: the "Bulk upload" segment
  onResetPassword?: () => void
  onToggleActive?: () => void
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function MemberDrawer(props: Props) {
  const { member, orgType, orgName, groups, defaultRole, isSelf, onClose, onSaved, onSwitchToBulk } = props
  const labels = roleLabels(orgType)
  const toast = useToast()

  // The starting values, so we can tell if anything changed.
  const [initial] = useState(() => ({
    name: member?.name ?? '',
    role: member?.role ?? defaultRole,
    code: member?.code ?? '',
    email: member?.email ?? '',
    groupIds: member?.groups.map((g) => g.id) ?? [],
  }))
  const [name, setName] = useState(initial.name)
  const [role, setRole] = useState<Role>(initial.role)
  const [code, setCode] = useState(initial.code)
  const [email, setEmail] = useState(initial.email)
  const [groupIds, setGroupIds] = useState<number[]>(initial.groupIds)
  const [password, setPassword] = useState('') // only when adding
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [askDiscard, setAskDiscard] = useState<null | (() => void)>(null) // what to do if the user says "Discard"
  const [qrSvg, setQrSvg] = useState<string | null>(null) // the real QR, when editing

  // An existing member already has a QR: show it on the preview card.
  useEffect(() => {
    if (!member) return
    api<{ svg: string }>(`/members/${member.id}/qr`).then((r) => setQrSvg(r.svg)).catch(() => setQrSvg(null))
  }, [member])

  const dirty =
    name !== initial.name || role !== initial.role || code !== initial.code || email !== initial.email ||
    password !== '' || [...groupIds].sort().join() !== [...initial.groupIds].sort().join()

  // Leave the drawer (close, or switch to Bulk upload), asking first when there are unsaved changes.
  const leave = (then: () => void) => (dirty ? setAskDiscard(() => then) : then())

  // Same rules as the server, checked before sending so the user sees them at once.
  function check() {
    const e: Record<string, string> = {}
    if (!name.trim()) e.name = 'Enter the full name.'
    if (!code.trim() && !email.trim()) e.code = 'Enter a roll number / ID or an email, so they can log in.'
    if (email.trim() && !EMAIL.test(email.trim())) e.email = 'Enter a valid email, like name@school.edu.'
    if (!member && password.length < 6) e.password = 'Use at least 6 characters, or press Generate.'
    return e
  }

  async function save() {
    const found = check()
    setErrors(found)
    if (Object.keys(found).length) return
    setLoading(true)
    try {
      const body = { name: name.trim(), role, code: code.trim() || null, email: email.trim() || null, groupIds }
      const res = member
        ? await api<{ member: { id: number; name: string } }>(`/members/${member.id}`, 'PATCH', body)
        : await api<{ member: { id: number; name: string } }>('/members', 'POST', { ...body, code: code.trim(), email: email.trim(), password })
      onSaved(res.member, !member)
    } catch (err) {
      toast.error("Couldn't save the member")
      if (!(err instanceof ApiError)) return setErrors({ form: 'Something went wrong. Try again.' })
      // A 409 ("This email is already used") has no field name, so put it under the right field ourselves.
      const fields = { ...err.fields }
      if (!Object.keys(fields).length) {
        if (/email/i.test(err.message)) fields.email = err.message
        else if (/ID code/i.test(err.message)) fields.code = err.message
        else fields.form = err.message
      }
      setErrors(fields)
    } finally {
      setLoading(false)
    }
  }

  const toggleGroup = (id: number) => setGroupIds(groupIds.includes(id) ? groupIds.filter((g) => g !== id) : [...groupIds, id])
  const chosen = groups.filter((g) => groupIds.includes(g.id))
  const classText = chosen.length === 0 ? '' : chosen.length === 1 ? chosen[0]!.name : `${chosen.length} classes`
  const idLabel = role === 'MEMBER' && (orgType === 'SCHOOL' || orgType === 'COLLEGE') ? 'Roll number' : 'ID code'

  return (
    <>
      <Drawer
        title={member ? `Edit ${member.name}` : 'Add member'}
        subtitle={member ? undefined : "They'll get a login and a personal QR ID card."}
        onClose={() => leave(onClose)}
        footer={
          <>
            <Button variant="secondary" block={false} onClick={() => leave(onClose)}>Cancel</Button>
            <Button block={false} loading={loading} onClick={save} className="min-w-44">
              {loading ? 'Saving…' : member ? 'Save changes' : 'Save & generate QR'}
            </Button>
          </>
        }
      >
        {onSwitchToBulk && (
          <Segmented label="How to add" value="single" onChange={(v) => v === 'bulk' && leave(onSwitchToBulk)}
            options={[{ value: 'single', label: 'Single member' }, { value: 'bulk', label: 'Bulk upload (Excel)' }]} />
        )}

        <Segmented label="Role" showLabel value={role} onChange={setRole}
          options={(['MEMBER', 'MANAGER', 'ADMIN'] as Role[]).map((r) => ({ value: r, label: labels[r].one, disabled: isSelf && r !== 'ADMIN' }))} />
        {isSelf && <p className="-mt-3 text-xs text-muted">You can't change your own role.</p>}

        <TextField label="Full name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} autoComplete="off" />
        <TextField label={idLabel} value={code} onChange={(e) => setCode(e.target.value)} error={errors.code} autoComplete="off" />
        <TextField label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email}
          hint={errors.email ? undefined : 'Optional when there is an ID. Either one can be used to log in.'} autoComplete="off" />

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-[13px] font-medium text-ink">{role === 'MANAGER' ? 'Classes they teach' : 'Classes'}</legend>
          {groups.length === 0 ? (
            <p className="text-sm text-muted">No classes yet. Add them in Settings.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {groups.map((g) => {
                const on = groupIds.includes(g.id)
                return (
                  <button key={g.id} type="button" aria-pressed={on} onClick={() => toggleGroup(g.id)}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary max-md:h-10 ${
                      on ? 'border-primary bg-primary-subtle text-primary' : 'border-line text-muted hover:text-ink'
                    }`}>
                    {on && (
                      <svg viewBox="0 0 20 20" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M4.5 10.5l3.5 3.5 7.5-8" />
                      </svg>
                    )}
                    {g.name}
                  </button>
                )
              })}
            </div>
          )}
          {errors.groupIds && <p className="text-xs text-danger">{errors.groupIds}</p>}
        </fieldset>

        {!member && (
          <PasswordField label="Password" value={password} onChange={setPassword} error={errors.password}
            hint="At least 6 characters. Give it to the member; they log in with it." />
        )}

        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-ink">ID card preview</span>
          <IdCard orgName={orgName} name={name.trim()} code={code.trim() || null} classes={classText} qrSvg={qrSvg} />
        </div>

        {errors.form && <p role="alert" className="text-sm text-danger">{errors.form}</p>}

        {member && (
          <div className="flex flex-col gap-4 border-t border-line pt-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold">Password</p>
                <p className="text-[13px] text-muted">Set a new password if they forgot it.</p>
              </div>
              <Button variant="secondary" block={false} onClick={props.onResetPassword}>Reset password</Button>
            </div>
            {!isSelf && (
              <div className="flex items-center justify-between gap-4 rounded-xl border border-danger/30 p-4">
                <div>
                  <p className="text-sm font-semibold">{member.active ? 'Deactivate member' : 'Activate member'}</p>
                  <p className="text-[13px] text-muted">
                    {member.active ? "They can't log in or check in. You can activate them again." : 'They can log in and check in again.'}
                  </p>
                </div>
                <Button variant={member.active ? 'danger' : 'secondary'} block={false} onClick={props.onToggleActive}>
                  {member.active ? 'Deactivate' : 'Activate'}
                </Button>
              </div>
            )}
          </div>
        )}
      </Drawer>

      <Modal open={askDiscard !== null} title="Discard changes?" confirmLabel="Discard" danger
        onClose={() => setAskDiscard(null)}
        onConfirm={() => { const then = askDiscard; setAskDiscard(null); then?.() }}>
        The changes you made to this member will be lost.
      </Modal>
    </>
  )
}
