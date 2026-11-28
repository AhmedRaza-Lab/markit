// Left menu from the Figma "Sidebar" component. Which links show depends on the user's role.
import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../auth/AuthContext'
import homeIcon from '../assets/icons/home.svg'
import qrIcon from '../assets/icons/qr.svg'
import usersIcon from '../assets/icons/users.svg'
import calendarIcon from '../assets/icons/calendar.svg'
import planeIcon from '../assets/icons/plane.svg'
import chartIcon from '../assets/icons/chart.svg'
import settingsIcon from '../assets/icons/settings.svg'
import logoIcon from '../assets/icons/logo.svg'
import logoutIcon from '../assets/icons/logout.svg'

type Role = 'ADMIN' | 'MANAGER' | 'MEMBER'

// One row per menu item. `roles` = who sees it. (Roles in code stay ADMIN / MANAGER / MEMBER.)
const MENU: { to: string; label: string; icon: string; roles: Role[] }[] = [
  { to: '/', label: 'Dashboard', icon: homeIcon, roles: ['ADMIN', 'MANAGER', 'MEMBER'] },
  { to: '/check-in', label: 'Check-in', icon: qrIcon, roles: ['ADMIN', 'MANAGER', 'MEMBER'] },
  { to: '/members', label: 'Members', icon: usersIcon, roles: ['ADMIN'] },
  { to: '/attendance', label: 'Attendance', icon: calendarIcon, roles: ['ADMIN', 'MANAGER', 'MEMBER'] },
  { to: '/leave', label: 'Leave requests', icon: planeIcon, roles: ['ADMIN', 'MANAGER', 'MEMBER'] },
  { to: '/reports', label: 'Reports', icon: chartIcon, roles: ['ADMIN', 'MANAGER'] },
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

  const initials = user.name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <aside className="flex h-full w-[248px] flex-col justify-between border-r border-line bg-white px-4 py-6">
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-2.5 px-2">
          <div className="rounded-lg bg-primary p-1.5">
            <img src={logoIcon} alt="" className="size-5" />
          </div>
          <span className="text-xl font-bold">MarkIt</span>
        </div>

        <div className="flex flex-col gap-0.5 rounded-lg border border-line bg-canvas px-3 py-2.5">
          <span className="text-[11px] font-medium text-muted">Organization</span>
          <span className="text-[13px] font-semibold">{user.org.name}</span>
          <span className="text-xs text-muted">{TYPE_LABEL[user.org.type] ?? user.org.type}</span>
        </div>

        <nav className="flex flex-col gap-1">
          {MENU.filter((item) => item.roles.includes(user.role)).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                  isActive ? 'bg-primary-light text-primary' : 'text-muted hover:bg-canvas'
                }`
              }
            >
              <img src={item.icon} alt="" className="size-5" />
              {item.label}
              {item.to === '/leave' && pending > 0 && (
                <span className="ml-auto rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-white">{pending}</span>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="flex items-center gap-2.5 rounded-lg border border-line px-3 py-2.5">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-light text-[13px] font-semibold text-primary">
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-semibold">{user.name}</div>
          <div className="text-xs text-muted">{user.role === 'ADMIN' ? 'Admin' : user.role === 'MANAGER' ? 'Manager' : 'Member'}</div>
        </div>
        <button onClick={logout} aria-label="Log out" title="Log out" className="cursor-pointer">
          <img src={logoutIcon} alt="" className="size-[18px]" />
        </button>
      </div>
    </aside>
  )
}
