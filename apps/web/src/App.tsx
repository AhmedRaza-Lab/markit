// Decides which page shows for each URL, and redirects based on login state.
import { lazy, Suspense, type ReactElement } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth/AuthContext'
import AppLayout from './components/AppLayout'

// Each page is downloaded the first time it is opened, so the first load stays small (code splitting).
const Attendance = lazy(() => import('./pages/Attendance'))
const SessionRecords = lazy(() => import('./pages/SessionRecords'))
const Classes = lazy(() => import('./pages/Classes'))
const ClassDetail = lazy(() => import('./pages/ClassDetail'))
const MyQr = lazy(() => import('./pages/MyQr'))
const SessionLive = lazy(() => import('./pages/SessionLive'))
const Today = lazy(() => import('./pages/Today'))
const Leave = lazy(() => import('./pages/Leave'))
const Home = lazy(() => import('./pages/Home'))
const Kiosk = lazy(() => import('./pages/Kiosk'))
const Students = lazy(() => import('./pages/Students'))
const Teachers = lazy(() => import('./pages/Teachers'))
const Reports = lazy(() => import('./pages/Reports'))
const Onboarding = lazy(() => import('./pages/Onboarding'))
const Settings = lazy(() => import('./pages/Settings'))
const Login = lazy(() => import('./pages/Login'))
const Profile = lazy(() => import('./pages/Profile'))
const NotFound = lazy(() => import('./pages/NotFound'))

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

function CheckInRedirect() {
  const { user } = useAuth()
  return <Navigate to={user?.role === 'MEMBER' ? '/my-qr' : '/today'} replace />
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
    <Suspense fallback={null}>
    <Routes>
      {/* Logged-in pages share the sidebar layout */}
      <Route element={<Private><AppLayout /></Private>}>
        <Route path="/" element={<Home />} />
        {/* Old address from the scan-the-class-QR flow: staff go to Today, students to My QR */}
        <Route path="/check-in" element={<CheckInRedirect />} />
        <Route path="/today" element={<RoleOnly roles={['ADMIN', 'MANAGER']}><Today /></RoleOnly>} />
        <Route path="/today/:sessionId" element={<RoleOnly roles={['ADMIN', 'MANAGER']}><SessionLive /></RoleOnly>} />
        <Route path="/classes" element={<RoleOnly roles={['ADMIN', 'MANAGER']}><Classes /></RoleOnly>} />
        <Route path="/classes/:id/:tab?" element={<RoleOnly roles={['ADMIN', 'MANAGER']}><ClassDetail /></RoleOnly>} />
        <Route path="/my-qr" element={<MyQr />} />
        <Route path="/members" element={<RoleOnly roles={['ADMIN']}><Students /></RoleOnly>} />
        <Route path="/teachers" element={<RoleOnly roles={['ADMIN']}><Teachers /></RoleOnly>} />
        <Route path="/attendance" element={<Attendance />} />
        <Route path="/attendance/:sessionId" element={<RoleOnly roles={['ADMIN', 'MANAGER']}><SessionRecords /></RoleOnly>} />
        <Route path="/leave" element={<Leave />} />
        <Route path="/reports/:type?" element={<RoleOnly roles={['ADMIN', 'MANAGER']}><Reports /></RoleOnly>} />
        <Route path="/settings/:tab?" element={<RoleOnly roles={['ADMIN']}><Settings /></RoleOnly>} />
        <Route path="/profile" element={<Profile />} />
        {/* Unknown address while logged in: 404 page inside the layout (spec S21) */}
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="/kiosk" element={<Kiosk />} />
      <Route path="/login" element={<Public><Login /></Public>} />
      <Route path="/onboarding" element={<OnboardingOnly><Onboarding /></OnboardingOnly>} />
    </Routes>
    </Suspense>
  )
}
