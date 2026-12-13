// One door for every API call made by the screens. Normally everything goes to the real API through lib/api.ts.
// For demos, VITE_USE_MOCKS=true (put it in .env.development.local) answers from the in-browser store instead.
import { api } from '../lib/api'

export const MOCKS = import.meta.env.VITE_USE_MOCKS === 'true'

export async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  // the mock store is only downloaded when mocks are on (keeps ~90 kB of sample data out of the real app)
  const handler = MOCKS ? (await import('../mocks/handlers')).matchMock(method, path) : null
  if (handler) return (await handler(body)) as T
  return api<T>(path, method, body)
}

export const get = <T,>(path: string) => call<T>('GET', path)
export const post = <T,>(path: string, body?: unknown) => call<T>('POST', path, body ?? {})
export const patch = <T,>(path: string, body?: unknown) => call<T>('PATCH', path, body ?? {})
export const put = <T,>(path: string, body?: unknown) => call<T>('PUT', path, body ?? {})
export const del = <T,>(path: string) => call<T>('DELETE', path)

// ?a=1&b=2 from an object, skipping empty values
export const qs = (o: Record<string, string | number | boolean | undefined | null>) => {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null && v !== '' && v !== false) p.set(k, String(v === true ? 1 : v))
  const s = p.toString()
  return s ? `?${s}` : ''
}
