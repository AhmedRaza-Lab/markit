// Shared look of Login and Signup: blue brand panel on the left, the form on the right.
// On phones the blue panel is hidden and only the form shows.
import type { ReactNode } from 'react'

const features = [
  'QR code & ID / roll number check-in',
  'Live dashboard for admins and teachers',
  'Monthly reports & Excel export',
]

function Check({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 12 9" fill="none" stroke="currentColor" strokeWidth="1.67" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M1 4.5 4.2 7.5 11 1" />
    </svg>
  )
}

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-[44.4%] flex-col justify-between bg-primary px-16 py-14 text-white lg:flex">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg bg-white text-primary">
            <Check className="size-3.5" />
          </span>
          <span className="text-xl font-bold">MarkIt</span>
        </div>

        <div className="flex max-w-[480px] flex-col gap-5">
          <h2 className="text-[44px] leading-[1.15] font-bold">Attendance in one scan.</h2>
          <p className="max-w-[460px] text-[17px] leading-normal text-primary-light">
            Schools, colleges and offices use MarkIt to replace paper registers with QR &amp; ID check-in — and get live reports.
          </p>
          <ul className="flex flex-col gap-3.5">
            {features.map((f) => (
              <li key={f} className="flex items-center gap-2.5 text-sm font-medium">
                <span className="flex size-6 items-center justify-center rounded-full bg-primary-dark">
                  <Check className="size-2.5" />
                </span>
                {f}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-[13px]">© 2026 MarkIt · Privacy · Terms</p>
      </aside>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="flex w-full max-w-[400px] flex-col gap-5">
          <div className="flex flex-col gap-3.5">
            <h1 className="text-[30px] leading-tight font-bold">{title}</h1>
            <p className="text-[15px] text-muted">{subtitle}</p>
          </div>
          {children}
        </div>
      </main>
    </div>
  )
}
