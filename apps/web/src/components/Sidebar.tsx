// Left menu from the Figma "Sidebar" component (frame 1:2): logo, organization card, menu by role,
// red count badge on Leave requests, and the user card (avatar, name, role label, log out) at the bottom.
import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { api } from '../lib/api'
import { roleLabels } from '../lib/labels'
import { useAuth } from '../auth/AuthContext'
import { Avatar } from './Avatar'
import { SvgIcon } from './SvgIcon'
import homeIcon from '../assets/icons/home.svg'
import qrIcon from '../assets/icons/qr.svg'
import usersIcon from '../assets/icons/users.svg'
import calendarIcon from '../assets/icons/calendar.svg'
import planeIcon from '../assets/icons/plane.svg'
import chartIcon from '../assets/icons/chart.svg'
import settingsIcon from '../assets/icons/settings.svg'
import logoIcon from '../assets/icons/logo.svg'
import logoutIcon from '../assets/icons/logout.svg'
import classesIcon from '../assets/icons/classes.svg'
import teacherIcon from '../assets/icons/teacher.svg'

type Role = 'ADMIN' | 'MANAGER' | 'MEMBER'

// One row per menu item. `roles` = who sees it. `names` = a different label for some roles
// (plan C3: teachers see "My classes", members see "Home" / "History"; "Students" uses the organization label).
const MENU: { to: string; label: string; names?: Partial<Record<Role, string>>; icon: string; roles: Role[] }[] = [
  { to: '/', label: 'Dashboard', names: { MEMBER: 'Home' }, icon: homeIcon, roles: ['ADMIN', 'MANAGER', 'MEMBER'] },
  { to: '/today', label: 'Today', icon: qrIcon, roles: ['ADMIN', 'MANAGER'] },
  { to: '/my-qr', label: 'My QR', icon: qrIcon, roles: ['MEMBER'] },
  { to: '/classes', label: 'Classes', names: { MANAGER: 'My classes' }, icon: classesIcon, roles: ['ADMIN', 'MANAGER'] },
  { to: '/members', label: 'Students', icon: usersIcon, roles: ['ADMIN'] },
  { to: '/teachers', label: 'Teachers', icon: teacherIcon, roles: ['ADMIN'] },
  { to: '/attendance', label: 'Attendance', names: { MEMBER: 'History' }, icon: calendarIcon, roles: ['ADMIN', 'MANAGER', 'MEMBER'] },
  { to: '/reports', label: 'Reports', icon: chartIcon, roles: ['ADMIN', 'MANAGER'] },
  { to: '/leave', label: 'Leave requests', names: { MEMBER: 'Leave' }, icon: planeIcon, roles: ['ADMIN', 'MANAGER', 'MEMBER'] },
  { to: '/settings', label: 'Settings', icon: settingsIcon, roles: ['ADMIN'] },
]

const TYPE_LABEL: Record<string, string> = { SCHOOL: 'School', COLLEGE: 'College', OFFICE: 'Office', OTHER: 'Other' }

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth()
  const [pending, setPending] = useState(0) // leave requests waiting for review (admin / teacher)
  const location = useLocation()
  const reviewer = user?.role === 'ADMIN' || user?.role === 'MANAGER'

  // Refresh the badge when the page changes, or when the review page approves/rejects something.
  useEffect(() => {
    if (!reviewer) return
    const load = () => api<{ count: number }>('/leaves/pending-count').then((r) => setPending(r.count)).catch(() => {})
    load()
    window.addEventListener('leaves-changed', load)
    return () => window.removeEventListener('leaves-changed', load)
  }, [reviewer, location.pathname])

  if (!user) return null
  const labels = roleLabels(user.org.type)

  return (
    <aside className="flex h-full w-[248px] flex-col justify-between border-r border-line bg-white px-4 py-6">
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-2.5 px-2">
          <div className="rounded-lg bg-primary p-1.5">
            <SvgIcon src={logoIcon} className="size-5 text-white" />
          </div>
          <span className="text-xl font-bold tracking-[-0.02em]">MarkIt</span>
        </div>

        {/* Figma shows "College · 2,340 members". The member count needs API D14, so only the type is shown for now. */}
        <div className="flex flex-col gap-0.5 rounded-[10px] border border-line bg-canvas px-3 py-2.5">
          <span className="text-[11px] font-medium text-muted">Organization</span>
          <span className="text-[13px] font-semibold">{user.org.name}</span>
          <span className="text-xs text-muted">{TYPE_LABEL[user.org.type] ?? user.org.type}</span>
        </div>

        <nav aria-label="Main" className="flex flex-col gap-1">
          {MENU.filter((item) => item.roles.includes(user.role)).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex h-10 items-center gap-3 rounded-[10px] px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  isActive ? 'bg-primary-subtle text-primary' : 'text-muted hover:bg-canvas hover:text-ink'
                }`
              }
            >
              <SvgIcon src={item.icon} />
              {item.to === '/members' ? labels.MEMBER.many : item.to === '/teachers' ? labels.MANAGER.many : item.names?.[user.role] ?? item.label}
              {item.to === '/leave' && reviewer && pending > 0 && (
                <span className="ml-auto min-w-5 rounded-full bg-danger px-1.5 py-0.5 text-center text-xs font-semibold text-white tabular-nums"
                  aria-label={`${pending} waiting`}>
                  {pending}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="flex items-center gap-2.5 rounded-[10px] border border-line px-3 py-2.5">
        {/* The user card opens the Profile page (spec S20) */}
        <NavLink to="/profile" onClick={onNavigate}
          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-primary">
          <Avatar name={user.name} size="lg" />
          <div className="min-w-0">
            <div className="truncate text-[13px] font-semibold">{user.name}</div>
            <div className="text-xs text-muted">{labels[user.role].one}</div>
          </div>
        </NavLink>
        <button onClick={logout} aria-label="Log out" title="Log out"
          className="grid size-8 cursor-pointer place-items-center rounded-lg text-muted hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-primary">
          <SvgIcon src={logoutIcon} className="size-[18px]" />
        </button>
      </div>
    </aside>
  )
}
