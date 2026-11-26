import { useCallback, useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import { usePagination } from '../../../hooks/usePagination.js';
import { EmptyState } from '../../../components/ui/EmptyState/EmptyState.jsx';
import { LoadingButton } from '../../../components/ui/LoadingButton/LoadingButton.jsx';
import { Modal } from '../../../components/ui/Modal/Modal.jsx';
import { Pagination } from '../../../components/ui/Pagination/Pagination.jsx';
import { Skeleton } from '../../../components/ui/Skeleton/Skeleton.jsx';
import { StatusBadge } from '../../../components/ui/StatusBadge/StatusBadge.jsx';

export function AdminStaff() {
  const { user, apiFetch } = useAuth();
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    username: '',
    email: '',
    phone: '',
    role: 'ATTENDANT'
  });
  const [createdResult, setCreatedResult] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [creating, setCreating] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch('/staff');
      setStaff(data.staff || []);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadStaff().catch(() => { });
  }, [loadStaff]);

  const pagination = usePagination(staff, 10);

  const handleCreate = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    setCreating(true);
    try {
      const res = await apiFetch('/staff', { method: 'POST', body: JSON.stringify(form) });
      setCreatedResult(res);
      setForm({ fullName: '', username: '', email: '', phone: '', role: 'ATTENDANT' });
      loadStaff();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setCreating(false);
    }
  };

  const handleToggle = async (member) => {
    const nextStatus = member.accountStatus === 'ACTIVE' ? 'ARCHIVED' : 'ACTIVE';
    setTogglingId(member.uid);
    try {
      await apiFetch(`/staff/${member.uid}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ accountStatus: nextStatus })
      });
      loadStaff();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
        <div>
          <span className="eyebrow">Access Control</span>
          <h1 className="section-title">Staff & Attendants</h1>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => {
            setCreatedResult(null);
            setOpen(true);
          }}
        >
          <UserPlus size={16} /> Add Staff Account
        </button>
      </div>

      {feedback.text && (
        <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {feedback.text}
        </div>
      )}

      <div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Staff Member</th>
                <th>Role</th>
                <th>Email</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <Skeleton type="table-rows" rows={4} columns={5} />
              ) : staff.length === 0 ? (
                <EmptyState colSpan={5} description="No staff accounts found." />
              ) : (
                pagination.pageItems.map((s) => (
                  <tr key={s.uid}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{s.fullName}</div>
                      <div className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        @{s.username}
                      </div>
                    </td>
                    <td>
                      <span className="badge badge-gold">{s.role}</span>
                    </td>
                    <td>{s.email}</td>
                    <td>
                      <StatusBadge status={s.accountStatus} />
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {s.uid !== user?.uid && (
                        <LoadingButton
                          type="button"
                          className="btn btn-secondary btn-sm"
                          loading={togglingId === s.uid}
                          loadingText={s.accountStatus === 'ACTIVE' ? 'Deactivating...' : 'Reactivating...'}
                          onClick={() => handleToggle(s)}
                        >
                          {s.accountStatus === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}
                        </LoadingButton>
                      )}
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
            label="staff"
          />
        )}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Create Staff Account">
        {createdResult ? (
          <div>
            <div className="alert alert-success">
              Staff account created for <strong>{createdResult.staff.fullName}</strong>.
            </div>
            <div className="panel" style={{ borderColor: 'var(--gold-primary)', marginBottom: '1rem' }}>
              <div className="eyebrow">Initial Password (Shown Once)</div>
              <div className="font-mono" style={{ fontSize: '1.4rem', color: 'var(--gold-bright)', marginBlock: '0.4rem' }}>
                {createdResult.temporaryPassword}
              </div>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                Staff member will be required to change this password on first login.
              </p>
            </div>
            <button type="button" className="btn btn-primary" onClick={() => setOpen(false)}>
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleCreate}>
            <div className="form-group">
              <label className="form-label">Role</label>
              <select
                className="select"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                <option value="ATTENDANT">Gym Attendant (Floor Ops Only)</option>
                <option value="ADMIN">Admin (Full Access)</option>
              </select>
            </div>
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
              <label className="form-label">Phone (optional)</label>
              <input
                className="input"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <LoadingButton
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%' }}
              loading={creating}
              loadingText="Creating..."
            >
              Create Staff Account
            </LoadingButton>
          </form>
        )}
      </Modal>
    </div>
  );
}
