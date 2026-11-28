import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import { LoadingButton } from '../../../components/ui/LoadingButton/LoadingButton.jsx';
import { GYM_INFO } from '../../../utils/formatters.js';
import './login-page.css';

const QUICK_ACCOUNTS = import.meta.env.DEV
  ? [
      { role: 'Admin', email: 'admin@bombafitnessgym.com', pass: 'Admin@Bomba2026!' },
      { role: 'Attendant', email: 'desk@bombafitnessgym.com', pass: 'Attendant@Bomba2026!' },
      { role: 'Client', email: 'juan@example.com', pass: 'Client@Bomba2026!' }
    ]
  : [];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fillQuick = (userEmail, userPass) => {
    setIdentifier(userEmail);
    setPassword(userPass);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(identifier, password);
      if (user.mustChangePassword) {
        navigate('/change-password', { replace: true });
      } else if (user.role === 'ADMIN') {
        navigate('/admin/dashboard', { replace: true });
      } else if (user.role === 'ATTENDANT') {
        navigate('/attendant', { replace: true });
      } else {
        navigate('/portal', { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="login-split">
      {/* Left 50%: Full-Bleed Photographic Plane */}
      <div className="login-visual">
        <img
          src="/assets/bomba-login.jpg"
          alt="Black hex dumbbells resting on the rubber training floor at Bomba Fitness Gym"
          className="login-visual-img"
        />
        <div className="login-visual-scrim" aria-hidden="true" />
        <div className="login-visual-caption">
          <div className="login-visual-rule" aria-hidden="true" />
          <p className="login-visual-brand font-display">{GYM_INFO.name}</p>
          <p className="login-visual-meta font-mono">
            {GYM_INFO.location} · {GYM_INFO.hours}
          </p>
        </div>
      </div>

      {/* Right 50%: Clean Form Plane */}
      <div className="login-form-pane">
        <div className="login-form-inner">
          <Link to="/" className="login-back-link font-mono">
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Back to Home</span>
          </Link>

          <header className="login-header">
            <span className="eyebrow">Account Access</span>
            <h1 className="section-title login-title">Member &amp; Staff Login</h1>
            <p className="login-lead">
              Sign in with your email or username. First-time walk-in accounts using a temporary
              password will be prompted to set a personal password.
            </p>
          </header>

          {error && (
            <div className="alert alert-error login-alert" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="login-form">
            <div className="form-group">
              <label className="form-label" htmlFor="login-identifier">
                Email Address or Username
              </label>
              <input
                id="login-identifier"
                className="input"
                type="text"
                autoComplete="username"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="admin@bombafitnessgym.com or bomba_admin"
              />
            </div>

            <div className="form-group">
              <div className="login-password-row">
                <label className="form-label login-password-label" htmlFor="login-password">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="login-toggle-btn font-mono"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
                  <span>{showPassword ? 'Hide' : 'Show'}</span>
                </button>
              </div>
              <input
                id="login-password"
                className="input"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />
            </div>

            <LoadingButton
              type="submit"
              className="btn btn-primary login-submit-btn"
              loading={submitting}
              loadingText="Signing In..."
            >
              Sign In
            </LoadingButton>
          </form>

          {/* Quick-Fill Accounts (Dev Only) */}
          {QUICK_ACCOUNTS.length > 0 && (
            <div className="login-quick-section">
              <div className="login-quick-heading font-mono">Quick Fill Accounts</div>
              <div className="login-quick-list">
                {QUICK_ACCOUNTS.map((acct) => (
                  <button
                    key={acct.role}
                    type="button"
                    onClick={() => fillQuick(acct.email, acct.pass)}
                    className="login-quick-row"
                  >
                    <span className="login-quick-role font-mono">{acct.role}</span>
                    <span className="login-quick-email">{acct.email}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="login-footer">
            New to Bomba Fitness Gym? Ask the front desk for a walk-in registration QR code.
          </p>
        </div>
      </div>
    </section>
  );
}
