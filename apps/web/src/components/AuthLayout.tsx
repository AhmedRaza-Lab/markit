// Sign-in screen frame (rebuilt 2026-12-08, brand colours from the logo 2026-12-13).
// Desktop: deep indigo panel on the left with the headline inside scan-frame corners (the same brackets as the
// camera scanner in the app), the form on white on the right. Phone: a short indigo header, then the form on a white sheet.
import type { ReactNode } from 'react'
import { Logo } from './Logo'

// The headline framed like a QR code in the scanner. One white line sweeps down once when the page opens.
function ScanHeadline({ className = '' }: { className?: string }) {
  const corner = 'absolute size-6 border-white max-lg:size-5'
  return (
    <div className={`relative w-fit px-7 py-6 max-lg:px-5 max-lg:py-4 ${className}`}>
      <style>{`
        @keyframes markit-login-scan { from { top: 8%; opacity: 1; } to { top: 92%; opacity: 0; } }
        @media (prefers-reduced-motion: no-preference) {
          .markit-login-scan { animation: markit-login-scan 1.4s ease-in-out 0.3s both; }
        }
        @media (prefers-reduced-motion: reduce) { .markit-login-scan { display: none; } }
      `}</style>
      <span aria-hidden className={`${corner} top-0 left-0 rounded-tl-lg border-t-[3px] border-l-[3px]`} />
      <span aria-hidden className={`${corner} top-0 right-0 rounded-tr-lg border-t-[3px] border-r-[3px]`} />
      <span aria-hidden className={`${corner} bottom-0 left-0 rounded-bl-lg border-b-[3px] border-l-[3px]`} />
      <span aria-hidden className={`${corner} right-0 bottom-0 rounded-br-lg border-r-[3px] border-b-[3px]`} />
      <span aria-hidden className="markit-login-scan absolute inset-x-3 top-[92%] h-0.5 rounded-full bg-brand-green opacity-0 shadow-[0_0_12px_var(--color-brand-green)]" />
      <h2 className="text-[72px] leading-[1.02] font-display font-semibold tracking-[-0.03em] max-2xl:text-[64px] max-xl:text-[52px] max-lg:text-[34px] max-lg:leading-[1.08]">
        Attendance
        <br />
        in <span className="text-brand-green">one scan.</span>
      </h2>
    </div>
  )
}

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const year = new Date().getFullYear()

  return (
    <div className="flex min-h-screen bg-white max-lg:flex-col">
      {/* Indigo side: logo, framed headline, how scanning works. Below 1024 px it becomes a centred header. */}
      <aside className="bg-nav-gradient flex w-[46%] max-w-[680px] min-w-[480px] flex-col justify-between px-16 py-14 text-white max-xl:px-12 max-lg:w-full max-lg:max-w-none max-lg:min-w-0 max-lg:items-center max-lg:gap-6 max-lg:px-5 max-lg:pt-7 max-lg:pb-12 max-lg:text-center">
        <Logo tone="dark" className="h-12 max-lg:h-10" />
        <div className="flex flex-col gap-8 max-lg:items-center max-lg:gap-4">
          <ScanHeadline className="-ml-7 max-lg:mx-auto" />
          <p className="max-w-[420px] text-[17px] leading-relaxed text-on-dark max-lg:max-w-[440px] max-lg:text-md max-sm:hidden">
            Students show the QR on their card or phone. Teachers and gate kiosks scan it, and the register fills itself.
          </p>
        </div>
        <p className="text-label text-on-dark tabular-nums max-lg:hidden">© {year} MarkIt</p>
      </aside>

      {/* Form side: white, left-aligned column, vertically centred on desktop; a rounded sheet with a centred 480 px column below 1024 px */}
      <main className="relative flex flex-1 flex-col justify-center px-12 py-14 max-lg:-mt-6 max-lg:justify-start max-lg:rounded-t-[24px] max-lg:bg-white max-lg:px-5 max-lg:pt-8 max-lg:pb-10">
        <div className="mx-auto flex w-full max-w-[420px] flex-col gap-8 max-lg:max-w-[480px] max-lg:gap-6">
          <div className="flex flex-col gap-2">
            <h1 className="text-title font-display font-semibold tracking-[-0.02em] max-sm:text-[28px]">{title}</h1>
            <p className="text-md leading-normal text-muted">{subtitle}</p>
          </div>
          {children}
        </div>
        <p className="mt-10 text-center text-xs text-muted tabular-nums lg:hidden">© {year} MarkIt</p>
      </main>
    </div>
  )
}
