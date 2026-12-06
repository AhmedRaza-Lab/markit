// Shared look of the Login page (Figma Auth page): blue brand panel on the left, the form on the right.
// On phones the blue panel is hidden; a small logo sits above the form and a footer line below it.
import { DsIcon } from './ds/icons'
import type { ReactNode } from 'react'
import { Icon } from './Icon'

const features = [
  'QR code & ID / roll number check-in',
  'Live dashboard for admins and teachers',
  'Monthly reports & Excel export',
]

// The MarkIt mark: a check in a rounded square. `inverted` = white square with a blue check (for the blue panel).
function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className={`grid size-9 place-items-center rounded-[10px] ${inverted ? "bg-white text-primary" : "bg-primary text-white"}`}>
        <DsIcon name="check" stroke={3} />
      </span>
      <span className="text-[22px] font-extrabold tracking-[-0.02em]">MarkIt</span>
    </div>
  )
}

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const year = new Date().getFullYear()

  return (
    <div className="flex min-h-screen bg-canvas">
      <aside className="bg-nav-gradient hidden w-[44.4%] max-w-[640px] flex-col justify-between px-16 py-14 text-white lg:flex">
        <Logo inverted />

        <div className="flex max-w-[480px] flex-col gap-5">
          <h2 className="text-[44px] leading-[1.15] font-extrabold tracking-[-0.02em]">Attendance in one scan.</h2>
          <p className="max-w-[460px] text-[17px] leading-normal text-on-dark">
            Schools, colleges and offices use MarkIt to replace paper registers with QR and ID check-in, and get live reports.
          </p>
          <ul className="flex flex-col gap-3.5">
            {features.map((f) => (
              <li key={f} className="flex items-center gap-2.5 text-sm font-medium">
                <span className="grid size-6 place-items-center rounded-full bg-white/15">
                  <Icon name="check" className="size-3.5" />
                </span>
                {f}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-[13px] text-on-dark tabular-nums">© {year} MarkIt</p>
      </aside>

      <main className="flex flex-1 flex-col items-center justify-center gap-10 px-4 py-10">
        <div className="flex w-full max-w-[400px] flex-col gap-6">
          <div className="lg:hidden">
            <Logo />
          </div>
          <div className="flex flex-col gap-2">
            <h1 className="text-[30px] leading-tight font-bold tracking-[-0.02em]">{title}</h1>
            <p className="text-[15px] text-muted">{subtitle}</p>
          </div>
          {children}
        </div>
        <p className="text-xs text-muted tabular-nums lg:hidden">© {year} MarkIt</p>
      </main>
    </div>
  )
}
