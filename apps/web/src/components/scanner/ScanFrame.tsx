// The camera viewfinder on the dark scan screen (Figma 08): four white corner brackets and a green scan line.
// The camera picture (html5-qrcode) is drawn into `children`. With `dim` the brackets turn grey and the line hides,
// like the Figma result screens. The line only moves when the user allows motion (prefers-reduced-motion).
import type { ReactNode } from 'react'

// One L-shaped corner. `pos` places it; the border sides make the L.
const CORNERS = [
  'top-0 left-0 border-t-4 border-l-4 rounded-tl-md',
  'top-0 right-0 border-t-4 border-r-4 rounded-tr-md',
  'bottom-0 left-0 border-b-4 border-l-4 rounded-bl-md',
  'bottom-0 right-0 border-b-4 border-r-4 rounded-br-md',
]

export function ScanFrame({ children, dim = false }: { children?: ReactNode; dim?: boolean }) {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[260px]">
      {/* Keyframes for the scan line. Kept here so the effect stays in one file. */}
      <style>{`
        @keyframes markit-scanline { 0%, 100% { top: 12%; } 50% { top: 88%; } }
        @media (prefers-reduced-motion: no-preference) {
          .markit-scanline { animation: markit-scanline 2.4s ease-in-out infinite; }
        }
      `}</style>

      {/* Camera picture, clipped to the frame. The library's own grey overlay is hidden. */}
      <div className="absolute inset-3 overflow-hidden rounded-lg [&_#qr-shaded-region]:hidden [&_video]:h-full! [&_video]:w-full! [&_video]:object-cover">
        {children}
      </div>

      {CORNERS.map((c) => (
        <span key={c} aria-hidden className={`absolute size-12 ${c} ${dim ? 'border-white/40' : 'border-white'}`} />
      ))}

      {!dim && (
        <span aria-hidden className="markit-scanline absolute inset-x-2 top-1/2 h-0.5 rounded-full bg-brand-green shadow-[0_0_8px_var(--color-brand-green)]" />
      )}
    </div>
  )
}
