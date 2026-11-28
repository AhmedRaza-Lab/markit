// Login page (spec S1, Figma Auth page "Login"): email or ID code + password, with a show/hide eye button.
// Both fields are checked here first; a wrong login shows one message under the password field.
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { ApiError } from '../lib/api'
import { AuthLayout } from '../components/AuthLayout'
import { Button } from '../components/Button'
import { Input } from '../components/Input'

// Eye icon for the password field: open eye = "show", crossed eye = "hide".
function EyeIcon({ crossed }: { crossed: boolean }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.67" strokeLinecap="round" strokeLinejoin="round" className="size-5" aria-hidden>
      <path d="M1.7 10S4.7 4.2 10 4.2 18.3 10 18.3 10 15.3 15.8 10 15.8 1.7 10 1.7 10Z" />
      <path d="M10 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />
      {crossed && <path d="M3 3l14 14" />}
    </svg>
  )
}

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)

  // The same "required" rules as the server, so the user gets a message before anything is sent.
  function check() {
    const found: Record<string, string> = {}
    if (!identifier.trim()) found.identifier = 'Enter your email or ID code'
    if (!password) found.password = 'Enter your password'
    return found
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const found = check()
    setErrors(found)
    if (Object.keys(found).length) return

    setLoading(true)
    try {
      await login(identifier.trim(), password)
      navigate('/')
    } catch (err) {
      if (err instanceof ApiError) {
        // 401 = wrong details. The identifier is kept so the user only retypes the password.
        if (err.status === 401) setErrors({ password: 'Email/ID or password is incorrect' })
        else if (err.fields.identifier || err.fields.password) setErrors(err.fields)
        else setErrors({ form: err.message })
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to your MarkIt account">
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
        <Input
          label="Email or ID code"
          placeholder="you@school.edu or your ID code"
          autoComplete="username"
          autoFocus
          disabled={loading}
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          onBlur={() => identifier.trim() && setErrors((old) => ({ ...old, identifier: '' }))}
          error={errors.identifier || undefined}
        />
        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          disabled={loading}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password || undefined}
          trailing={
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              className="grid size-9 cursor-pointer place-items-center rounded-md text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-primary"
            >
              <EyeIcon crossed={showPassword} />
            </button>
          }
        />
        {errors.form && (
          <p role="alert" className="text-xs text-danger">
            {errors.form}
          </p>
        )}
        <Button type="submit" loading={loading}>
          {loading ? 'Signing in…' : 'Sign in'}
        </Button>
        <p className="text-center text-[13px] text-muted">Need an account? Ask your administrator.</p>
      </form>
    </AuthLayout>
  )
}
