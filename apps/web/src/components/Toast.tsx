// Small messages after an action ("Member added"). Wrap the app in <ToastProvider>, then call
// const toast = useToast(); toast.success('Saved'). Toasts close by themselves (4 s, or 10 s when they have a button).
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { Icon } from './Icon'

type Kind = 'success' | 'error' | 'info'
type Action = { label: string; onClick: () => void }
type Item = { id: number; kind: Kind; text: string; action?: Action }
type Api = Record<Kind, (text: string, action?: Action) => void>

const ToastContext = createContext<Api | null>(null)

const LOOK: Record<Kind, { box: string; icon: 'check' | 'alert' | 'info' }> = {
  success: { box: 'text-success', icon: 'check' },
  error: { box: 'text-danger', icon: 'alert' },
  info: { box: 'text-primary', icon: 'info' },
}

let nextId = 1

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([])
  const close = (id: number) => setItems((all) => all.filter((t) => t.id !== id))

  const show = useCallback((kind: Kind, text: string, action?: Action) => {
    const id = nextId++
    setItems((all) => [...all.slice(-2), { id, kind, text, action }]) // at most 3 on screen
    setTimeout(() => close(id), action ? 10_000 : 4_000)
  }, [])

  const api: Api = {
    success: (t, a) => show('success', t, a),
    error: (t, a) => show('error', t, a),
    info: (t, a) => show('info', t, a),
  }

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div aria-live="polite" className="fixed right-6 bottom-6 z-50 flex w-[360px] flex-col gap-2 max-md:top-4 max-md:right-4 max-md:bottom-auto max-md:left-4 max-md:w-auto">
        {items.map((t) => (
          <div key={t.id} role={t.kind === 'error' ? 'alert' : 'status'}
            className="flex items-center gap-3 rounded-[10px] border border-line bg-white px-4 py-3 text-sm shadow-[var(--shadow-overlay)]">
            <span className={LOOK[t.kind].box}><Icon name={LOOK[t.kind].icon} /></span>
            <span className="flex-1">{t.text}</span>
            {t.action && (
              <button type="button" className="font-semibold text-primary hover:underline"
                onClick={() => { t.action!.onClick(); close(t.id) }}>
                {t.action.label}
              </button>
            )}
            <button type="button" aria-label="Close" onClick={() => close(t.id)} className="text-faint hover:text-ink">
              <Icon name="x" className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const api = useContext(ToastContext)
  if (!api) throw new Error('useToast must be used inside <ToastProvider>')
  return api
}
