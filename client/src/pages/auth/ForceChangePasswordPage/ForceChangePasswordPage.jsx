import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext.jsx';
import { LoadingButton } from '../../../components/ui/LoadingButton/LoadingButton.jsx';
import './force-change-password-page.css';

export function ForceChangePasswordPage() {
  const { user, apiFetch, refreshUser, updateSessionToken, logout } = useAuth();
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
      const res = await apiFetch('/auth/change-initial-password', {
        method: 'POST',
        body: JSON.stringify({ newPassword })
      });
      if (res.token) {
        updateSessionToken(res.token);
      } else {
        await refreshUser();
      }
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
    <section className="section-block force-pw-section">
      <div className="container force-pw-container">
        <div className="panel force-pw-panel">
          <span className="badge badge-warning force-pw-badge">
            Security Action Required
          </span>
          <h1 className="section-title force-pw-title">
            Set Your Personal Password
          </h1>
          <p className="force-pw-lead">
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

            <div className="force-pw-actions">
              <LoadingButton
                type="submit"
                className="btn btn-primary force-pw-submit-btn"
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
