import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import { usePagination } from '../../../hooks/usePagination.js';
import { EmptyState } from '../../../components/ui/EmptyState/EmptyState.jsx';
import { LoadingButton } from '../../../components/ui/LoadingButton/LoadingButton.jsx';
import { Pagination } from '../../../components/ui/Pagination/Pagination.jsx';
import { Skeleton } from '../../../components/ui/Skeleton/Skeleton.jsx';
import { StatusBadge } from '../../../components/ui/StatusBadge/StatusBadge.jsx';
import { formatDateTime } from '../../../utils/formatters.js';

export function AdminEquipmentDetail() {
  const { id } = useParams();
  const { apiFetch } = useAuth();
  const [equipment, setEquipment] = useState(null);
  const [logs, setLogs] = useState([]);
  const [status, setStatus] = useState('AVAILABLE');
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [submitting, setSubmitting] = useState(false);

  const loadDetail = useCallback(async () => {
    const data = await apiFetch(`/equipment/${id}`);
    setEquipment(data.equipment);
    setLogs(data.logs || []);
    setStatus(data.equipment.status);
  }, [apiFetch, id]);

  useEffect(() => {
    loadDetail().catch(() => {});
  }, [loadDetail]);

  const logsPagination = usePagination(logs, 10, id);

  const handleLogMaintenance = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    setSubmitting(true);
    try {
      await apiFetch(`/equipment/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, maintenanceNotes: notes })
      });
      setNotes('');
      setFeedback({ type: 'success', text: 'Maintenance event recorded.' });
      loadDetail();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  if (!equipment) return <Skeleton type="detail" label="Loading equipment details..." />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <Link to="/admin/equipment" className="font-mono" style={{ fontSize: '0.8rem', color: 'var(--gold-primary)' }}>
          <ArrowLeft size={14} style={{ display: 'inline', verticalAlign: 'text-bottom' }} /> Back to Equipment
        </Link>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.5rem' }}>
          <h1 className="section-title">{equipment.name}</h1>
          <StatusBadge status={equipment.status} />
        </div>
        <div className="font-mono" style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
          {equipment.category} · Added {formatDateTime(equipment.dateAdded)}
        </div>
      </div>

      {feedback.text && (
        <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {feedback.text}
        </div>
      )}

      <div className="grid-2">
        <div className="panel">
          <div className="panel-header">
            <h2 className="font-display" style={{ fontSize: '1.45rem' }}>
              Equipment Info
            </h2>
          </div>
          {equipment.imageUrl && (
            <img
              src={equipment.imageUrl}
              alt={equipment.name}
              style={{ maxHeight: '14rem', objectFit: 'cover', marginBottom: '1rem', border: '1px solid var(--border-structural)' }}
            />
          )}
          <p style={{ color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
            {equipment.description || 'No description provided.'}
          </p>
          <div className="font-mono" style={{ fontSize: '0.8rem', color: 'var(--gold-primary)' }}>
            Latest Note: {equipment.notes || 'None'}
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <h2 className="font-display" style={{ fontSize: '1.45rem' }}>
              Record Maintenance / Status Event
            </h2>
          </div>
          <form onSubmit={handleLogMaintenance}>
            <div className="form-group">
              <label className="form-label">Status</label>
              <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="AVAILABLE">Available</option>
                <option value="UNDER_MAINTENANCE">Under Maintenance</option>
                <option value="UNAVAILABLE">Unavailable</option>
                <option value="RETIRED">Retired</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Maintenance Notes</label>
              <textarea
                className="textarea"
                required
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Log repair, calibration, or safety inspection..."
              />
            </div>
            <LoadingButton type="submit" className="btn btn-primary" loading={submitting} loadingText="Recording...">
              Record Maintenance Event
            </LoadingButton>
          </form>
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2 className="font-display" style={{ fontSize: '1.45rem' }}>
            Maintenance & Status History
          </h2>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Transition</th>
                <th>Notes</th>
                <th>Performed By</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 ? (
                <EmptyState colSpan={4} description="No maintenance history has been recorded yet." />
              ) : (
                logsPagination.pageItems.map((l) => (
                  <tr key={l.id}>
                    <td className="font-mono">{formatDateTime(l.createdAt)}</td>
                    <td className="font-mono">
                      {l.previousStatus} → {l.newStatus}
                    </td>
                    <td>{l.maintenanceNotes}</td>
                    <td>{l.performedByName}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          page={logsPagination.page}
          totalPages={logsPagination.totalPages}
          totalItems={logsPagination.totalItems}
          startIndex={logsPagination.startIndex}
          endIndex={logsPagination.endIndex}
          onPageChange={logsPagination.setPage}
          label="entries"
        />
      </div>
    </div>
  );
}
