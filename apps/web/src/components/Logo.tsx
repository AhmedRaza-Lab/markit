// The MarkIt logo, used everywhere the brand shows (sign-in, sidebar, phone header, kiosk, onboarding).
// tone="light" is for white backgrounds (indigo text); tone="dark" is for the indigo panels (white letters, green check).
// The image files live in public/brand/ (from the owner's logo pack).

type Props = { tone?: 'light' | 'dark'; className?: string }

export function Logo({ tone = 'light', className = 'h-9' }: Props) {
  const src = tone === 'dark' ? '/brand/logo-white.png' : '/brand/logo.png'
  return <img src={src} alt="MarkIt" className={`w-fit max-w-full shrink-0 object-contain select-none ${className}`} draggable={false} />
}
