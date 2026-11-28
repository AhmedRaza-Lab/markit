// Page frame for logged-in pages: sidebar on the left, the current page on the right (<Outlet />).
// On phones the sidebar is hidden and opens from a menu button.
import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'

export default function AppLayout() {
  const [open, setOpen] = useState(false) // only matters on small screens

  return (
    <div className="flex min-h-screen">
      {/* Desktop: always visible. Mobile: slides in over the page. */}
      <div
        className={`fixed inset-y-0 left-0 z-30 transition-transform md:sticky md:top-0 md:h-screen md:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <Sidebar onNavigate={() => setOpen(false)} />
      </div>
      {open && <div className="fixed inset-0 z-20 bg-black/30 md:hidden" onClick={() => setOpen(false)} />}

      <div className="min-w-0 flex-1">
        <header className="flex items-center gap-3 border-b border-line bg-white px-4 py-3 md:hidden">
          <button onClick={() => setOpen(true)} aria-label="Open menu" className="cursor-pointer text-2xl leading-none">
            ☰
          </button>
          <span className="font-bold">MarkIt</span>
        </header>
        <main className="p-6 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
