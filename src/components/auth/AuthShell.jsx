import { ArrowUpRight, Boxes, PackageCheck, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import productImage from '../../assets/login-products.jpg'
import BrandLockup from '../brand/BrandLockup'
import ThemeToggle from '../theme/ThemeToggle'

export default function AuthShell({
  children,
  mode = 'login',
  storyKicker,
  storyTitle,
  storyAccent,
  storyDescription,
}) {
  return (
    <div className={`auth-page auth-page--${mode}`}>
      <div className="auth-shell">
        <section className="auth-visual" aria-label="Vinayak ERP workspace">
          <img
            className="auth-visual__image"
            src={productImage}
            alt="Drip irrigation pipes, sprinkler heads and farm supply materials arranged for inventory"
            loading="eager"
            decoding="async"
          />
          <div className="auth-visual__veil" aria-hidden="true" />
          <div className="auth-visual__content">
            <div className="auth-visual__topline">
              <BrandLockup tone="light" size="md" />
              <span className="auth-visual__badge">
                <span className="auth-visual__badge-dot" aria-hidden="true" />
                Irrigation & farm supplies
              </span>
            </div>

            <div className="auth-visual__message">
              <span className="auth-visual__kicker">
                <Sparkles size={14} aria-hidden="true" />
                {storyKicker}
              </span>
              <h1>
                {storyTitle}
                <br />
                <em>{storyAccent}</em>
              </h1>
              <p>{storyDescription}</p>

              <div className="auth-visual__proof" aria-label="Workspace highlights">
                <span><PackageCheck size={15} aria-hidden="true" /> Materials in view</span>
                <span><Boxes size={15} aria-hidden="true" /> Stock to delivery, connected</span>
              </div>
            </div>

            <div className="auth-visual__footer">
              <span>VINAYAK ERP</span>
              <span>BUILT FOR FARM SUPPLY OPERATIONS</span>
            </div>
          </div>
        </section>

        <main className="auth-panel">
          <div className="auth-panel__topline">
            <Link to="/login" className="auth-panel__brand" aria-label="Vinayak ERP home">
              <span className="auth-panel__brand-mark">V</span>
              <span>VINAYAK <strong>ERP</strong></span>
            </Link>
            <ThemeToggle className="auth-theme-toggle" />
          </div>

          <div className="auth-form-card">
            {children}
          </div>

          <p className="auth-panel__security">
            <ArrowUpRight size={13} aria-hidden="true" />
            Secure access · Your firm data stays scoped to your workspace
          </p>
        </main>
      </div>
      <p className="auth-page__legal">By continuing, you agree to use Vinayak ERP responsibly for your farm-supply operations.</p>
    </div>
  )
}
