// Small helper to call our backend. Every page uses this instead of raw fetch.
// It sends/receives JSON and turns error responses into an ApiError we can show in the form.

export type User = {
  id: number
  name: string
  email: string | null
  code: string | null
  role: 'ADMIN' | 'MANAGER' | 'MEMBER'
  orgId: number
  org: { name: string; type: 'SCHOOL' | 'COLLEGE' | 'OFFICE' | 'OTHER'; onboarded: boolean }
}

export class ApiError extends Error {
  status: number
  fields: Record<string, string> // field name -> message (from Zod errors)
  constructor(status: number, message: string, fields: Record<string, string> = {}) {
    super(message)
    this.status = status
    this.fields = fields
  }
}

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    // Tell the layout to show the "Can't reach MarkIt" banner (spec S21)
    window.dispatchEvent(new Event('server-down'))
    throw new ApiError(0, 'Cannot reach the server. Is the API running?')
  }
  window.dispatchEvent(new Event('server-up'))

  const data = await res.json().catch(() => ({}))
  // Logged out on the server (cookie expired) while using the app: AuthContext sends the user to /login.
  if (res.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event('session-expired'))
  if (!res.ok) {
    const fields: Record<string, string> = {}
    for (const f of data.fields ?? []) fields[f.field] = f.message
    // `conflicts` comes with a 409 from the schedule (overlapping slots)
    throw Object.assign(new ApiError(res.status, data.error ?? 'Something went wrong', fields), { conflicts: data.conflicts as string[] | undefined })
  }
  return data as T
}
