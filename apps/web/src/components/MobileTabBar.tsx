// Bottom tab bar for members on phones (ADR-013): Home, My QR, History, Profile, with the v2 line icons.
// Only shown below 768 px; on bigger screens members keep the sidebar.
import { NavLink } from 'react-router-dom'
import { DsIcon } from './ds/icons'
import { Icon } from './Icon'

const TABS = [
  { to: '/', label: 'Home', icon: <DsIcon name="dashboard" className="size-6" /> },
  { to: '/my-qr', label: 'My QR', icon: <DsIcon name="today" className="size-6" /> },
  { to: '/attendance', label: 'History', icon: <DsIcon name="calendar" className="size-6" /> },
  { to: '/profile', label: 'Profile', icon: <Icon name="user" className="size-6" /> },
]

export function MobileTabBar() {
  return (
    <nav aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-1px_2px_rgb(15_42_107/0.04)] md:hidden">
      {TABS.map((t) => (
        <NavLink key={t.to} to={t.to} end={t.to === '/'}
          className={({ isActive }) =>
            `flex h-16 flex-col items-center justify-center gap-1 text-xs ${
              isActive ? 'font-semibold text-primary-dark shadow-[inset_0_3px_0_var(--color-primary)]' : 'font-medium text-muted'
            }`
          }>
          {t.icon}
          {t.label}
        </NavLink>
      ))}
    </nav>
  )
}
