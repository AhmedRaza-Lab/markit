// Settings → Roles tab (spec S19): read-only text saying what each role can do. No editing in V1.
// The role names follow the organization type (Teacher / Manager, Student / Employee / Member).
import { Card } from '../Card'
import { roleLabels } from '../../lib/labels'
import type { User } from '../../lib/api'

export function RolesCard({ orgType }: { orgType: User['org']['type'] }) {
  const labels = roleLabels(orgType)
  const rows = [
    { name: labels.ADMIN.one, text: 'Full access: members, classes, reports and settings.' },
    { name: labels.MANAGER.one, text: 'Start sessions, mark manually, see own classes, approve leave.' },
    { name: labels.MEMBER.one, text: 'Scan QR, see own history, apply for leave.' },
  ]

  return (
    <Card title="Roles" subtitle="What each role can see and do" icon="users">
      <ul className="divide-y divide-line border-t border-line">
        {rows.map((r) => (
          <li key={r.name} className="py-4">
            <p className="text-sm font-semibold">{r.name}</p>
            <p className="mt-0.5 text-[13px] text-muted">{r.text}</p>
          </li>
        ))}
      </ul>
    </Card>
  )
}
