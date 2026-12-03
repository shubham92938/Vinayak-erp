import { useState } from 'react'
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import AuthShell from '../components/auth/AuthShell'
import { useToast } from '../components/ui'
import { useAuth } from '../context/hooks'
import './LoginPage.css'

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  const { authReady, isAuthenticated, login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (isAuthenticated) return <Navigate to="/home" replace />

  const submit = async (event) => {
    event.preventDefault()
    if (isSubmitting) return
    setError('')
    if (!email.trim() || !password) {
      setError('Enter your email address and password')
      return
    }

    setIsSubmitting(true)
    try {
      await login(email, password)
      toast.success('Signed in successfully')
      navigate('/home', { replace: true, state: { from: location.state?.from } })
    } catch (cause) {
      setError(cause?.message ?? 'Unable to sign in')
    } finally {
      setIsSubmitting(false)
    }
  }

  const isBusy = isSubmitting || !authReady

  return (
    <AuthShell
      mode="login"
      storyKicker="Irrigation, made clearer"
      storyTitle="Track every"
      storyAccent="material."
      storyDescription="One clear workspace for drip lines, sprinkler parts, farm materials, sales, and deliveries."
    >
      <div className="auth-form-card__heading">
        <span className="auth-kicker"><LockKeyhole size={14} aria-hidden="true" /> Secure workspace</span>
        <h2>Welcome <em>back.</em></h2>
        <p>Sign in to manage your irrigation and farm-supplies workspace.</p>
      </div>

      <form className="auth-form" onSubmit={submit} noValidate aria-busy={isBusy}>
        <label className="auth-field">
          <span className="auth-field__label"><Mail size={14} aria-hidden="true" /> Work email</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@company.com"
            autoComplete="username"
            required
          />
        </label>

        <label className="auth-field">
          <span className="auth-field__label"><LockKeyhole size={14} aria-hidden="true" /> Password</span>
          <span className="auth-password">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              className="auth-password__toggle"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </span>
        </label>

        {error && <p className="auth-form__error" role="alert">{error}</p>}

        <button type="submit" className="auth-submit" disabled={isBusy}>
          {isBusy && <span className="auth-spinner" aria-hidden="true" />}
          <span>{!authReady ? 'Checking session…' : isSubmitting ? 'Signing in…' : 'Sign in'}</span>
          {!isBusy && <ArrowRight size={17} aria-hidden="true" />}
        </button>

        <div className="auth-form__utility">
          <button
            type="button"
            className="auth-text-button"
            onClick={() => toast.info('Password recovery is not connected in this demo.')}
          >
            Forgot password?
          </button>
          <span>New here? <Link to="/signup">Create account</Link></span>
        </div>
      </form>

      <p className="auth-form-card__footnote"><ShieldCheck size={13} aria-hidden="true" /> Firm-aware access keeps stock, orders, and materials focused.</p>
    </AuthShell>
  )
}
