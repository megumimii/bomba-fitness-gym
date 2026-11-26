import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QrCode, UserPlus } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useDebounce } from '../../../hooks/useDebounce.js';
import { usePagination } from '../../../hooks/usePagination.js';
import { EmptyState } from '../../../components/ui/EmptyState/EmptyState.jsx';
import { FilterChips } from '../../../components/ui/FilterChips/FilterChips.jsx';
import { LoadingButton } from '../../../components/ui/LoadingButton/LoadingButton.jsx';
import { Modal } from '../../../components/ui/Modal/Modal.jsx';
import { Pagination } from '../../../components/ui/Pagination/Pagination.jsx';
import { QRCodeDisplay } from '../../../components/ui/QRCodeDisplay/QRCodeDisplay.jsx';
import { SearchBar } from '../../../components/ui/SearchBar/SearchBar.jsx';
import { Skeleton } from '../../../components/ui/Skeleton/Skeleton.jsx';
import { StatusBadge } from '../../../components/ui/StatusBadge/StatusBadge.jsx';
import { formatDateTime } from '../../../utils/formatters.js';

export function AdminClients() {
  const { apiFetch } = useAuth();
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState('ACTIVE');
  const [attendanceFilter, setAttendanceFilter] = useState('ALL');
  const [membershipFilter, setMembershipFilter] = useState('ALL');
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Walk-in creation modal
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [walkInForm, setWalkInForm] = useState({
    fullName: '',
    username: '',
    email: '',
    phone: '',
    membershipType: 'NON_MEMBER'
  });
  const [walkInResult, setWalkInResult] = useState(null);

  // Registration QR modal
  const [qrModal, setQrModal] = useState({ open: false, data: null });
  const [generatingQr, setGeneratingQr] = useState(false);
  const [savingWalkIn, setSavingWalkIn] = useState(false);
  const [archivingId, setArchivingId] = useState(null);

  const loadClients = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (attendanceFilter !== 'ALL') params.set('attendanceStatus', attendanceFilter);
      if (membershipFilter !== 'ALL') params.set('membershipType', membershipFilter);

      const data = await apiFetch(`/clients?${params.toString()}`);
      setClients(data.clients || []);
    } finally {
      setLoading(false);
    }
  }, [apiFetch, debouncedSearch, statusFilter, attendanceFilter, membershipFilter]);

  useEffect(() => {
    loadClients().catch(() => {});
  }, [loadClients]);

  const pagination = usePagination(
    clients,
    10,
    `${debouncedSearch}|${statusFilter}|${attendanceFilter}|${membershipFilter}`
  );

  const handleGenerateQr = async () => {
    setGeneratingQr(true);
    try {
      const data = await apiFetch('/clients/registration-qr', { method: 'POST' });
      setQrModal({ open: true, data });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setGeneratingQr(false);
    }
  };

  const handleCreateWalkIn = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    setSavingWalkIn(true);
    try {
      const res = await apiFetch('/clients/walk-in', {
        method: 'POST',
        body: JSON.stringify(walkInForm)
      });
      setWalkInResult(res);
      setWalkInForm({ fullName: '', username: '', email: '', phone: '', membershipType: 'NON_MEMBER' });
      loadClients();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSavingWalkIn(false);
    }
  };

  const handleArchiveToggle = async (client) => {
    const archive = client.accountStatus === 'ACTIVE';
    setArchivingId(client.uid);
    try {
      await apiFetch(`/clients/${client.uid}/archive`, {
        method: 'PATCH',
        body: JSON.stringify({ archive })
      });
      setFeedback({
        type: 'success',
        text: `${client.fullName} ${archive ? 'archived' : 'restored'}.`
      });
      loadClients();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setArchivingId(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
        <div>
          <span className="eyebrow">Directory</span>
          <h1 className="section-title">Clients Management</h1>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
          <LoadingButton
            type="button"
            className="btn btn-secondary btn-sm"
            loading={generatingQr}
            loadingText="Generating..."
            onClick={handleGenerateQr}
          >
            <QrCode size={16} /> 30m Registration QR
          </LoadingButton>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              setWalkInResult(null);
              setWalkInOpen(true);
            }}
          >
            <UserPlus size={16} /> Add Offline Client
          </button>
        </div>
      </div>

      {feedback.text && (
        <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {feedback.text}
        </div>
      )}

      <div className="toolbar-row">
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search name, username, email, phone..."
        />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
          <FilterChips
            options={['ACTIVE', 'ARCHIVED', 'ALL']}
            value={statusFilter}
            onChange={setStatusFilter}
          />
          <FilterChips
            options={[
              { value: 'ALL', label: 'Any Floor State' },
              { value: 'INSIDE', label: 'Inside' },
              { value: 'OUTSIDE', label: 'Outside' }
            ]}
            value={attendanceFilter}
            onChange={setAttendanceFilter}
          />
          <FilterChips
            options={[
              { value: 'ALL', label: 'All Passes' },
              { value: 'MEMBER', label: 'Monthly Member' },
              { value: 'NON_MEMBER', label: 'Day Pass' }
            ]}
            value={membershipFilter}
            onChange={setMembershipFilter}
          />
        </div>
      </div>

      <div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Client</th>
                <th>Contact</th>
                <th>Membership</th>
                <th>Floor State</th>
                <th>Account</th>
                <th>Visits</th>
                <th>Registered</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <Skeleton type="table-rows" rows={5} columns={8} />
              ) : clients.length === 0 ? (
                <EmptyState colSpan={8} description="No clients match your current search or filter." />
              ) : (
                pagination.pageItems.map((c) => (
                  <tr key={c.uid}>
                    <td>
                      <Link
                        to={`/admin/clients/${c.uid}`}
                        style={{ fontWeight: 600, color: 'var(--gold-primary)' }}
                      >
                        {c.fullName}
                      </Link>
                      <div className="font-mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        @{c.username}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontSize: '0.85rem' }}>{c.email}</div>
                      <div className="font-mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        {c.phone}
                      </div>
                    </td>
                    <td>
                      <StatusBadge status={c.membershipType || 'NON_MEMBER'} />
                    </td>
                    <td>
                      <StatusBadge status={c.attendanceStatus} />
                    </td>
                    <td>
                      <StatusBadge status={c.accountStatus} />
                    </td>
                    <td className="font-mono">{c.totalVisits || 0}</td>
                    <td className="font-mono" style={{ fontSize: '0.78rem' }}>
                      {formatDateTime(c.createdAt)}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.45rem' }}>
                        <Link to={`/admin/clients/${c.uid}`} className="btn btn-secondary btn-sm">
                          View
                        </Link>
                        <LoadingButton
                          type="button"
                          className="btn btn-danger btn-sm"
                          loading={archivingId === c.uid}
                          loadingText={c.accountStatus === 'ACTIVE' ? 'Archiving...' : 'Restoring...'}
                          onClick={() => handleArchiveToggle(c)}
                        >
                          {c.accountStatus === 'ACTIVE' ? 'Archive' : 'Restore'}
                        </LoadingButton>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {!loading && (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            totalItems={pagination.totalItems}
            startIndex={pagination.startIndex}
            endIndex={pagination.endIndex}
            onPageChange={pagination.setPage}
            label="clients"
          />
        )}
      </div>

      <Modal
        open={walkInOpen}
        onClose={() => setWalkInOpen(false)}
        title="Add Walk-In Client (Offline)"
      >
        {walkInResult ? (
          <div>
            <div className="alert alert-success">
              Created client <strong>{walkInResult.client.fullName}</strong>.
            </div>
            <div className="panel" style={{ borderColor: 'var(--gold-primary)', marginBottom: '1rem' }}>
              <div className="eyebrow">One-Time Temporary Password</div>
              <div className="font-mono" style={{ fontSize: '1.5rem', color: 'var(--gold-bright)', marginBlock: '0.4rem' }}>
                {walkInResult.temporaryPassword}
              </div>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                {walkInResult.notice}
              </p>
            </div>
            <button type="button" className="btn btn-primary" onClick={() => setWalkInOpen(false)}>
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleCreateWalkIn}>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input
                className="input"
                required
                value={walkInForm.fullName}
                onChange={(e) => setWalkInForm({ ...walkInForm, fullName: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Username</label>
              <input
                className="input"
                required
                value={walkInForm.username}
                onChange={(e) => setWalkInForm({ ...walkInForm, username: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Email</label>
              <input
                className="input"
                type="email"
                required
                value={walkInForm.email}
                onChange={(e) => setWalkInForm({ ...walkInForm, email: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Phone Number</label>
              <input
                className="input"
                required
                value={walkInForm.phone}
                onChange={(e) => setWalkInForm({ ...walkInForm, phone: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Membership Type</label>
              <select
                className="select"
                value={walkInForm.membershipType}
                onChange={(e) => setWalkInForm({ ...walkInForm, membershipType: e.target.value })}
              >
                <option value="NON_MEMBER">Non-Member (Day Pass)</option>
                <option value="MEMBER">Member (Monthly Membership)</option>
              </select>
            </div>
            <LoadingButton
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%' }}
              loading={savingWalkIn}
              loadingText="Creating..."
            >
              Create Client & Generate Temp Password
            </LoadingButton>
          </form>
        )}
      </Modal>

      <Modal
        open={qrModal.open}
        onClose={() => setQrModal({ open: false, data: null })}
        title="30-Minute Single-Use Registration QR"
      >
        {qrModal.data && (
          <div style={{ textAlign: 'center' }}>
            <QRCodeDisplay
              value={`${window.location.origin}${qrModal.data.registrationPath}`}
              size={220}
              caption="SCAN TO REGISTER (30-MIN SINGLE USE)"
            />
            <div className="font-mono" style={{ marginTop: '1rem', fontSize: '0.75rem', wordBreak: 'break-all' }}>
              <a href={qrModal.data.registrationPath} target="_blank" rel="noreferrer" style={{ color: 'var(--gold-primary)' }}>
                {`${window.location.origin}${qrModal.data.registrationPath}`}
              </a>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
