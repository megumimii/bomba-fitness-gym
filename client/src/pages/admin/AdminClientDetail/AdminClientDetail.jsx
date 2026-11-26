import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import { usePagination } from '../../../hooks/usePagination.js';
import { EmptyState } from '../../../components/ui/EmptyState/EmptyState.jsx';
import { LoadingButton } from '../../../components/ui/LoadingButton/LoadingButton.jsx';
import { Pagination } from '../../../components/ui/Pagination/Pagination.jsx';
import { QRCodeDisplay } from '../../../components/ui/QRCodeDisplay/QRCodeDisplay.jsx';
import { Skeleton } from '../../../components/ui/Skeleton/Skeleton.jsx';
import { StatusBadge } from '../../../components/ui/StatusBadge/StatusBadge.jsx';
import { formatDateTime } from '../../../utils/formatters.js';

export function AdminClientDetail() {
  const { id } = useParams();
  const { apiFetch } = useAuth();
  const [client, setClient] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    username: '',
    email: '',
    membershipType: 'NON_MEMBER'
  });
  const [notice, setNotice] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);
  const [rotatingQr, setRotatingQr] = useState(false);

  const loadDetail = useCallback(async () => {
    const data = await apiFetch(`/clients/${id}`);
    setClient(data.client);
    setSessions(data.recentAttendance || []);
    setForm({
      fullName: data.client.fullName || '',
      phone: data.client.phone || '',
      username: data.client.username || '',
      email: data.client.email || '',
      membershipType: data.client.membershipType || 'NON_MEMBER'
    });
  }, [apiFetch, id]);

  useEffect(() => {
    loadDetail().catch(() => {});
  }, [loadDetail]);

  const sessionsPagination = usePagination(sessions, 10, id);

  const handleSave = async (e) => {
    e.preventDefault();
    setNotice({ type: '', text: '' });
    setSaving(true);
    try {
      await apiFetch(`/clients/${id}`, { method: 'PUT', body: JSON.stringify(form) });
      setNotice({ type: 'success', text: 'Client record updated.' });
      loadDetail();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleRotateQr = async () => {
    setRotatingQr(true);
    try {
      await apiFetch(`/clients/${id}/rotate-qr`, { method: 'POST' });
      setNotice({ type: 'success', text: 'Client QR code rotated.' });
      loadDetail();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setRotatingQr(false);
    }
  };

  if (!client) return <Skeleton type="detail" label="Loading client dossier..." />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <Link to="/admin/clients" className="font-mono" style={{ fontSize: '0.8rem', color: 'var(--gold-primary)' }}>
          <ArrowLeft size={14} style={{ display: 'inline', verticalAlign: 'text-bottom' }} /> Back to Clients
        </Link>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.5rem', gap: '1rem' }}>
          <h1 className="section-title">{client.fullName}</h1>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <StatusBadge status={client.membershipType || 'NON_MEMBER'} />
            <StatusBadge status={client.accountStatus} />
            <StatusBadge status={client.attendanceStatus} />
          </div>
        </div>
      </div>

      {notice.text && (
        <div className={`alert ${notice.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {notice.text}
        </div>
      )}

      <div className="grid-2">
        <div className="panel">
          <div className="panel-header">
            <h2 className="font-display" style={{ fontSize: '1.45rem' }}>
              Profile Information
            </h2>
          </div>
          <form onSubmit={handleSave}>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input
                className="input"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Username</label>
              <input
                className="input"
                required
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Email</label>
              <input
                className="input"
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Phone</label>
              <input
                className="input"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Membership Type</label>
              <select
                className="select"
                value={form.membershipType}
                onChange={(e) => setForm({ ...form, membershipType: e.target.value })}
              >
                <option value="NON_MEMBER">Non-Member (Day Pass)</option>
                <option value="MEMBER">Member (Monthly Membership)</option>
              </select>
            </div>
            <div className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
              Registered: {formatDateTime(client.createdAt)} · Total Visits: {client.totalVisits || 0}
            </div>
            <LoadingButton type="submit" className="btn btn-primary" loading={saving} loadingText="Saving...">
              Save Client Details
            </LoadingButton>
          </form>
        </div>

        <div className="panel" style={{ textAlign: 'center' }}>
          <div className="panel-header">
            <h2 className="font-display" style={{ fontSize: '1.45rem' }}>
              Member Attendance QR
            </h2>
            <LoadingButton
              type="button"
              className="btn btn-secondary btn-sm"
              loading={rotatingQr}
              loadingText="Rotating..."
              onClick={handleRotateQr}
            >
              <RefreshCw size={14} /> Rotate
            </LoadingButton>
          </div>
          <QRCodeDisplay
            value={client.qrPayload}
            size={185}
            caption={`@${client.username} · v${client.qrTokenVersion}`}
          />
          <div className="font-mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.75rem', wordBreak: 'break-all' }}>
            {client.qrPayload}
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2 className="font-display" style={{ fontSize: '1.45rem' }}>
            Attendance History ({sessions.length})
          </h2>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Check-In</th>
                <th>Check-Out</th>
                <th>Method</th>
                <th>Duration</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {sessions.length === 0 ? (
                <EmptyState colSpan={5} description="No attendance sessions recorded for this client yet." />
              ) : (
                sessionsPagination.pageItems.map((s) => (
                  <tr key={s.id}>
                    <td className="font-mono">{formatDateTime(s.checkInAt)}</td>
                    <td className="font-mono">{formatDateTime(s.checkOutAt)}</td>
                    <td className="font-mono">{s.checkInMethod}</td>
                    <td className="font-mono">{s.durationMinutes ? `${s.durationMinutes} min` : 'Active'}</td>
                    <td>
                      <StatusBadge status={s.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          page={sessionsPagination.page}
          totalPages={sessionsPagination.totalPages}
          totalItems={sessionsPagination.totalItems}
          startIndex={sessionsPagination.startIndex}
          endIndex={sessionsPagination.endIndex}
          onPageChange={sessionsPagination.setPage}
          label="sessions"
        />
      </div>
    </div>
  );
}
