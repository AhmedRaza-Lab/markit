// Number card from the Figma kit: tinted icon square + label, big number, and a coloured note line.
// `lead` = the one highlighted card (brand gradient), used for the attendance rate.
import { Icon, type IconName } from './Icon'

type Tone = 'primary' | 'success' | 'warning' | 'danger' | 'leave'
const TONE: Record<Tone, string> = {
  primary: 'bg-primary-subtle text-primary',
  success: 'bg-success-subtle text-success',
  warning: 'bg-warning-subtle text-warning',
  danger: 'bg-danger-subtle text-danger',
  leave: 'bg-leave-subtle text-leave',
}
const NOTE: Record<'good' | 'bad' | 'muted', string> = { good: 'text-success', bad: 'text-danger', muted: 'text-muted' }

type Props = {
  label: string
  value: string | number
  hint?: string // note line under the number
  hintTone?: 'good' | 'bad' | 'muted'
  icon?: IconName
  tone?: Tone
  lead?: boolean
}

export function StatCard({ label, value, hint, hintTone = 'muted', icon, tone = 'primary', lead }: Props) {
  if (lead)
    return (
      <div className="bg-brand-gradient flex flex-col gap-3 rounded-2xl p-6 text-white">
        <div className="flex items-center gap-2.5">
          {icon && <span className="grid size-8 place-items-center rounded-lg bg-white/15"><Icon name={icon} className="size-4" /></span>}
          <span className="text-[13px] font-medium text-white/80">{label}</span>
        </div>
        <span className="text-[32px] leading-tight font-bold tabular-nums">{value}</span>
        {hint && <span className="text-xs text-white/80">{hint}</span>}
      </div>
    )
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-6 max-md:p-4">
      <div className="flex items-center gap-2.5">
        {icon && <span className={`grid size-8 place-items-center rounded-lg ${TONE[tone]}`}><Icon name={icon} className="size-4" /></span>}
        <span className="text-[13px] font-medium text-muted">{label}</span>
      </div>
      <span className="text-[32px] leading-tight font-bold tabular-nums">{value}</span>
      {hint && <span className={`text-xs font-medium ${NOTE[hintTone]}`}>{hint}</span>}
    </div>
  )
}
