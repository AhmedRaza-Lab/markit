// Left menu (Design System v3): deep indigo gradient, logo, organization card, menu by role with a white count badge
// on Leave requests, and the user card (avatar, name, role label, sign out) at the bottom.
// Desktop can collapse it to a 72 px icon rail with the M symbol (remembered in this browser); the phone drawer is always full.
import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { api } from '../lib/api'
import { roleLabels } from '../lib/labels'
import { useAuth } from '../auth/AuthContext'
import { Avatar } from './Avatar'
import { DsIcon, type DsIconName } from './ds/icons'
import { LiveNow } from './ds/LiveNow'
import { Logo } from './Logo'

type Role = 'ADMIN' | 'MANAGER' | 'MEMBER'

// One row per menu item. `roles` = who sees it. `names` = a different label for some roles
// (teachers see "My classes", members see "Home" / "History" / "Leave"; Students / Teachers use the organization's labels).
const MENU: { to: string; label: string; names?: Partial<Record<Role, string>>; icon: DsIconName; roles: Role[] }[] = [
  { to: '/', label: 'Dashboard', names: { MEMBER: 'Home' }, icon: 'dashboard', roles: ['ADMIN', 'MANAGER', 'MEMBER'] },
  { to: '/today', label: 'Today', icon: 'today', roles: ['ADMIN', 'MANAGER'] },
  { to: '/my-qr', label: 'My QR', icon: 'today', roles: ['MEMBER'] },
  { to: '/classes', label: 'Classes', names: { MANAGER: 'My classes' }, icon: 'classes', roles: ['ADMIN', 'MANAGER'] },
  { to: '/members', label: 'Students', icon: 'students', roles: ['ADMIN'] },
  { to: '/teachers', label: 'Teachers', icon: 'teachers', roles: ['ADMIN'] },
  { to: '/attendance', label: 'Attendance', names: { MEMBER: 'History' }, icon: 'calendar', roles: ['ADMIN', 'MANAGER', 'MEMBER'] },
  { to: '/reports', label: 'Reports', icon: 'reports', roles: ['ADMIN', 'MANAGER'] },
  { to: '/leave', label: 'Leave requests', names: { MEMBER: 'Leave' }, icon: 'leave', roles: ['ADMIN', 'MANAGER', 'MEMBER'] },
  { to: '/settings', label: 'Settings', icon: 'settings', roles: ['ADMIN'] },
]

const COLLAPSE_KEY = 'markit.sidebar.collapsed'

// True on screens 768 px and wider (where the sidebar is fixed on the left, not a drawer)
function useDesktop() {
  const query = '(min-width: 768px)'
  const [desktop, setDesktop] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const onChange = () => setDesktop(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return desktop
}

const TYPE_LABEL: Record<string, string> = { SCHOOL: 'School', COLLEGE: 'College', OFFICE: 'Office', OTHER: 'Other' }

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth()
  const [pending, setPending] = useState(0) // leave requests waiting for review (admin / teacher)
  const location = useLocation()
  const reviewer = user?.role === 'ADMIN' || user?.role === 'MANAGER'
  const desktop = useDesktop()
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1')
  const mini = collapsed && desktop // the icon-only rail
  const toggle = () => {
    localStorage.setItem(COLLAPSE_KEY, collapsed ? '0' : '1')
    setCollapsed(!collapsed)
  }

  // Refresh the badge when the page changes, or when a page approves / rejects / undoes something.
  useEffect(() => {
    if (!reviewer) return
    const load = () => api<{ count: number }>('/leaves/pending-count').then((r) => setPending(r.count)).catch(() => {})
    load()
    window.addEventListener('leaves-changed', load)
    return () => window.removeEventListener('leaves-changed', load)
  }, [reviewer, location.pathname])

  if (!user) return null
  const labels = roleLabels(user.org.type)
  const labelOf = (item: (typeof MENU)[number]) =>
    item.to === '/members' ? labels.MEMBER.many : item.to === '/teachers' ? labels.MANAGER.many : item.names?.[user.role] ?? item.label

  return (
    <aside className={`bg-nav-gradient flex h-full flex-col gap-6 overflow-y-auto py-6 text-white transition-[width] duration-200 ${
      mini ? 'w-[72px] px-3' : 'w-[248px] px-4'}`}>
      <div className={`flex items-center ${mini ? 'flex-col gap-3' : 'justify-between gap-2 px-2'}`}>
        <Logo tone="dark" symbol={mini} className="h-9" />
        {desktop && (
          <button onClick={toggle} aria-label={mini ? 'Expand sidebar' : 'Collapse sidebar'} title={mini ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!mini}
            className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-on-dark transition-colors hover:bg-white/12 hover:text-white">
            <DsIcon name="panel" className="size-[18px]" />
          </button>
        )}
      </div>

      {!mini && (
        <div className="flex flex-col gap-0.5 rounded-panel bg-white/12 px-3.5 py-3">
          <span className="text-xs text-on-dark">Organization</span>
          <span className="text-sm font-semibold">{user.org.name}</span>
          <span className="text-xs text-on-dark">{TYPE_LABEL[user.org.type] ?? user.org.type}</span>
        </div>
      )}

      <nav aria-label="Main" className="flex flex-col gap-1">
        {MENU.filter((item) => item.roles.includes(user.role)).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            onClick={onNavigate}
            title={mini ? labelOf(item) : undefined}
            aria-label={mini ? labelOf(item) : undefined}
            className={({ isActive }) =>
              `relative flex h-11 items-center gap-3 rounded-control text-sm transition-colors ${mini ? 'justify-center' : 'px-3'} ${
                isActive ? 'bg-white/20 font-semibold shadow-[inset_3px_0_0_#fff]' : 'font-medium hover:bg-white/12'
              }`
            }
          >
            <DsIcon name={item.icon} />
            {!mini && <span className="flex-1">{labelOf(item)}</span>}
            {mini && item.to === '/leave' && reviewer && pending > 0 && (
              <span className="absolute top-2 right-2.5 size-2 rounded-full bg-white" aria-label={`${pending} waiting`} />
            )}
            {!mini && item.to === '/leave' && reviewer && pending > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-control bg-white px-1.5 text-xs font-bold text-primary-deep tabular-nums"
                aria-label={`${pending} waiting`}>
                {pending}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Fills the space between the menu and the user card with what is happening now */}
      <div className="flex flex-1 flex-col justify-end">{reviewer && !mini && <LiveNow onNavigate={onNavigate} />}</div>

      <div className={`flex items-center rounded-panel bg-white/12 ${mini ? 'flex-col gap-2 py-3' : 'gap-3 p-3'}`}>
        {/* The user card opens the Profile page */}
        <NavLink to="/profile" onClick={onNavigate} title={mini ? user.name : undefined}
          className={`flex min-w-0 items-center gap-3 rounded-lg ${mini ? '' : 'flex-1'}`}>
          <Avatar name={user.name} size="base" tone="plain" />
          {!mini && (
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-semibold">{user.name}</span>
              <span className="text-xs text-on-dark">{labels[user.role].one}</span>
            </span>
          )}
        </NavLink>
        <button onClick={logout} aria-label="Sign out" title="Sign out"
          className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-lg text-white transition-colors hover:bg-white/12">
          <DsIcon name="signOut" className="size-[18px]" />
        </button>
      </div>
    </aside>
  )
}
