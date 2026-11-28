// Bottom tab bar for members on phones (Figma "Mobile Tab Bar", ADR-013): Home (QR), Scan, History, Profile.
// Only shown below 768 px; on bigger screens members keep the sidebar.
import { NavLink } from 'react-router-dom'
import { Icon } from './Icon'
import { SvgIcon } from './SvgIcon'
import homeIcon from '../assets/icons/home.svg'
import qrIcon from '../assets/icons/qr.svg'
import calendarIcon from '../assets/icons/calendar.svg'

const TABS = [
  { to: '/', label: 'Home', icon: <SvgIcon src={homeIcon} className="size-6" /> },
  { to: '/check-in', label: 'Scan', icon: <SvgIcon src={qrIcon} className="size-6" /> },
  { to: '/attendance', label: 'History', icon: <SvgIcon src={calendarIcon} className="size-6" /> },
  { to: '/profile', label: 'Profile', icon: <Icon name="user" className="size-6" /> },
]

export function MobileTabBar() {
  return (
    <nav aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
      {TABS.map((t) => (
        <NavLink key={t.to} to={t.to} end={t.to === '/'}
          className={({ isActive }) =>
            `flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${
              isActive ? 'text-primary' : 'text-muted'
            }`
          }>
          {t.icon}
          {t.label}
        </NavLink>
      ))}
    </nav>
  )
}
