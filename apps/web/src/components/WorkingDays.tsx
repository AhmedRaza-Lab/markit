// Row of Mon–Sun toggle buttons (Figma "Working days"). `value` is a list like ['MON', 'TUE'].
// Each button says if it is on with aria-pressed, so screen readers announce "pressed".
const DAYS = [
  { value: 'MON', label: 'Mon', full: 'Monday' },
  { value: 'TUE', label: 'Tue', full: 'Tuesday' },
  { value: 'WED', label: 'Wed', full: 'Wednesday' },
  { value: 'THU', label: 'Thu', full: 'Thursday' },
  { value: 'FRI', label: 'Fri', full: 'Friday' },
  { value: 'SAT', label: 'Sat', full: 'Saturday' },
  { value: 'SUN', label: 'Sun', full: 'Sunday' },
]

type Props = { value: string[]; onChange: (days: string[]) => void; error?: string; label?: string; hideLabel?: boolean }

export function WorkingDays({ value, onChange, error, label = 'Working days', hideLabel = false }: Props) {
  const toggle = (day: string) => onChange(value.includes(day) ? value.filter((d) => d !== day) : [...value, day])

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className={hideLabel ? 'sr-only' : 'mb-2 text-[13px] font-medium text-ink'}>{label}</legend>
      <div className="flex flex-wrap gap-2">
        {DAYS.map((d) => {
          const on = value.includes(d.value)
          return (
            <button
              key={d.value}
              type="button"
              aria-pressed={on}
              aria-label={d.full}
              onClick={() => toggle(d.value)}
              className={`h-9 w-14 cursor-pointer rounded-lg border text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary max-md:h-11 ${
                on ? 'border-primary bg-primary text-white' : 'border-line-strong bg-white text-muted hover:text-ink'
              }`}
            >
              {d.label}
            </button>
          )
        })}
      </div>
      {error && <p className="text-xs text-danger">{error}</p>}
    </fieldset>
  )
}
