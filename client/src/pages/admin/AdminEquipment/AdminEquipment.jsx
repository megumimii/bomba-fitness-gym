import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useDebounce } from '../../../hooks/useDebounce.js';
import { usePagination } from '../../../hooks/usePagination.js';
import { EmptyState } from '../../../components/ui/EmptyState/EmptyState.jsx';
import { FileDropzone } from '../../../components/ui/FileDropzone/FileDropzone.jsx';
import { FilterChips } from '../../../components/ui/FilterChips/FilterChips.jsx';
import { LoadingButton } from '../../../components/ui/LoadingButton/LoadingButton.jsx';
import { Modal } from '../../../components/ui/Modal/Modal.jsx';
import { Pagination } from '../../../components/ui/Pagination/Pagination.jsx';
import { SearchBar } from '../../../components/ui/SearchBar/SearchBar.jsx';
import { Skeleton } from '../../../components/ui/Skeleton/Skeleton.jsx';
import { StatusBadge } from '../../../components/ui/StatusBadge/StatusBadge.jsx';

export function AdminEquipment() {
  const { apiFetch } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [includeArchived, setIncludeArchived] = useState('ACTIVE');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    category: 'FREE WEIGHTS',
    description: '',
    status: 'AVAILABLE',
    notes: ''
  });
  const [imageFile, setImageFile] = useState(null);
  const [imageError, setImageError] = useState('');

  // Status/Maintenance Modal
  const [statusModal, setStatusModal] = useState({ open: false, item: null, status: 'UNDER_MAINTENANCE', notes: '' });
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [archivingId, setArchivingId] = useState(null);

  const loadEquipment = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (includeArchived === 'ALL') params.set('includeArchived', 'true');
      const data = await apiFetch(`/equipment?${params.toString()}`);
      setItems(data.equipment || []);
    } finally {
      setLoading(false);
    }
  }, [apiFetch, debouncedSearch, statusFilter, includeArchived]);

  useEffect(() => {
    loadEquipment().catch(() => {});
  }, [loadEquipment]);

  const pagination = usePagination(
    items,
    10,
    `${debouncedSearch}|${statusFilter}|${includeArchived}`
  );

  const openForm = (eq = null) => {
    setEditing(eq);
    setImageFile(null);
    setImageError('');
    setForm(
      eq
        ? {
            name: eq.name,
            category: eq.category,
            description: eq.description || '',
            status: eq.status,
            notes: eq.notes || ''
          }
        : { name: '', category: 'FREE WEIGHTS', description: '', status: 'AVAILABLE', notes: '' }
    );
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('name', form.name);
      fd.append('category', form.category);
      fd.append('description', form.description);
      fd.append('status', form.status);
      fd.append('notes', form.notes);
      if (imageFile) fd.append('image', imageFile);

      if (editing) {
        await apiFetch(`/equipment/${editing.id}`, { method: 'PUT', body: fd });
      } else {
        await apiFetch('/equipment', { method: 'POST', body: fd });
      }
      setFormOpen(false);
      setFeedback({ type: 'success', text: 'Equipment record saved.' });
      loadEquipment();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (e) => {
    e.preventDefault();
    setUpdatingStatus(true);
    try {
      await apiFetch(`/equipment/${statusModal.item.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: statusModal.status,
          maintenanceNotes: statusModal.notes
        })
      });
      setStatusModal({ open: false, item: null, status: 'UNDER_MAINTENANCE', notes: '' });
      setFeedback({ type: 'success', text: 'Equipment status & maintenance log recorded.' });
      loadEquipment();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleArchive = async (item) => {
    setArchivingId(item.id);
    try {
      await apiFetch(`/equipment/${item.id}/archive`, {
        method: 'PATCH',
        body: JSON.stringify({ archive: !item.isArchived })
      });
      loadEquipment();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setArchivingId(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
        <div>
          <span className="eyebrow">Assets & Maintenance</span>
          <h1 className="section-title">Equipment Registry</h1>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => openForm()}>
          <Plus size={16} /> Add Equipment
        </button>
      </div>

      {feedback.text && (
        <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {feedback.text}
        </div>
      )}

      <div className="toolbar-row">
        <SearchBar value={search} onChange={setSearch} placeholder="Search equipment..." />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
          <FilterChips
            options={['ALL', 'AVAILABLE', 'UNDER_MAINTENANCE', 'UNAVAILABLE', 'RETIRED']}
            value={statusFilter}
            onChange={setStatusFilter}
          />
          <FilterChips
            options={[
              { value: 'ACTIVE', label: 'Active' },
              { value: 'ALL', label: 'Include Archived' }
            ]}
            value={includeArchived}
            onChange={setIncludeArchived}
          />
        </div>
      </div>

      <div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Equipment</th>
                <th>Category</th>
                <th>Status</th>
                <th>Notes</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <Skeleton type="table-rows" rows={5} columns={5} />
              ) : items.length === 0 ? (
                <EmptyState colSpan={5} description="No equipment matches your current search or filter." />
              ) : (
                pagination.pageItems.map((eq) => (
                  <tr key={eq.id}>
                    <td>
                      <Link to={`/admin/equipment/${eq.id}`} style={{ fontWeight: 600, color: 'var(--gold-primary)' }}>
                        {eq.name}
                      </Link>
                      {eq.isArchived && (
                        <span className="badge badge-danger" style={{ marginLeft: '0.5rem' }}>
                          Archived
                        </span>
                      )}
                    </td>
                    <td className="font-mono" style={{ fontSize: '0.78rem' }}>
                      {eq.category}
                    </td>
                    <td>
                      <StatusBadge status={eq.status} />
                    </td>
                    <td style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', maxWidth: '20rem' }}>
                      {eq.notes || '—'}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.45rem' }}>
                        <Link to={`/admin/equipment/${eq.id}`} className="btn btn-secondary btn-sm">
                          History
                        </Link>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() =>
                            setStatusModal({
                              open: true,
                              item: eq,
                              status: eq.status,
                              notes: ''
                            })
                          }
                        >
                          Status / Maint.
                        </button>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => openForm(eq)}>
                          Edit
                        </button>
                        <LoadingButton
                          type="button"
                          className="btn btn-danger btn-sm"
                          loading={archivingId === eq.id}
                          loadingText={eq.isArchived ? 'Restoring...' : 'Archiving...'}
                          onClick={() => handleArchive(eq)}
                        >
                          {eq.isArchived ? 'Restore' : 'Archive'}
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
            label="equipment"
          />
        )}
      </div>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Equipment' : 'Add Equipment'}>
        <form onSubmit={handleSave}>
          <div className="form-group">
            <label className="form-label">Equipment Name</label>
            <input
              className="input"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Category</label>
            <input
              className="input"
              required
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              placeholder="FREE WEIGHTS, STRENGTH MACHINES, CABLES, CARDIO"
            />
          </div>
          {!editing && (
            <div className="form-group">
              <label className="form-label">Initial Status</label>
              <select
                className="select"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="AVAILABLE">Available</option>
                <option value="UNDER_MAINTENANCE">Under Maintenance</option>
                <option value="UNAVAILABLE">Unavailable</option>
              </select>
            </div>
          )}
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              className="textarea"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Notes</label>
            <input
              className="input"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
          <FileDropzone
            label="Equipment Image (optional)"
            hint="JPEG, PNG, WebP · Max 5 MB · Uploaded on save"
            files={imageFile ? [imageFile] : []}
            onFilesChange={(next) => setImageFile(next[0] || null)}
            existingItems={
              editing?.imageUrl
                ? [{ url: editing.imageUrl, type: 'image', label: 'Current equipment photo' }]
                : []
            }
            error={imageError}
            onError={setImageError}
          />
          <LoadingButton
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%' }}
            loading={saving}
            loadingText="Saving..."
          >
            Save Equipment
          </LoadingButton>
        </form>
      </Modal>

      <Modal
        open={statusModal.open}
        onClose={() => setStatusModal({ open: false, item: null, status: 'UNDER_MAINTENANCE', notes: '' })}
        title={`Update Status: ${statusModal.item?.name || ''}`}
      >
        <form onSubmit={handleStatusChange}>
          <div className="form-group">
            <label className="form-label">New Status</label>
            <select
              className="select"
              value={statusModal.status}
              onChange={(e) => setStatusModal({ ...statusModal, status: e.target.value })}
            >
              <option value="AVAILABLE">Available</option>
              <option value="UNDER_MAINTENANCE">Under Maintenance</option>
              <option value="UNAVAILABLE">Unavailable</option>
              <option value="RETIRED">Retired</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Maintenance / Status Notes (Recorded in History)</label>
            <textarea
              className="textarea"
              required
              value={statusModal.notes}
              onChange={(e) => setStatusModal({ ...statusModal, notes: e.target.value })}
              placeholder="Describe inspection, parts replaced, or repair reason..."
            />
          </div>
          <LoadingButton
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%' }}
            loading={updatingStatus}
            loadingText="Saving..."
          >
            Save Status & Log Maintenance
          </LoadingButton>
        </form>
      </Modal>
    </div>
  );
}
