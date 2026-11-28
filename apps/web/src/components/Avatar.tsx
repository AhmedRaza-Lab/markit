// Round initials avatar (Figma lists). The colour comes from the name, so a person always gets the same one.
const TINTS = [
  'bg-primary-subtle text-primary',
  'bg-success-subtle text-success',
  'bg-warning-subtle text-warning',
  'bg-purple-50 text-purple-700',
  'bg-danger-subtle text-danger',
  'bg-sky-50 text-sky-700',
]
const SIZES = { sm: 'size-6 text-[10px]', md: 'size-8 text-xs', lg: 'size-10 text-sm', xl: 'size-[72px] text-2xl' }

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('')

export function Avatar({ name, size = 'md' }: { name: string; size?: keyof typeof SIZES }) {
  let hash = 0
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return (
    <span aria-hidden className={`inline-grid shrink-0 place-items-center rounded-full font-semibold ${SIZES[size]} ${TINTS[hash % TINTS.length]}`}>
      {initials(name)}
    </span>
  )
}
