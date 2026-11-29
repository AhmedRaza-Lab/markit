// Keeps a page's filters in the URL (?search=ali&page=2), so a filtered list can be shared, reloaded or reached with Back.
// `defaults` lists every key with its start value; set({ key: value }) changes some keys. A value equal to its default is
// left out of the URL. Changing any filter other than "page" jumps back to page 1.
import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'

export function useQuery<T extends Record<string, string>>(defaults: T) {
  const [params, setParams] = useSearchParams()
  const key = JSON.stringify(defaults)
  const values = useMemo(() => {
    const d = JSON.parse(key) as T
    const out: Record<string, string> = {}
    for (const k of Object.keys(d)) out[k] = params.get(k) ?? d[k]!
    return out as T
  }, [params, key])

  const set = useCallback((patch: Partial<T>) => {
    const d = JSON.parse(key) as T
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      for (const [k, v] of Object.entries(patch)) { if (v === undefined || v === d[k]) next.delete(k); else next.set(k, v as string) }
      if (!('page' in patch)) next.delete('page')
      return next
    }, { replace: true })
  }, [setParams, key])

  const reset = useCallback(() => setParams({}, { replace: true }), [setParams])
  const active = Object.keys(defaults).some((k) => k !== 'page' && k !== 'sort' && values[k] !== defaults[k])
  return { values, set, reset, active }
}
