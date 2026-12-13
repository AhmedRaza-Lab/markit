// Round initials avatar. By default the colour comes from the name, so a person always gets the same one.
// `tone` colours it by attendance status, or "plain" light indigo (leave requests, user card).
const TINTS = [
  'bg-primary-subtle text-primary',
  'bg-success-subtle text-success-ink',
  'bg-warning-subtle text-warning-ink',
  'bg-accent-soft text-accent-ink',
  'bg-notyet-subtle text-notyet-ink',
  'bg-leave-subtle text-leave-ink',
]
export type AvatarTone = 'plain' | 'PRESENT' | 'LATE' | 'ABSENT' | 'LEAVE' | 'NOT_YET'
const TONES: Record<AvatarTone, string> = {
  plain: 'bg-primary-light text-primary-deep',
  PRESENT: 'bg-present-subtle text-present-ink',
  LATE: 'bg-warning-subtle text-warning-ink',
  ABSENT: 'bg-danger-subtle text-danger-ink',
  LEAVE: 'bg-leave-subtle text-leave-ink',
  NOT_YET: 'bg-notyet-subtle text-notyet-ink',
}
// `base` is the v2 size (36 px, 13 px bold initials)
const SIZES = { sm: 'size-6 text-2xs', md: 'size-8 text-xs', base: 'size-9 text-label font-bold', lg: 'size-10 text-sm', xl: 'size-[72px] text-2xl' }

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('')

export function Avatar({ name, size = 'md', tone }: { name: string; size?: keyof typeof SIZES; tone?: AvatarTone }) {
  let hash = 0
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return (
    <span aria-hidden className={`inline-grid shrink-0 place-items-center rounded-full font-semibold ${SIZES[size]} ${tone ? TONES[tone] : TINTS[hash % TINTS.length]}`}>
      {initials(name)}
    </span>
  )
}
