// Shows a QR from the API's SVG text (we draw every character of it, so it is safe to inject).
// `size` is the box in px; the QR has a quiet zone built in and is always black on white so cameras read it.
export function QrDisplay({ svg, size = 160, label }: { svg: string; size?: number; label: string }) {
  return (
    <div role="img" aria-label={label} style={{ width: size, maxWidth: '100%', aspectRatio: '1' }} className="shrink-0 overflow-hidden rounded-panel border border-line bg-white [&>svg]:size-full"
      dangerouslySetInnerHTML={{ __html: svg }} />
  )
}
