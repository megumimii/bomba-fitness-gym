import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext.jsx';
import { LoadingButton } from '../../../components/ui/LoadingButton/LoadingButton.jsx';

export function ForceChangePasswordPage() {
  const { user, apiFetch, refreshUser, logout } = useAuth();
  const navigate = useNavigate();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch('/auth/change-initial-password', {
        method: 'POST',
        body: JSON.stringify({ newPassword })
      });
      await refreshUser();
      const target =
        user?.role === 'ADMIN'
          ? '/admin/dashboard'
          : user?.role === 'ATTENDANT'
            ? '/attendant'
            : '/portal';
      navigate(target, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="section-block" style={{ borderBottom: 'none' }}>
      <div className="container" style={{ maxWidth: '32rem' }}>
        <div className="panel" style={{ borderColor: 'var(--status-warning)' }}>
          <span className="badge badge-warning" style={{ marginBottom: '0.75rem' }}>
            Security Action Required
          </span>
          <h1 className="section-title" style={{ marginBottom: '0.5rem' }}>
            Set Your Personal Password
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1.25rem' }}>
            Your account was created with an initial temporary password. For your security, set a
            new password before accessing your account.
          </p>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">New Password (8+ chars, letter + number)</label>
              <input
                className="input"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Confirm New Password</label>
              <input
                className="input"
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
              <LoadingButton
                type="submit"
                className="btn btn-primary"
                style={{ flex: 1 }}
                loading={submitting}
                loadingText="Updating..."
              >
                Save Password & Continue
              </LoadingButton>
              <LoadingButton
                type="button"
                className="btn btn-secondary"
                loading={loggingOut}
                loadingText="Signing Out..."
                onClick={handleLogout}
              >
                Logout
              </LoadingButton>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
