import { useCallback, useEffect, useMemo, useState } from 'react';
import { GripVertical, Plus, Save } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import { usePagination } from '../../../hooks/usePagination.js';
import { EmptyState } from '../../../components/ui/EmptyState/EmptyState.jsx';
import { FileDropzone } from '../../../components/ui/FileDropzone/FileDropzone.jsx';
import { FilterChips } from '../../../components/ui/FilterChips/FilterChips.jsx';
import { LoadingButton } from '../../../components/ui/LoadingButton/LoadingButton.jsx';
import { Modal } from '../../../components/ui/Modal/Modal.jsx';
import { Pagination } from '../../../components/ui/Pagination/Pagination.jsx';
import { Skeleton } from '../../../components/ui/Skeleton/Skeleton.jsx';
import { StatusBadge } from '../../../components/ui/StatusBadge/StatusBadge.jsx';
import './admin-coaches.css';

export function AdminCoaches() {
  const { apiFetch } = useAuth();
  const [coaches, setCoaches] = useState([]);
  const [savedOrderIds, setSavedOrderIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [includeArchived, setIncludeArchived] = useState('ACTIVE');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    fullName: '',
    title: '',
    specialties: '',
    bio: ''
  });
  const [imageFile, setImageFile] = useState(null);
  const [imageError, setImageError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);
  const [archivingId, setArchivingId] = useState(null);
  const [draggedId, setDraggedId] = useState(null);
  const [dragOverId, setDragOverId] = useState(null);

  const loadCoaches = useCallback(async () => {
    setLoading(true);
    try {
      const q = includeArchived === 'ALL' ? '?includeArchived=true' : '';
      const data = await apiFetch(`/coaches${q}`);
      const list = data.coaches || [];
      setCoaches(list);
      setSavedOrderIds(list.map((c) => c.id));
    } finally {
      setLoading(false);
    }
  }, [apiFetch, includeArchived]);

  useEffect(() => {
    loadCoaches().catch(() => {});
  }, [loadCoaches]);

  const pagination = usePagination(coaches, 9, includeArchived);

  const hasOrderChanges = useMemo(() => {
    if (coaches.length !== savedOrderIds.length) return false;
    return coaches.some((c, idx) => c.id !== savedOrderIds[idx]);
  }, [coaches, savedOrderIds]);

  const openModal = (coach = null) => {
    setEditing(coach);
    setImageFile(null);
    setImageError('');
    setForm(
      coach
        ? {
            fullName: coach.fullName,
            title: coach.title,
            specialties: (coach.specialties || []).join(', '),
            bio: coach.bio || ''
          }
        : { fullName: '', title: '', specialties: '', bio: '' }
    );
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('fullName', form.fullName);
      fd.append('title', form.title);
      fd.append('specialties', form.specialties);
      fd.append('bio', form.bio);
      if (imageFile) fd.append('image', imageFile);

      if (editing) {
        await apiFetch(`/coaches/${editing.id}`, { method: 'PUT', body: fd });
      } else {
        await apiFetch('/coaches', { method: 'POST', body: fd });
      }
      setModalOpen(false);
      setFeedback({ type: 'success', text: 'Coach saved successfully.' });
      loadCoaches();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async (coach) => {
    setArchivingId(coach.id);
    try {
      await apiFetch(`/coaches/${coach.id}/archive`, {
        method: 'PATCH',
        body: JSON.stringify({ archive: !coach.isArchived })
      });
      loadCoaches();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setArchivingId(null);
    }
  };

  const moveCoach = (fromId, toId) => {
    if (!fromId || !toId || fromId === toId) return;
    setCoaches((prev) => {
      const fromIndex = prev.findIndex((c) => c.id === fromId);
      const toIndex = prev.findIndex((c) => c.id === toId);
      if (fromIndex === -1 || toIndex === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  const handleDragStart = (e, coachId) => {
    setDraggedId(coachId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', coachId);
  };

  const handleDragOver = (e, coachId) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverId !== coachId) setDragOverId(coachId);
  };

  const handleDrop = (e, targetId) => {
    e.preventDefault();
    const sourceId = draggedId || e.dataTransfer.getData('text/plain');
    moveCoach(sourceId, targetId);
    setDraggedId(null);
    setDragOverId(null);
  };

  const handleDragEnd = () => {
    setDraggedId(null);
    setDragOverId(null);
  };

  const handleSaveOrder = async () => {
    if (!hasOrderChanges) return;
    setFeedback({ type: '', text: '' });
    setSavingOrder(true);
    try {
      await apiFetch('/coaches/reorder', {
        method: 'PATCH',
        body: JSON.stringify({ orderedIds: coaches.map((c) => c.id) })
      });
      setSavedOrderIds(coaches.map((c) => c.id));
      setFeedback({ type: 'success', text: 'Coach display order updated.' });
      await loadCoaches();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSavingOrder(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
        <div>
          <span className="eyebrow">Public Roster</span>
          <h1 className="section-title">Coaches Management</h1>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.65rem' }}>
          <LoadingButton
            type="button"
            className={`btn btn-sm ${hasOrderChanges ? 'btn-primary' : 'btn-secondary'}`}
            disabled={!hasOrderChanges}
            loading={savingOrder}
            loadingText="Saving Order..."
            onClick={handleSaveOrder}
          >
            <Save size={15} /> Save Order
          </LoadingButton>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => openModal()}>
            <Plus size={16} /> Add Coach
          </button>
        </div>
      </div>

      {feedback.text && (
        <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {feedback.text}
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
        <FilterChips
          options={[
            { value: 'ACTIVE', label: 'Active Coaches' },
            { value: 'ALL', label: 'Include Archived' }
          ]}
          value={includeArchived}
          onChange={setIncludeArchived}
        />
        {!loading && coaches.length > 1 && (
          <span className="font-mono" style={{ fontSize: '0.72rem', color: hasOrderChanges ? 'var(--gold-primary)' : 'var(--text-muted)' }}>
            {hasOrderChanges ? 'UNSAVED ORDER CHANGES — CLICK SAVE ORDER TO APPLY' : 'DRAG AND DROP CARDS TO REORDER'}
          </span>
        )}
      </div>

      {loading ? (
        <Skeleton type="card" count={3} columns={3} imageHeight="14rem" showFooter label="Loading coaches..." />
      ) : coaches.length === 0 ? (
        <EmptyState description="No coaches match the selected filter." />
      ) : (
        <>
          <div className="grid-3">
            {pagination.pageItems.map((c, idx) => {
              const displayPosition = (pagination.page - 1) * 9 + idx + 1;
              const isDragging = draggedId === c.id;
              const isDropTarget = dragOverId === c.id && draggedId && draggedId !== c.id;

              return (
                <article
                  key={c.id}
                  className={`catalog-card coach-card-draggable ${isDragging ? 'coach-card-dragging' : ''} ${isDropTarget ? 'coach-card-drop-target' : ''}`}
                  draggable={!savingOrder}
                  onDragStart={(e) => handleDragStart(e, c.id)}
                  onDragOver={(e) => handleDragOver(e, c.id)}
                  onDragLeave={() => {
                    if (dragOverId === c.id) setDragOverId(null);
                  }}
                  onDrop={(e) => handleDrop(e, c.id)}
                  onDragEnd={handleDragEnd}
                  title="Drag card to reorder"
                >
                  <div className="catalog-img-box">
                    {c.imageUrl ? (
                      <img src={c.imageUrl} alt={c.fullName} style={{ objectPosition: 'center 20%' }} draggable={false} />
                    ) : (
                      <span className="font-mono">NO PHOTO</span>
                    )}
                  </div>
                  <div className="catalog-body">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="coach-order-handle font-mono">
                        <GripVertical size={14} aria-hidden="true" />
                        ORDER #{displayPosition}
                      </span>
                      <StatusBadge status={c.isArchived ? 'ARCHIVED' : 'ACTIVE'} />
                    </div>
                    <h3 className="font-display" style={{ fontSize: '1.5rem' }}>
                      {c.fullName}
                    </h3>
                    <div className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      {c.title}
                    </div>
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', flex: 1 }}>{c.bio}</p>
                    <div style={{ display: 'flex', gap: '0.5rem', paddingTop: '0.5rem' }}>
                      <button type="button" className="btn btn-secondary btn-sm" style={{ flex: 1 }} onClick={() => openModal(c)}>
                        Edit
                      </button>
                      <LoadingButton
                        type="button"
                        className="btn btn-danger btn-sm"
                        loading={archivingId === c.id}
                        loadingText={c.isArchived ? 'Restoring...' : 'Archiving...'}
                        onClick={() => handleArchive(c)}
                      >
                        {c.isArchived ? 'Restore' : 'Archive'}
                      </LoadingButton>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            totalItems={pagination.totalItems}
            startIndex={pagination.startIndex}
            endIndex={pagination.endIndex}
            onPageChange={pagination.setPage}
            label="coaches"
          />
        </>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Coach' : 'Add Coach'}>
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
            <label className="form-label">Title / Role</label>
            <input
              className="input"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Specialties (comma-separated)</label>
            <input
              className="input"
              value={form.specialties}
              onChange={(e) => setForm({ ...form, specialties: e.target.value })}
              placeholder="Powerlifting, Hypertrophy, Conditioning"
            />
          </div>
          <div className="form-group">
            <label className="form-label">Bio</label>
            <textarea
              className="textarea"
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
            />
          </div>
          <FileDropzone
            label="Profile Photo (optional)"
            hint="JPEG, PNG, WebP · Max 5 MB · Uploaded on save"
            files={imageFile ? [imageFile] : []}
            onFilesChange={(next) => setImageFile(next[0] || null)}
            existingItems={
              editing?.imageUrl
                ? [{ url: editing.imageUrl, type: 'image', label: 'Current profile photo' }]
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
            Save Coach
          </LoadingButton>
        </form>
      </Modal>
    </div>
  );
}
