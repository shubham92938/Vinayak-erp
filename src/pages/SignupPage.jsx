import { useState } from 'react'
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, UserRound } from 'lucide-react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import AuthShell from '../components/auth/AuthShell'
import { useToast } from '../components/ui'
import { useAuth } from '../context/hooks'
import './LoginPage.css'
import './SignupPage.css'

export default function SignupPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const { authReady, isAuthenticated, register } = useAuth()
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (isAuthenticated) return <Navigate to="/home" replace />

  const updateField = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }))
    if (error) setError('')
  }

  const submit = async (event) => {
    event.preventDefault()
    if (isSubmitting) return

    const name = form.name.trim()
    const email = form.email.trim().toLowerCase()
    if (name.length < 2) {
      setError('Enter your full name')
      return
    }
    if (!email || !email.includes('@')) {
      setError('Enter a valid email address')
      return
    }
    if (form.password.length < 6) {
      setError('Use a password with at least 6 characters')
      return
    }
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match')
      return
    }

    setIsSubmitting(true)
    try {
      await register({ name, email, password: form.password })
      toast.success('Account created successfully')
      navigate('/home', { replace: true })
    } catch (cause) {
      setError(cause?.message ?? 'Unable to create your account')
    } finally {
      setIsSubmitting(false)
    }
  }

  const isBusy = isSubmitting || !authReady

  return (
    <AuthShell
      mode="signup"
      storyKicker="Built for farm supply teams"
      storyTitle="Keep every"
      storyAccent="field moving."
      storyDescription="Create your account and bring sprinkler parts, pipes, farm materials, stock, and sales into one focused flow."
    >
      <div className="auth-form-card__heading">
        <span className="auth-kicker"><UserRound size={14} aria-hidden="true" /> New workspace account</span>
        <h2>Sign <em>up.</em></h2>
        <p>Create your account in a few seconds. Firm access is granted by an administrator.</p>
      </div>

      <form className="auth-form auth-form--signup" onSubmit={submit} noValidate aria-busy={isBusy}>
        <label className="auth-field">
          <span className="auth-field__label"><UserRound size={14} aria-hidden="true" /> Full name</span>
          <input
            type="text"
            value={form.name}
            onChange={updateField('name')}
            placeholder="Your full name"
            autoComplete="name"
            required
          />
        </label>

        <label className="auth-field">
          <span className="auth-field__label"><Mail size={14} aria-hidden="true" /> Work email</span>
          <input
            type="email"
            value={form.email}
            onChange={updateField('email')}
            placeholder="you@company.com"
            autoComplete="email"
            required
          />
        </label>

        <div className="auth-form__split-fields">
          <label className="auth-field">
            <span className="auth-field__label"><LockKeyhole size={14} aria-hidden="true" /> Password</span>
            <span className="auth-password">
              <input
                type={showPassword ? 'text' : 'password'}
                value={form.password}
                onChange={updateField('password')}
                placeholder="At least 6 characters"
                autoComplete="new-password"
                required
              />
              <button type="button" className="auth-password__toggle" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </span>
          </label>

          <label className="auth-field">
            <span className="auth-field__label"><LockKeyhole size={14} aria-hidden="true" /> Confirm</span>
            <span className="auth-password">
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                value={form.confirmPassword}
                onChange={updateField('confirmPassword')}
                placeholder="Repeat password"
                autoComplete="new-password"
                required
              />
              <button type="button" className="auth-password__toggle" onClick={() => setShowConfirmPassword((value) => !value)} aria-label={showConfirmPassword ? 'Hide confirmation password' : 'Show confirmation password'}>
                {showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </span>
          </label>
        </div>

        {error && <p className="auth-form__error" role="alert">{error}</p>}

        <button type="submit" className="auth-submit" disabled={isBusy}>
          {isBusy && <span className="auth-spinner" aria-hidden="true" />}
          <span>{!authReady ? 'Checking session…' : isSubmitting ? 'Creating account…' : 'Sign up'}</span>
          {!isBusy && <ArrowRight size={17} aria-hidden="true" />}
        </button>

        <p className="auth-form__switch">Already have an account? <Link to="/login">Sign in</Link></p>
      </form>

      <p className="auth-form-card__footnote"><ShieldCheck size={13} aria-hidden="true" /> Your account stays secure while access is being reviewed.</p>
    </AuthShell>
  )
}
