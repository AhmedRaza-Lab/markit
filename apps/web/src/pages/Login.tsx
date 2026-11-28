// Login page. Matches the Figma Auth page "Login" screens (default, error and loading states).
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { ApiError } from '../lib/api'
import { AuthLayout } from '../components/AuthLayout'
import { Button } from '../components/Button'
import { Input } from '../components/Input'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setErrors({})
    setLoading(true)
    try {
      await login(identifier, password)
      navigate('/')
    } catch (err) {
      if (err instanceof ApiError) {
        // 401 = wrong credentials: show it under the password field (like the Figma error state)
        setErrors(err.status === 401 ? { password: err.message } : err.fields.identifier || err.fields.password ? err.fields : { form: err.message })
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
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          error={errors.identifier}
        />
        <Input
          label="Password"
          type="password"
          placeholder="••••••••"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />
        {errors.form && <p className="text-xs text-danger">{errors.form}</p>}
        <Button type="submit" loading={loading}>
          Sign in
        </Button>
        <p className="text-center text-[13px] text-muted">Need an account? Ask your administrator.</p>
      </form>
    </AuthLayout>
  )
}
