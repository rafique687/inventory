import type { FormEventHandler } from 'react'
import { Gem, ShieldCheck } from 'lucide-react'

type Props = {
  email: string
  error: string
  onEmailChange: (email: string) => void
  onPasswordChange: (password: string) => void
  onSubmit: FormEventHandler<HTMLFormElement>
  password: string
  saving: boolean
}

export function LoginForm({ email, error, onEmailChange, onPasswordChange, onSubmit, password, saving }: Props) {
  return (
    <main className="login-shell">
      <section className="login-card">
        <div className="brand-lockup brand-lockup-login">
          <span className="brand-mark"><Gem size={21} strokeWidth={1.8} /></span>
          <div>
            <span className="brand-title">SOBIZ DESIGNS</span>
            <span className="brand-caption">JEWELLERY STUDIO</span>
          </div>
        </div>
        <div className="login-content">
          <div className="login-greeting">YOUR WORKSHOP, IN BALANCE.</div>
          <h1>Welcome back.</h1>
          <p className="muted-copy">Sign in to manage your inventory and production.</p>
          {error && <div className="alert alert-danger mt-4" role="alert">{error}</div>}
          <form className="form-stack login-form" onSubmit={onSubmit}>
            <label className="field-label" htmlFor="login-email">Email address</label>
            <input
              autoComplete="username"
              className="form-control field-control"
              id="login-email"
              onChange={(event) => onEmailChange(event.target.value)}
              required
              type="email"
              value={email}
            />
            <label className="field-label" htmlFor="login-password">Password</label>
            <input
              autoComplete="current-password"
              className="form-control field-control"
              id="login-password"
              onChange={(event) => onPasswordChange(event.target.value)}
              required
              type="password"
              value={password}
            />
            <button className="btn btn-primary brand-button sign-in-button" disabled={saving} type="submit">
              {saving ? 'Signing in…' : 'Sign in to your studio'}
            </button>
          </form>
          <div className="secure-note"><ShieldCheck size={15} /> A private, secure space for your business.</div>
        </div>
      </section>
      <div className="login-aside">
        <span className="aside-glint aside-glint-one" />
        <span className="aside-glint aside-glint-two" />
        <div className="aside-art">
          <div className="aside-ring"><Gem size={83} strokeWidth={0.75} /></div>
          <div className="aside-rule" />
          <p>Every detail.<br />Beautifully accounted for.</p>
          <span>INVENTORY · CRAFT · CLARITY</span>
        </div>
      </div>
    </main>
  )
}
