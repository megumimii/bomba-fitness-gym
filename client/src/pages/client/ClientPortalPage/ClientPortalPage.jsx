import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Calendar, Home, LogOut, Menu, QrCode, RefreshCw, User, X } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useLiveOccupancy } from '../../../hooks/useLiveOccupancy.js';
import { usePagination } from '../../../hooks/usePagination.js';
import { EmptyState } from '../../../components/ui/EmptyState/EmptyState.jsx';
import { LiveOccupancyPill } from '../../../components/ui/LiveOccupancyPill/LiveOccupancyPill.jsx';
import { LoadingButton } from '../../../components/ui/LoadingButton/LoadingButton.jsx';
import { Pagination } from '../../../components/ui/Pagination/Pagination.jsx';
import { QRCodeDisplay } from '../../../components/ui/QRCodeDisplay/QRCodeDisplay.jsx';
import { Skeleton } from '../../../components/ui/Skeleton/Skeleton.jsx';
import { StatusBadge } from '../../../components/ui/StatusBadge/StatusBadge.jsx';
import { formatDateTime } from '../../../utils/formatters.js';
import '../../../components/ui/FilterChips/filter-chips.css';
import './client-portal-page.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export function ClientPortalPage() {
  const { user, token, apiFetch, refreshUser, logout } = useAuth();
  const { currentOccupancy } = useLiveOccupancy(token);
  const navigate = useNavigate();

  const [tab, setTab] = useState('HOME');
  const [menuOpen, setMenuOpen] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [profileForm, setProfileForm] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
    username: user?.username || ''
  });
  const [passwordForm, setPasswordForm] = useState({ newPassword: '', confirmPassword: '' });
  const [notice, setNotice] = useState({ type: '', text: '' });
  const [rotatingQr, setRotatingQr] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (user) {
      setProfileForm({
        fullName: user.fullName || '',
        phone: user.phone || '',
        username: user.username || ''
      });
    }
  }, [user]);

  useEffect(() => {
    if (!token) return;
    setLoadingData(true);
    Promise.all([
      apiFetch('/attendance/history?limit=100').then((d) => setSessions(d.sessions || [])).catch(() => { }),
      fetch(`${API_BASE}/announcements`)
        .then((r) => r.json())
        .then((d) => setAnnouncements(d.announcements || []))
        .catch(() => { })
    ]).finally(() => setLoadingData(false));
  }, [token, apiFetch]);

  const sessionsPagination = usePagination(sessions, 10);

  const handleRotateQr = async () => {
    setNotice({ type: '', text: '' });
    setRotatingQr(true);
    try {
      await apiFetch(`/clients/${user.uid}/rotate-qr`, { method: 'POST' });
      await refreshUser();
      setNotice({ type: 'success', text: 'Your personal QR code has been rotated. Previous screenshots are now invalid.' });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setRotatingQr(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setNotice({ type: '', text: '' });
    setSavingProfile(true);
    try {
      await apiFetch(`/clients/${user.uid}`, {
        method: 'PUT',
        body: JSON.stringify(profileForm)
      });
      await refreshUser();
      setNotice({ type: 'success', text: 'Profile updated successfully.' });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setNotice({ type: '', text: '' });
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setNotice({ type: 'error', text: 'Passwords do not match.' });
      return;
    }
    setSavingPassword(true);
    try {
      await apiFetch('/auth/change-initial-password', {
        method: 'POST',
        body: JSON.stringify({ newPassword: passwordForm.newPassword })
      });
      setPasswordForm({ newPassword: '', confirmPassword: '' });
      setNotice({ type: 'success', text: 'Password updated successfully.' });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login');
    } finally {
      setLoggingOut(false);
    }
  };

  const tabs = [
    { id: 'HOME', label: 'Home', icon: Home },
    { id: 'QR', label: 'QR Pass', icon: QrCode },
    { id: 'ATTENDANCE', label: 'Attendance', icon: Calendar },
    { id: 'PROFILE', label: 'Profile', icon: User }
  ];

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--bg-obsidian)' }}>
      <header className="site-header portal-header">
        <div className="container navbar-inner">
          <Link to="/" className="brand-lockup" onClick={() => setMenuOpen(false)}>
            <img src="/assets/bomba-logo.png" alt="Bomba Fitness" className="brand-logo" />
            <div>
              <div className="brand-name" style={{ fontSize: '1.25rem' }}>
                MEMBER PORTAL
              </div>
              <div className="brand-sub">@{user?.username}</div>
            </div>
          </Link>

          <div className="portal-header-actions">
            <LiveOccupancyPill count={currentOccupancy} />
            <LoadingButton
              type="button"
              className="btn btn-danger btn-sm"
              loading={loggingOut}
              loadingText="Signing Out..."
              onClick={handleLogout}
            >
              <LogOut size={15} /> Logout
            </LoadingButton>
          </div>

          <button
            type="button"
            className="portal-mobile-btn"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <div className={`portal-mobile-drawer ${menuOpen ? 'open' : ''}`}>
          <div className="portal-mobile-links">
            {tabs.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  className={`portal-mobile-link ${tab === t.id ? 'active' : ''}`}
                  onClick={() => {
                    setNotice({ type: '', text: '' });
                    setTab(t.id);
                    setMenuOpen(false);
                  }}
                >
                  <Icon size={16} /> {t.label}
                </button>
              );
            })}
          </div>
          <div className="portal-mobile-footer">
            <LiveOccupancyPill count={currentOccupancy} />
            <LoadingButton
              type="button"
              className="btn btn-danger btn-sm"
              loading={loggingOut}
              loadingText="Signing Out..."
              onClick={handleLogout}
            >
              <LogOut size={15} /> Logout
            </LoadingButton>
          </div>
        </div>
      </header>

      <div className="container" style={{ paddingBlock: '2rem' }}>
        <div className="filter-chips portal-desktop-tabs" style={{ marginBottom: '1.75rem' }}>
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                className={`chip ${tab === t.id ? 'active' : ''}`}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', padding: '0.6rem 1rem', fontSize: '0.8rem' }}
                onClick={() => {
                  setNotice({ type: '', text: '' });
                  setTab(t.id);
                }}
              >
                <Icon size={15} /> {t.label}
              </button>
            );
          })}
        </div>

        {notice.text && (
          <div className={`alert ${notice.type === 'error' ? 'alert-error' : 'alert-success'}`}>
            {notice.text}
          </div>
        )}

        {tab === 'HOME' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div className="grid-3">
              <div className="stat-card">
                <div className="eyebrow">Account Status</div>
                <div style={{ marginTop: '0.6rem' }}>
                  <StatusBadge status={user?.accountStatus} />
                </div>
              </div>
              <div className="stat-card">
                <div className="eyebrow">Floor Status</div>
                <div style={{ marginTop: '0.6rem' }}>
                  <StatusBadge status={user?.attendanceStatus} />
                </div>
              </div>
              <div className="stat-card">
                <div className="eyebrow">Total Gym Visits</div>
                <div className="stat-value" style={{ color: 'var(--gold-primary)' }}>
                  {user?.totalVisits || 0}
                </div>
              </div>
            </div>

            <div className="grid-2">
              <div className="panel">
                <div className="panel-header">
                  <h2 className="font-display" style={{ fontSize: '1.5rem' }}>
                    Recent Check-Ins
                  </h2>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setTab('QR')}>
                    Open QR Pass
                  </button>
                </div>
                {loadingData ? (
                  <Skeleton type="list" rows={4} label="Loading recent check-ins..." />
                ) : sessions.length === 0 ? (
                  <p style={{ color: 'var(--text-secondary)' }}>No recorded gym visits yet.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                    {sessions.slice(0, 5).map((s) => (
                      <div
                        key={s.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          paddingBottom: '0.55rem',
                          borderBottom: '1px solid var(--border-structural)'
                        }}
                      >
                        <div>
                          <div className="font-mono" style={{ fontSize: '0.82rem' }}>
                            {formatDateTime(s.checkInAt)}
                          </div>
                          <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            {s.durationMinutes ? `${s.durationMinutes} min session` : 'Currently training'}
                          </div>
                        </div>
                        <StatusBadge status={s.status} />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="panel">
                <div className="panel-header">
                  <h2 className="font-display" style={{ fontSize: '1.5rem' }}>
                    Gym Announcements
                  </h2>
                  <Link to="/announcements" className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--gold-primary)' }}>
                    View All →
                  </Link>
                </div>
                {loadingData ? (
                  <Skeleton type="list" rows={3} showTrailing={false} label="Loading announcements..." />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    {announcements.slice(0, 3).map((a) => (
                      <Link
                        key={a.id}
                        to={`/announcements/${a.id}`}
                        style={{
                          display: 'block',
                          borderBottom: '1px solid var(--border-structural)',
                          paddingBottom: '0.65rem'
                        }}
                      >
                        <div className="font-mono" style={{ fontSize: '0.7rem', color: 'var(--gold-primary)' }}>
                          {a.category}
                        </div>
                        <div style={{ fontWeight: 600 }}>{a.title}</div>
                        <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{a.summary}</div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'QR' && (
          <div className="panel" style={{ maxWidth: '30rem', textAlign: 'center', marginInline: 'auto' }}>
            <span className="eyebrow">Personal Attendance Pass</span>
            <h2 className="section-title" style={{ marginTop: '0.3rem', marginBottom: '0.75rem' }}>
              {user?.fullName}
            </h2>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
              <StatusBadge status={user?.attendanceStatus} />
              <StatusBadge status={user?.membershipType || 'NON_MEMBER'} />
            </div>

            <QRCodeDisplay
              value={user?.qrPayload}
              size={220}
              caption={`@${user?.username} · v${user?.qrTokenVersion || 1}`}
              exportable
              exportTitle={`BOMBA FITNESS · ${user?.fullName || 'MEMBER PASS'}`}
              exportFileName={`bomba-qr-${user?.username || 'pass'}.png`}
            />

            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '1rem' }}>
              Present this QR code to the Bomba Fitness desk attendant when checking in or out.
            </p>
            <div
              className="font-mono"
              style={{
                marginTop: '0.75rem',
                padding: '0.5rem',
                backgroundColor: 'var(--bg-steel)',
                fontSize: '0.7rem',
                wordBreak: 'break-all',
                color: 'var(--text-secondary)'
              }}
            >
              {user?.qrPayload}
            </div>

            <LoadingButton
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ marginTop: '1rem' }}
              loading={rotatingQr}
              loadingText="Rotating..."
              onClick={handleRotateQr}
            >
              <RefreshCw size={14} /> Rotate / Reset QR Code
            </LoadingButton>
          </div>
        )}

        {tab === 'ATTENDANCE' && (
          <div className="panel">
            <div className="panel-header">
              <h2 className="font-display" style={{ fontSize: '1.6rem' }}>
                Personal Attendance History
              </h2>
              <span className="font-mono" style={{ fontSize: '0.8rem', color: 'var(--gold-primary)' }}>
                TOTAL VISITS: {user?.totalVisits || 0}
              </span>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date / Check-In</th>
                    <th>Check-Out</th>
                    <th>Duration</th>
                    <th>Method</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingData ? (
                    <Skeleton type="table-rows" rows={5} columns={5} />
                  ) : sessions.length === 0 ? (
                    <EmptyState colSpan={5} description="No attendance sessions have been recorded yet." />
                  ) : (
                    sessionsPagination.pageItems.map((s) => (
                      <tr key={s.id}>
                        <td className="font-mono">{formatDateTime(s.checkInAt)}</td>
                        <td className="font-mono">{formatDateTime(s.checkOutAt)}</td>
                        <td className="font-mono">
                          {s.durationMinutes ? `${s.durationMinutes} mins` : 'Active'}
                        </td>
                        <td className="font-mono">{s.checkInMethod}</td>
                        <td>
                          <StatusBadge status={s.status} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {!loadingData && (
              <Pagination
                page={sessionsPagination.page}
                totalPages={sessionsPagination.totalPages}
                totalItems={sessionsPagination.totalItems}
                startIndex={sessionsPagination.startIndex}
                endIndex={sessionsPagination.endIndex}
                onPageChange={sessionsPagination.setPage}
                label="sessions"
              />
            )}
          </div>
        )}

        {tab === 'PROFILE' && (
          <div className="grid-2">
            <div className="panel">
              <div className="panel-header">
                <h2 className="font-display" style={{ fontSize: '1.5rem' }}>
                  Personal Details
                </h2>
              </div>
              <form onSubmit={handleSaveProfile}>
                <div className="form-group">
                  <label className="form-label">Email (Contact Admin to change)</label>
                  <input className="input" value={user?.email || ''} disabled />
                </div>
                <div className="form-group">
                  <label className="form-label">Full Name</label>
                  <input
                    className="input"
                    required
                    value={profileForm.fullName}
                    onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Username</label>
                  <input
                    className="input"
                    required
                    value={profileForm.username}
                    onChange={(e) => setProfileForm({ ...profileForm, username: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Phone Number</label>
                  <input
                    className="input"
                    required
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  />
                </div>
                <LoadingButton
                  type="submit"
                  className="btn btn-primary"
                  loading={savingProfile}
                  loadingText="Saving..."
                >
                  Save Profile Changes
                </LoadingButton>
              </form>
            </div>

            <div className="panel">
              <div className="panel-header">
                <h2 className="font-display" style={{ fontSize: '1.5rem' }}>
                  Change Password
                </h2>
              </div>
              <form onSubmit={handleChangePassword}>
                <div className="form-group">
                  <label className="form-label">New Password (8+ chars, letter & number)</label>
                  <input
                    className="input"
                    type="password"
                    required
                    minLength={8}
                    value={passwordForm.newPassword}
                    onChange={(e) =>
                      setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Confirm Password</label>
                  <input
                    className="input"
                    type="password"
                    required
                    minLength={8}
                    value={passwordForm.confirmPassword}
                    onChange={(e) =>
                      setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })
                    }
                  />
                </div>
                <LoadingButton
                  type="submit"
                  className="btn btn-secondary"
                  loading={savingPassword}
                  loadingText="Updating..."
                >
                  Update Password
                </LoadingButton>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
