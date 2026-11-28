// Row of Mon–Sun toggle buttons (Figma "Working days"). `value` is a list like ['MON', 'TUE'].
const DAYS = [
  { value: 'MON', label: 'Mon' },
  { value: 'TUE', label: 'Tue' },
  { value: 'WED', label: 'Wed' },
  { value: 'THU', label: 'Thu' },
  { value: 'FRI', label: 'Fri' },
  { value: 'SAT', label: 'Sat' },
  { value: 'SUN', label: 'Sun' },
]

export function WorkingDays({ value, onChange, error }: { value: string[]; onChange: (days: string[]) => void; error?: string }) {
  const toggle = (day: string) => onChange(value.includes(day) ? value.filter((d) => d !== day) : [...value, day])

  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13px] font-medium">Working days</span>
      <div className="flex flex-wrap gap-2">
        {DAYS.map((d) => (
          <button
            key={d.value}
            type="button"
            onClick={() => toggle(d.value)}
            className={`h-9 w-14 cursor-pointer rounded-lg text-[13px] font-semibold ${
              value.includes(d.value) ? 'bg-primary text-white' : 'border border-line bg-white text-muted'
            }`}
          >
            {d.label}
          </button>
        ))}
      </div>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  )
}
