// Shows one of the icon files exported from Figma (src/assets/icons) in the current text colour.
// A CSS mask is used instead of <img>, so the icon takes the brand colour on the active menu item like in Figma.
export function SvgIcon({ src, className = 'size-5' }: { src: string; className?: string }) {
  // Vite turns small SVGs into data: URLs, so the url must be quoted.
  const mask = `url("${src}") center / contain no-repeat`
  return (
    <span aria-hidden className={`inline-block shrink-0 bg-current ${className}`}
      style={{ mask, WebkitMask: mask }} />
  )
}
