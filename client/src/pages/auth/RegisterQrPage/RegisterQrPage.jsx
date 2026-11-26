import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { LoadingButton } from '../../../components/ui/LoadingButton/LoadingButton.jsx';
import { Skeleton } from '../../../components/ui/Skeleton/Skeleton.jsx';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export function RegisterQrPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [tokenState, setTokenState] = useState({ checking: true, valid: false, error: '' });
  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    fullName: '',
    phone: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [created, setCreated] = useState(false);

  useEffect(() => {
    if (!token) {
      setTokenState({
        checking: false,
        valid: false,
        error: 'No registration QR token provided. Please scan an active registration QR from the gym desk.'
      });
      return;
    }

    fetch(`${API_BASE}/auth/register-token/${encodeURIComponent(token)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Invalid registration QR token.');
        setTokenState({ checking: false, valid: true, expiresAt: data.expiresAt, error: '' });
      })
      .catch((err) => {
        setTokenState({ checking: false, valid: false, error: err.message });
      });
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/auth/register-qr`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, token })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Registration failed.');
      setCreated(true);
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="section-block" style={{ borderBottom: 'none' }}>
      <div className="container" style={{ maxWidth: '34rem' }}>
        <div className="panel" style={{ borderColor: 'var(--gold-muted)' }}>
          <span className="eyebrow">QR Member Onboarding</span>
          <h1 className="section-title" style={{ marginTop: '0.35rem', marginBottom: '0.75rem' }}>
            Create Customer Profile
          </h1>

          {tokenState.checking ? (
            <Skeleton type="text" lines={4} label="Verifying 30-minute registration QR..." />
          ) : !tokenState.valid ? (
            <div>
              <div className="alert alert-error">{tokenState.error}</div>
              <Link to="/" className="btn btn-secondary">
                Return to Home
              </Link>
            </div>
          ) : created ? (
            <div>
              <div className="alert alert-success">
                Profile created! You can now log in to view your personal attendance QR pass.
              </div>
              <Link to="/login" className="btn btn-primary" style={{ width: '100%' }}>
                Proceed to Login
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="alert alert-warning" style={{ fontSize: '0.8rem' }}>
                Single-use registration link verified. Complete your profile before it expires.
              </div>
              {submitError && <div className="alert alert-error">{submitError}</div>}

              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input
                  className="input"
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="Juan Dela Cruz"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Username</label>
                <input
                  className="input"
                  required
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  placeholder="juan_delacruz"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input
                  className="input"
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="juan@example.com"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Phone Number</label>
                <input
                  className="input"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+63 917 000 0000"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Password (min 8 chars, include letter & number)</label>
                <input
                  className="input"
                  type="password"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </div>

              <LoadingButton
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%' }}
                loading={submitting}
                loadingText="Creating Account..."
              >
                Create Customer Profile
              </LoadingButton>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
