// "Reset password" dialog, opened from a row's menu or from the Edit drawer.
// The admin types or generates a new password and tells it to the member (there is no email in V1).
import { useState } from 'react'
import { api, ApiError } from '../../lib/api'
import { Modal } from '../Modal'
import { useToast } from '../Toast'
import { PasswordField } from './Fields'

type Props = { member: { id: number; name: string }; onClose: () => void }

export function ResetPasswordDialog({ member, onClose }: Props) {
  const toast = useToast()
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function save() {
    // Same rule as the server (apps/api members schema): at least 6 characters.
    if (password.length < 6) return setError('Use at least 6 characters, or press Generate.')
    setError('')
    setLoading(true)
    try {
      await api(`/members/${member.id}/password`, 'POST', { password })
      toast.success(`Password changed for ${member.name}`)
      onClose()
    } catch (err) {
      const message = err instanceof ApiError ? err.fields.password ?? err.message : 'Something went wrong'
      setError(message)
      toast.error("Password wasn't changed")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal open title={`Reset password for ${member.name}`} confirmLabel={loading ? 'Saving…' : 'Set new password'}
      onConfirm={save} onClose={onClose} loading={loading}>
      <p className="mb-4">The old password stops working. Give the new one to {member.name} yourself.</p>
      <PasswordField label="New password" value={password} onChange={setPassword} error={error} hint="At least 6 characters." />
    </Modal>
  )
}
