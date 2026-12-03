import { useState } from 'react'
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import BrandLockup from '../components/brand/BrandLockup'
import ThemeToggle from '../components/theme/ThemeToggle'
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

  return (
    <div className="login-page">
      <section className="login-page__showcase" aria-label="Vinayak ERP">
        <div className="login-page__brand"><BrandLockup tone="light" size="lg" /></div>
        <div className="login-page__signal" aria-label="Workspace status">
          <span><i aria-hidden="true" /> Workspace secure</span>
          <span>Built for focused operations</span>
        </div>
        <div className="login-page__showcase-copy">
          <span className="login-page__showcase-kicker"><Sparkles size={14} aria-hidden="true" /> Operations, made clearer</span>
          <h1>Run every firm<br /><em>with clarity.</em></h1>
          <p>One calm workspace for products, sales, purchases, and the people who keep your business moving.</p>
          <div className="login-page__insights" aria-label="Workspace benefits">
            <article>
              <span className="login-page__insight-icon"><ShieldCheck size={16} aria-hidden="true" /></span>
              <span><strong>Firm-scoped</strong><small>Everyone sees what belongs to them.</small></span>
            </article>
            <article>
              <span className="login-page__insight-icon"><ArrowRight size={16} aria-hidden="true" /></span>
              <span><strong>One clear flow</strong><small>From stock to sale, without the noise.</small></span>
            </article>
          </div>
        </div>
        <div className="login-page__showcase-footer">
          <span>VINAYAK ERP</span>
          <span>ERP PLATFORM · 2026</span>
        </div>
      </section>

      <main className="login-card-shell">
        <ThemeToggle className="login-card-shell__theme-toggle" />
        <div className="login-card">
          <div className="login-card__header">
            <div className="login-card__header-row">
              <span className="login-card__kicker"><LockKeyhole size={14} aria-hidden="true" /> Secure workspace</span>
              <span className="login-card__availability"><i aria-hidden="true" /> Online</span>
            </div>
            <h2>Welcome back<span>.</span></h2>
            <p>Sign in to continue to your workspace.</p>
          </div>
          <form className="login-form" onSubmit={submit} noValidate>
            <label className="login-field">
              <span className="login-field__label"><Mail size={14} aria-hidden="true" /> Work email</span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@company.com"
                autoComplete="username"
                required
              />
            </label>

            <label className="login-field">
              <span className="login-field__label"><LockKeyhole size={14} aria-hidden="true" /> Password</span>
              <span className="login-password">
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
                  className="login-password__toggle"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </span>
            </label>

            {error && <p className="login-form__error" role="alert">{error}</p>}
            <button type="submit" className="login-submit" disabled={isSubmitting || !authReady}>
              <span>{!authReady ? 'Checking session…' : isSubmitting ? 'Signing in…' : 'Sign in to workspace'}</span>
              <ArrowRight size={17} aria-hidden="true" />
            </button>
            <div className="login-form__links">
              <button
                type="button"
                className="login-forgot"
                onClick={() => toast.info('Password recovery is not connected in this demo.')}
              >
                Forgot your password?
              </button>
              <span className="login-form__signup">New here? <Link to="/signup">Create account</Link></span>
            </div>
          </form>
          <p className="login-card__footnote"><ShieldCheck size={13} aria-hidden="true" /> Your workspace data is scoped to your firm by default.</p>
        </div>
      </main>
    </div>
  )
}
