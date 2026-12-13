// Page frame for logged-in pages: sidebar on the left, the current page on the right (<Outlet />).
// Phones: admins and teachers open the sidebar from a menu button; members get the bottom tab bar instead (ADR-013).
import { Suspense, useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { ErrorBoundary } from './ErrorBoundary'
import { Icon } from './Icon'
import { MobileTabBar } from './MobileTabBar'
import { Sidebar } from './Sidebar'
import { useToast } from './Toast'
import { Logo } from './Logo'
import { Skeleton } from './States'

export default function AppLayout() {
  const { user } = useAuth()
  const toast = useToast()
  const [open, setOpen] = useState(false) // drawer state, only matters on small screens
  const [down, setDown] = useState(false) // the API can't be reached (events come from lib/api.ts)
  const member = user?.role === 'MEMBER'

  useEffect(() => {
    const onDown = () => setDown(true)
    const onUp = () => setDown(false)
    const onExpired = () => toast.info('Your session ended. Log in again.')
    window.addEventListener('server-down', onDown)
    window.addEventListener('server-up', onUp)
    window.addEventListener('session-expired', onExpired)
    return () => {
      window.removeEventListener('server-down', onDown)
      window.removeEventListener('server-up', onUp)
      window.removeEventListener('session-expired', onExpired)
    }
  }, [toast])

  return (
    <div className="flex min-h-screen">
      {/* Desktop: always visible. Phone: slides in over the page (admins and teachers only). */}
      <div
        className={`fixed inset-y-0 left-0 z-40 transition-transform md:sticky md:top-0 md:h-screen md:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        } ${member ? 'max-md:hidden' : ''}`}
      >
        <Sidebar onNavigate={() => setOpen(false)} />
      </div>
      {open && <div className="fixed inset-0 z-30 bg-ink/40 md:hidden" onClick={() => setOpen(false)} />}

      <div className="min-w-0 flex-1">
        {!member && (
          // Phone top bar in the sidebar's colours (v2); the menu button opens the sidebar as a drawer
          <header className="bg-nav-gradient sticky top-0 z-20 flex items-center gap-3 px-4 py-3 text-white md:hidden">
            <button onClick={() => setOpen(true)} aria-label="Open menu"
              className="grid size-10 cursor-pointer place-items-center rounded-control hover:bg-white/12">
              <Icon name="menu" />
            </button>
            <Logo tone="dark" className="h-8" />
          </header>
        )}
        {/* Members on phones: extra bottom space so the tab bar never covers the page */}
        {down && (
          <div role="alert" className="flex items-center gap-3 border-b border-danger/30 bg-danger-subtle px-8 py-2.5 text-sm text-danger max-md:px-4">
            <Icon name="alert" className="size-4" />
            <span className="flex-1">Can't reach MarkIt. Check that the server is running.</span>
            <button type="button" onClick={() => location.reload()} className="font-semibold hover:underline">Retry</button>
          </div>
        )}
        <main className={`p-8 max-md:p-4 ${member ? 'max-md:pb-24' : ''}`}>
          <ErrorBoundary>
            {/* pages load on first visit; a short skeleton shows meanwhile, the sidebar stays */}
            <Suspense fallback={<div aria-busy="true" className="space-y-3"><Skeleton className="h-8 w-56" /><Skeleton className="h-40 w-full" /></div>}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>

      {member && <MobileTabBar />}
    </div>
  )
}
