// On-screen number pad for the kiosk (Figma 05): keys 1–9, Clear, 0 and backspace, 72 px tall.
// It only reports which key was pressed; the kiosk page decides what to do with the typed ID.

type Props = { onDigit: (digit: string) => void; onClear: () => void; onBackspace: () => void; disabled?: boolean }

const keyClass =
  'h-[72px] cursor-pointer rounded-panel border text-[26px] font-medium tabular-nums transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-primary-subtle disabled:cursor-not-allowed disabled:opacity-50'

export function Numpad({ onDigit, onClear, onBackspace, disabled }: Props) {
  return (
    <div className="grid grid-cols-3 gap-3">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
        <button key={d} type="button" disabled={disabled} onClick={() => onDigit(d)} className={`${keyClass} border-line bg-white text-ink hover:bg-primary-subtle`}>
          {d}
        </button>
      ))}
      <button type="button" disabled={disabled} onClick={onClear} className={`${keyClass} border-line bg-surface-muted text-base font-semibold text-muted hover:text-ink`}>
        Clear
      </button>
      <button type="button" disabled={disabled} onClick={() => onDigit('0')} className={`${keyClass} border-line bg-white text-ink hover:bg-primary-subtle`}>
        0
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={onBackspace}
        aria-label="Delete last character"
        className={`${keyClass} grid place-items-center border-line bg-surface-muted text-muted hover:text-ink`}
      >
        {/* Backspace icon: a key shape with an x inside */}
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-6" aria-hidden>
          <path d="M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1Z" />
          <path d="M17 9.5l-5 5M12 9.5l5 5" />
        </svg>
      </button>
    </div>
  )
}
