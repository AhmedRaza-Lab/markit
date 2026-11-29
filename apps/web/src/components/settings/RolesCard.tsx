// Settings → Roles tab (spec S19): read-only text saying what each role can do. No editing in V1.
// The role names follow the organization type (Teacher / Manager, Student / Employee / Member).
import { Card } from '../Card'
import { roleLabels } from '../../lib/labels'
import type { User } from '../../lib/api'

export function RolesCard({ orgType }: { orgType: User['org']['type'] }) {
  const labels = roleLabels(orgType)
  const rows = [
    // Matches the scan flow (ADR-015): staff and kiosks scan; members only show their own QR.
    { name: labels.ADMIN.one, text: 'Everything: people, classes, devices, reports, settings and the audit log.' },
    { name: labels.MANAGER.one, text: 'Their own classes: start sessions, scan QR cards, fix the roster, see reports, approve leave.' },
    { name: labels.MEMBER.one, text: 'Shows their QR to be marked, sees their own history, applies for leave.' },
  ]

  return (
    <Card title="Roles" subtitle="What each role can see and do. Roles are fixed in this version.">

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
