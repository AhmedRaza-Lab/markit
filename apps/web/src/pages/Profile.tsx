// Profile page (spec S20, Figma 27) in a centred 640 px column.
// Members: avatar card with this month's tiles (from /me/today), "My leave requests" with the pending count
// (from /leaves?mine=1), read-only personal info and Log out. Admins and teachers get the short version.
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { api, type User } from '../lib/api'
import { myToday } from '../api/endpoints/people'
import { roleLabels } from '../lib/labels'
import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { ErrorCard, Skeleton } from '../components/States'
import { DsIcon } from '../components/ds/icons'
import { REQUIRED_PERCENT } from '../components/member/RateCard'

type Summary = { present: number; late: number; absent: number; leave: number; percent: number | null }

export default function Profile() {
  const { user, logout } = useAuth()
  if (!user) return null
  const member = user.role === 'MEMBER'

  return (
    <div className="mx-auto flex max-w-[640px] flex-col gap-6">
      <PageHeader title="Profile" />
      <IdentityCard user={user}>{member && <MonthTiles />}</IdentityCard>
      {member && <AttendanceLinks />}
      <PersonalInfo user={user} />
      <Button variant="secondary" onClick={logout}>Log out</Button>
    </div>
  )
}

// Avatar, name, "ID · Role" and organization, each on its own line. Only values we have are shown.
function IdentityCard({ user, children }: { user: User; children?: ReactNode }) {
  const role = roleLabels(user.org.type)[user.role].one
  return (
    <section className="flex flex-col items-center gap-1 rounded-card border border-line bg-white shadow-card p-6 text-center max-md:p-5">
      <Avatar name={user.name} size="xl" />
      <h2 className="mt-3 text-xl font-bold tracking-[-0.01em]">{user.name}</h2>
      <p className="text-sm text-muted tabular-nums">{[user.code, role].filter(Boolean).join(' · ')}</p>
      <p className="text-label text-muted">{user.org.name}</p>
      {children}
    </section>
  )
}

// Three tiles for this month: Attendance %, Present days, Leave days.
function MonthTiles() {
  const [summary, setSummary] = useState<Summary | null>(null)
  const [failed, setFailed] = useState(false)

  const load = useCallback(() => {
    setFailed(false)
    // The same numbers as Home and History
    myToday().then((r) => setSummary(r.month)).catch(() => setFailed(true))
  }, [])
  useEffect(load, [load])

  if (failed) {
    return (
      <div className="mt-5 w-full text-left">
        <ErrorCard title="Couldn't load this month's numbers" reason="The server didn't answer." onRetry={load} />
      </div>
    )
  }

  const short = summary?.percent != null && summary.percent < REQUIRED_PERCENT
  const tiles = summary && [
    { label: 'Attendance', value: summary.percent === null ? '—' : `${summary.percent}%`, color: summary.percent === null ? '' : short ? 'text-danger' : 'text-primary-dark' },
    { label: 'Present days', value: summary.present + summary.late, color: '' },
    { label: 'Leave days', value: summary.leave, color: 'text-leave' },
  ]

  return (
    <div className="mt-5 w-full">
      <p className="mb-2 text-left text-xs font-semibold tracking-wide text-muted uppercase">This month</p>
      <div className="grid grid-cols-3 gap-2">
        {tiles
          ? tiles.map((t) => (
              <div key={t.label} className="rounded-panel bg-surface-muted px-3 py-3 text-left">
                <div className={`text-lg font-bold tabular-nums ${t.color}`}>{t.value}</div>
                <div className="text-xs text-muted">{t.label}</div>
              </div>
            ))
          : [0, 1, 2].map((i) => <Skeleton key={i} className="h-[64px] rounded-panel" />)}
      </div>
    </div>
  )
}

// "Attendance" section: a link to the leave page with the number of pending requests.
function AttendanceLinks() {
  const [pending, setPending] = useState<number | null>(null)
  useEffect(() => {
    api<{ leaves: { status: string }[] }>('/leaves?mine=1')
      .then((r) => setPending(r.leaves.filter((l) => l.status === 'PENDING').length))
      .catch(() => setPending(null)) // the link still works; we just don't show a count
  }, [])

  return (
    <section>
      <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Attendance</h2>
      <Link to="/my-qr"
        className="mb-2 flex min-h-14 items-center gap-3 rounded-card border border-line bg-white shadow-card px-4 transition-colors hover:bg-surface-soft focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus">
        <span className="grid size-10 place-items-center rounded-panel bg-primary-light text-primary-dark"><Icon name="user" className="size-[18px]" /></span>
        <span className="flex-1 text-sm font-medium">My QR</span>
        <Icon name="chevronRight" className="size-4 text-faint" />
      </Link>
      <Link to="/leave"
        className="flex min-h-14 items-center gap-3 rounded-card border border-line bg-white shadow-card px-4 transition-colors hover:bg-surface-soft focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus">
        <span className="grid size-10 place-items-center rounded-panel bg-primary-light text-primary-dark"><DsIcon name="leave" className="size-[18px]" /></span>
        <span className="flex-1 text-sm font-medium">My leave requests</span>
        {pending !== null && pending > 0 && <span className="text-label text-muted tabular-nums">{pending} pending</span>}
        <Icon name="chevronRight" className="size-4 text-faint" />
      </Link>
    </section>
  )
}

// Read-only details. Only rows that have a value are shown (no empty or made-up fields).
function PersonalInfo({ user }: { user: User }) {
  const rows = [
    { label: 'Name', value: user.name },
    { label: 'ID / roll number', value: user.code },
    { label: 'Email', value: user.email },
    { label: 'Role', value: roleLabels(user.org.type)[user.role].one },
    { label: 'Organization', value: user.org.name },
  ].filter((r) => r.value)

  return (
    <section>
      <h2 className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Personal info</h2>
      <div className="rounded-card border border-line bg-white shadow-card px-4">
        <dl className="divide-y divide-line">
          {rows.map((r) => (
            <div key={r.label} className="flex justify-between gap-4 py-3 text-sm">
              <dt className="text-muted">{r.label}</dt>
              <dd className="min-w-0 text-right font-medium break-words tabular-nums">{r.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="mt-2 text-label text-muted">To change these details, ask your administrator.</p>
    </section>
  )
}
