// Tiny data hook for pages: { data, loading, error, reload }. "loading" is true until the first answer;
// `deps` re-runs the call (filters, page). A late answer from an old call is ignored, so fast typing never shows stale data.
import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from './api'

export function useApi<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<ApiError | null>(null)
  const [loading, setLoading] = useState(true)
  const run = useRef(0)
  const fnRef = useRef(fn)
  fnRef.current = fn

  const load = useCallback((quiet = false) => {
    const id = ++run.current
    if (!quiet) setLoading(true)
    setError(null)
    fnRef.current()
      .then((d) => { if (id === run.current) { setData(d); setLoading(false) } })
      .catch((e) => { if (id === run.current) { setError(e instanceof ApiError ? e : new ApiError(0, String(e))); setLoading(false) } })
  }, [])

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, deps)
  return { data, error, loading, reload: () => load(), refresh: () => load(true), setData }
}
