// The "more" button at the end of a member row and its small menu (Edit, Reset password, QR card, Deactivate).
// The menu is placed with position: fixed under the button, so the table's scroll box can't cut it off.
// Esc or a click outside closes it; arrow keys move between the items.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Icon } from '../Icon'

export type MenuItem = { label: string; onSelect: () => void; danger?: boolean }

export function RowMenu({ label, items }: { label: string; items: MenuItem[] }) {
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null) // null = closed
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  // While open: focus the first item; close on outside click, scroll or resize.
  useEffect(() => {
    if (!pos) return
    menuRef.current?.querySelector('button')?.focus()
    const close = (e: Event) => {
      if (e.type === 'mousedown' && menuRef.current?.contains(e.target as Node)) return
      setPos(null)
    }
    document.addEventListener('mousedown', close)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('mousedown', close)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [pos])

  function open() {
    const r = buttonRef.current!.getBoundingClientRect()
    // Open upwards when there is no room below (about 4 items x 40 px).
    const top = r.bottom + 180 > window.innerHeight ? r.top - 4 - items.length * 40 - 8 : r.bottom + 4
    setPos({ top, right: window.innerWidth - r.right })
  }

  function closeAndFocus() {
    setPos(null)
    buttonRef.current?.focus()
  }

  function onMenuKey(e: KeyboardEvent<HTMLDivElement>) {
    const buttons = [...menuRef.current!.querySelectorAll('button')]
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement)
    if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault()
      e.stopPropagation()
      closeAndFocus()
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const next = (i + (e.key === 'ArrowDown' ? 1 : buttons.length - 1)) % buttons.length
      buttons[next]?.focus()
    }
  }

  return (
    // clicks in the menu must not also count as a click on the table row behind it
    <span className="contents" onClick={(e) => e.stopPropagation()}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={!!pos}
        onClick={() => (pos ? setPos(null) : open())}
        className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary max-md:size-11"
      >
        <Icon name="more" />
      </button>
      {pos && (
        <div
          ref={menuRef}
          role="menu"
          aria-label={label}
          onKeyDown={onMenuKey}
          style={{ top: pos.top, right: pos.right }}
          className="fixed z-30 flex min-w-44 flex-col rounded-[10px] border border-line bg-white py-1 shadow-[var(--shadow-overlay)]"
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={() => {
                closeAndFocus() // focus goes back to the button first, so a drawer can return focus there
                item.onSelect()
              }}
              className={`h-10 px-3 text-left text-sm font-medium outline-none hover:bg-surface-muted focus-visible:bg-surface-muted ${item.danger ? 'text-danger' : 'text-ink'}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </span>
  )
}
