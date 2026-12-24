
import { useState } from 'react'
import { Sparkles, Eye, EyeOff, ArrowRight, ShieldCheck } from 'lucide-react'
import './auth.css'

export default function AuthPage({
  onLogin,
  onRegister,
  loading = false,
  error = '',
}) {
  const [mode, setMode] = useState('login')
  const [showPassword, setShowPassword] = useState(false)
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    confirm_password: '',
  })

  const isRegister = mode === 'register'

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  function handleSubmit(event) {
    event.preventDefault()

    if (isRegister) {
      onRegister({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        password: form.password,
        confirm_password: form.confirm_password,
      })
    } else {
      onLogin({
        email: form.email.trim(),
        password: form.password,
      })
    }
  }

  function switchMode() {
    setMode((current) => current === 'login' ? 'register' : 'login')
  }

  return (
    <main className="auth-page">
      <section className="auth-brand-panel">
        <div className="auth-brand">
          <span className="auth-brand-icon"><Sparkles size={21} /></span>
          <span>flowspace<span className="brand-period">.</span></span>
        </div>

        <div className="auth-brand-content">
          <span className="auth-eyebrow">YOUR SPACE. YOUR PACE.</span>
          <h1>Bring everything together.<br /><span>Move forward with clarity.</span></h1>
          <p>
            One place for your tasks, projects, documents and goals.
            Make room for the things that matter.
          </p>

          <div className="auth-feature-list">
            <div><ShieldCheck size={18} /><span>Your workspace, organized and secure</span></div>
            <div><Sparkles size={18} /><span>Less clutter. More meaningful progress.</span></div>
          </div>
        </div>

        <p className="auth-brand-footer">A little more focus, every day.</p>
      </section>

      <section className="auth-form-panel">
        <div className="auth-mobile-brand">
          <span className="auth-brand-icon"><Sparkles size={19} /></span>
          <strong>flowspace<span className="brand-period">.</span></strong>
        </div>

        <div className="auth-form-container">
          <span className="auth-eyebrow">
            {isRegister ? 'GET STARTED' : 'WELCOME BACK'}
          </span>

          <h2>{isRegister ? 'Create your account' : 'Sign in to FlowSpace'}</h2>

          <p className="auth-subtitle">
            {isRegister
              ? 'Start building a more organized workspace.'
              : 'Your workspace is waiting for you.'}
          </p>

          {error && (
            <div className="auth-error" role="alert">
              {error}
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit}>
            {isRegister && (
              <label className="auth-field">
                <span>Full name</span>
                <input
                  type="text"
                  name="full_name"
                  placeholder="Enter your full name"
                  value={form.full_name}
                  onChange={updateField}
                  autoComplete="name"
                  maxLength={150}
                  required
                />
              </label>
            )}

            <label className="auth-field">
              <span>Email address</span>
              <input
                type="email"
                name="email"
                placeholder="you@example.com"
                value={form.email}
                onChange={updateField}
                autoComplete="email"
                maxLength={150}
                required
              />
            </label>

            <label className="auth-field">
              <span>Password</span>
              <div className="auth-password-wrap">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  placeholder="Enter your password"
                  value={form.password}
                  onChange={updateField}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  minLength={8}
                  required
                />
                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>

            {isRegister && (
              <label className="auth-field">
                <span>Confirm password</span>
                <input
                  type="password"
                  name="confirm_password"
                  placeholder="Re-enter your password"
                  value={form.confirm_password}
                  onChange={updateField}
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
              </label>
            )}

            <button className="auth-submit" type="submit" disabled={loading}>
              {loading
                ? 'Please wait...'
                : isRegister ? 'Create account' : 'Sign in'}
              {!loading && <ArrowRight size={17} />}
            </button>
          </form>

          <p className="auth-switch">
            {isRegister ? 'Already have an account?' : "Don't have an account?"}
            <button type="button" onClick={switchMode} disabled={loading}>
              {isRegister ? 'Sign in' : 'Create account'}
            </button>
          </p>

          <p className="auth-security-note">
            <ShieldCheck size={15} />
            Your account is protected with secure authentication.
          </p>
        </div>

        <p className="auth-copyright">© {new Date().getFullYear()} FlowSpace. All rights reserved.</p>
      </section>
    </main>
  )
}
