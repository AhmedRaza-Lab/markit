// Keeps "who is logged in" in one place so every page can read it with useAuth().
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, ApiError, type User } from '../lib/api'
import { setMockUser } from '../mocks/currentUser'

type AuthValue = {
  user: User | null
  loading: boolean // true while we check the cookie on first load
  login: (identifier: string, password: string) => Promise<void>
  logout: () => Promise<void>
  refresh: () => Promise<void> // re-load the user (e.g. after onboarding changed the organization)
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(null)
  // The mock layer must know the user before any page asks it for data, so set it in the same step.
  const setUser = (u: User | null) => {
    setMockUser(u ? { id: u.id, name: u.name, code: u.code, email: u.email, role: u.role } : null)
    setUserState(u)
  }
  const [loading, setLoading] = useState(true)

  // On page load (or refresh), ask the server if our cookie is still valid.
  useEffect(() => {
    api<{ user: User }>('/auth/me')
      .then((r) => setUser(r.user))
      .catch((e) => {
        if (!(e instanceof ApiError && e.status === 401)) console.error(e)
      })
      .finally(() => setLoading(false))
  }, [])

  // The cookie ran out while the app was open (api.ts sends this event): forget the user, so pages go to /login.
  useEffect(() => {
    const expired = () => setUser(null)
    window.addEventListener('session-expired', expired)
    return () => window.removeEventListener('session-expired', expired)
  }, [])

  const value: AuthValue = {
    user,
    loading,
    login: async (identifier, password) => {
      const r = await api<{ user: User }>('/auth/login', 'POST', { identifier, password })
      setUser(r.user)
    },
    logout: async () => {
      await api('/auth/logout', 'POST')
      setUser(null)
    },
    refresh: async () => {
      const r = await api<{ user: User }>('/auth/me')
      setUser(r.user)
    },
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
