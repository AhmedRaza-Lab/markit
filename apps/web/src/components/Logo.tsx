// The MarkIt logo, used everywhere the brand shows (sign-in, sidebar, phone header, kiosk, onboarding).
// tone="light" is for white backgrounds (indigo text); tone="dark" is for the indigo panels (white letters, green check).
// symbol = only the M-with-tick mark (collapsed sidebar). Image files live in public/brand/ (owner's logo pack;
// symbol-white.png is cut from logo-white.png).

type Props = { tone?: 'light' | 'dark'; symbol?: boolean; className?: string }

export function Logo({ tone = 'light', symbol = false, className = 'h-9' }: Props) {
  const name = symbol ? 'symbol' : 'logo'
  const src = tone === 'dark' ? `/brand/${name}-white.png` : `/brand/${name}.png`
  return <img src={src} alt="MarkIt" className={`w-fit max-w-full shrink-0 object-contain select-none ${className}`} draggable={false} />
}
