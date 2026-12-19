// On-screen keypad for the kiosk (Figma 05). Number keys 1–9, Clear, 0 and backspace, 72 px tall, plus an "ABC" key
// that swaps to letters A–Z and "-", because ID codes like TEST-004 have letters. A touch-only kiosk has no keyboard.
// It only reports which key was pressed; the kiosk page decides what to do with the typed ID.
import { useState } from 'react'

type Props = { onDigit: (key: string) => void; onClear: () => void; onBackspace: () => void; disabled?: boolean }

const keyClass =
  'cursor-pointer rounded-panel border font-medium tabular-nums transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-primary-subtle disabled:cursor-not-allowed disabled:opacity-50'
const charKey = `${keyClass} border-line bg-white text-ink hover:bg-primary-subtle`
const sideKey = `${keyClass} border-line bg-surface-muted text-base font-semibold text-muted hover:text-ink`

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')

export function Numpad({ onDigit, onClear, onBackspace, disabled }: Props) {
  const [letters, setLetters] = useState(false)

  const backspace = (
    <button type="button" disabled={disabled} onClick={onBackspace} aria-label="Delete last character" className={`${sideKey} grid place-items-center`}>
      {/* Backspace icon: a key shape with an x inside */}
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-6" aria-hidden>
        <path d="M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1Z" />
        <path d="M17 9.5l-5 5M12 9.5l5 5" />
      </svg>
    </button>
  )
  const modeKey = (
    <button type="button" disabled={disabled} onClick={() => setLetters(!letters)} aria-label={letters ? 'Show numbers' : 'Show letters'} className={sideKey}>
      {letters ? '123' : 'ABC'}
    </button>
  )
  const dash = <button type="button" disabled={disabled} onClick={() => onDigit('-')} aria-label="Dash" className={`${charKey} text-[26px]`}>-</button>

  if (letters) {
    // 26 letters + dash + Clear + 123 + backspace = 30 keys: 5 rows of 6, 56 px tall
    return (
      <div className="grid grid-cols-6 gap-2 [&>button]:h-14">
        {LETTERS.map((l) => (
          <button key={l} type="button" disabled={disabled} onClick={() => onDigit(l)} className={`${charKey} text-xl`}>{l}</button>
        ))}
        {dash}
        <button type="button" disabled={disabled} onClick={onClear} className={`${sideKey} text-sm`}>Clear</button>
        {modeKey}
        {backspace}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-3 gap-3 [&>button]:h-[72px]">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
        <button key={d} type="button" disabled={disabled} onClick={() => onDigit(d)} className={`${charKey} text-[26px]`}>{d}</button>
      ))}
      <button type="button" disabled={disabled} onClick={onClear} className={sideKey}>Clear</button>
      <button type="button" disabled={disabled} onClick={() => onDigit('0')} className={`${charKey} text-[26px]`}>0</button>
      {backspace}
      {modeKey}
      {dash}
      <span aria-hidden />
    </div>
  )
}
