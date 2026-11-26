import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext.jsx';
import { LoadingButton } from '../../../components/ui/LoadingButton/LoadingButton.jsx';

export function LoginPage() {
  const { login, isFirebaseMode } = useAuth();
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
    <section className="section-block" style={{ borderBottom: 'none' }}>
      <div className="container" style={{ maxWidth: '32rem' }}>
        <div className="panel" style={{ borderColor: 'var(--gold-muted)' }}>
          <span className="eyebrow">Bomba Fitness Access</span>
          <h1 className="section-title" style={{ marginTop: '0.35rem', marginBottom: '0.75rem' }}>
            Member & Staff Login
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
            Sign in with your Bomba Fitness Gym account. First-time walk-in members using a
            temporary password will be prompted to set a personal password immediately.
          </p>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="login-identifier">
                Email Address or Username
              </label>
              <input
                id="login-identifier"
                className="input"
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="e.g. admin@bombafitnessgym.com or bomba_admin"
              />
            </div>

            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                <label className="form-label" htmlFor="login-password" style={{ margin: 0 }}>
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--gold-primary)',
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                    padding: 0,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em'
                  }}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              <input
                id="login-password"
                className="input"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password (e.g. Admin@Bomba2026!)"
              />
            </div>

            <LoadingButton
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', marginTop: '0.5rem' }}
              loading={submitting}
              loadingText="Signing In..."
            >
              Sign In
            </LoadingButton>
          </form>

          {/* Quick Credential Quick-Fill Helper */}
          <div
            className="panel"
            style={{
              marginTop: '1.5rem',
              padding: '1rem',
              background: '#0d0d0d',
              border: '1px dashed var(--gold-muted)',
              fontSize: '0.82rem'
            }}
          >
            <div style={{ color: 'var(--gold-primary)', fontWeight: 700, marginBottom: '0.5rem', letterSpacing: '0.05em' }}>
              QUICK LOGIN ACCOUNTS (CLICK TO AUTO-FILL)
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <button
                type="button"
                onClick={() => fillQuick('admin@bombafitnessgym.com', 'Admin@Bomba2026!')}
                className="btn btn-secondary"
                style={{ justifyContent: 'space-between', padding: '0.45rem 0.75rem', fontSize: '0.78rem' }}
              >
                <span><strong>Admin:</strong> admin@bombafitnessgym.com</span>
                <span className="badge badge-gold" style={{ fontSize: '0.7rem' }}>Fill Admin</span>
              </button>
              <button
                type="button"
                onClick={() => fillQuick('desk@bombafitnessgym.com', 'Attendant@Bomba2026!')}
                className="btn btn-secondary"
                style={{ justifyContent: 'space-between', padding: '0.45rem 0.75rem', fontSize: '0.78rem' }}
              >
                <span><strong>Attendant:</strong> desk@bombafitnessgym.com</span>
                <span className="badge badge-gold" style={{ fontSize: '0.7rem' }}>Fill Attendant</span>
              </button>
              <button
                type="button"
                onClick={() => fillQuick('juan@example.com', 'Client@Bomba2026!')}
                className="btn btn-secondary"
                style={{ justifyContent: 'space-between', padding: '0.45rem 0.75rem', fontSize: '0.78rem' }}
              >
                <span><strong>Client:</strong> juan@example.com</span>
                <span className="badge badge-gold" style={{ fontSize: '0.7rem' }}>Fill Client</span>
              </button>
            </div>
          </div>

          <div style={{ marginTop: '1.25rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            New customer? Ask our front desk for a registration QR code.{' '}
            <Link to="/" style={{ color: 'var(--gold-primary)' }}>
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
