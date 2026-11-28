// Decides which page shows for each URL, and redirects based on login state.
import type { ReactElement } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth/AuthContext'
import Attendance from './pages/Attendance'
import AppLayout from './components/AppLayout'
import CheckIn from './pages/CheckIn'
import Leave from './pages/Leave'
import Home from './pages/Home'
import Kiosk from './pages/Kiosk'
import Members from './pages/Members'
import Reports from './pages/Reports'
import Onboarding from './pages/Onboarding'
import Settings from './pages/Settings'
import Login from './pages/Login'
import UiKit from './pages/UiKit'
import Profile from './pages/Profile'
import NotFound from './pages/NotFound'

// Only logged-in users may see this page; others go to /login.
// An admin whose organization is not set up yet is sent to /onboarding first.
function Private({ children }: { children: ReactElement }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (user.role === 'ADMIN' && !user.org.onboarded) return <Navigate to="/onboarding" replace />
  return children
}

// The onboarding page: only for an admin who has not finished it yet.
function OnboardingOnly({ children }: { children: ReactElement }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== 'ADMIN' || user.org.onboarded) return <Navigate to="/" replace />
  return children
}

// Hide a page from roles that should not see it (typing the URL sends them home). The API still checks the role too.
function RoleOnly({ roles, children }: { roles: string[]; children: ReactElement }) {
  const { user } = useAuth()
  return user && roles.includes(user.role) ? children : <Navigate to="/" replace />
}

// Login is for logged-out users; if already logged in, go home.
function Public({ children }: { children: ReactElement }) {
  const { user } = useAuth()
  return user ? <Navigate to="/" replace /> : children
}

export default function App() {
  const { loading } = useAuth()
  if (loading) return null // wait until we know if the cookie is valid (avoids a flash of the login page)

  return (
    <Routes>
      {/* Logged-in pages share the sidebar layout */}
      <Route element={<Private><AppLayout /></Private>}>
        <Route path="/" element={<Home />} />
        <Route path="/check-in" element={<CheckIn />} />
        <Route path="/members" element={<RoleOnly roles={['ADMIN']}><Members /></RoleOnly>} />
        <Route path="/attendance" element={<Attendance />} />
        <Route path="/leave" element={<Leave />} />
        <Route path="/reports" element={<RoleOnly roles={['ADMIN', 'MANAGER']}><Reports /></RoleOnly>} />
        <Route path="/settings" element={<RoleOnly roles={['ADMIN']}><Settings /></RoleOnly>} />
        <Route path="/profile" element={<Profile />} />
        {/* Unknown address while logged in: 404 page inside the layout (spec S21) */}
        <Route path="*" element={<NotFound />} />
        {/* Temporary, design branch only: shared components preview */}
        <Route path="/ui-kit" element={<UiKit />} />
      </Route>
      <Route path="/kiosk" element={<Kiosk />} />
      <Route path="/login" element={<Public><Login /></Public>} />
      <Route path="/onboarding" element={<OnboardingOnly><Onboarding /></OnboardingOnly>} />
    </Routes>
  )
}
