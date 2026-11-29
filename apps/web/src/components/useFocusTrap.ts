// Keeps keyboard focus inside a drawer or dialog while it is open (spec S10 accessibility).
// On open it focuses the first field, Tab / Shift+Tab loop inside, Esc calls onEscape,
// and on close focus goes back to the button that opened it.
import { useEffect, useRef, type KeyboardEvent } from 'react'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function useFocusTrap<T extends HTMLElement>(onEscape: () => void) {
  const ref = useRef<T>(null)

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    // Prefer the first text field; otherwise the first button (the close X).
    const box = ref.current
    const first = box?.querySelector<HTMLElement>('input:not([type=checkbox]):not([disabled]), select') ?? box?.querySelector<HTMLElement>(FOCUSABLE)
    first?.focus()
    return () => opener?.focus?.()
  }, [])

  function onKeyDown(e: KeyboardEvent<T>) {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onEscape()
      return
    }
    if (e.key !== 'Tab' || !ref.current) return
    const items = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)]
    if (items.length === 0) return
    const firstItem = items[0]!
    const lastItem = items[items.length - 1]!
    if (e.shiftKey && document.activeElement === firstItem) {
      e.preventDefault()
      lastItem.focus()
    } else if (!e.shiftKey && document.activeElement === lastItem) {
      e.preventDefault()
      firstItem.focus()
    }
  }

  return { ref, onKeyDown }
}
