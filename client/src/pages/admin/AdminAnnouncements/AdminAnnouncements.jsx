import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import { usePagination } from '../../../hooks/usePagination.js';
import { EmptyState } from '../../../components/ui/EmptyState/EmptyState.jsx';
import { FileDropzone } from '../../../components/ui/FileDropzone/FileDropzone.jsx';
import { LoadingButton } from '../../../components/ui/LoadingButton/LoadingButton.jsx';
import { Modal } from '../../../components/ui/Modal/Modal.jsx';
import { Pagination } from '../../../components/ui/Pagination/Pagination.jsx';
import { Skeleton } from '../../../components/ui/Skeleton/Skeleton.jsx';
import { StatusBadge } from '../../../components/ui/StatusBadge/StatusBadge.jsx';
import { formatDateTime } from '../../../utils/formatters.js';

const MAX_MEDIA_FILES = 8;
const ALLOWED_MEDIA_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/webm',
  'video/quicktime'
];

export function AdminAnnouncements() {
  const { apiFetch } = useAuth();
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    title: '',
    category: 'GENERAL',
    summary: '',
    content: '',
    tags: '',
    isPublished: true,
    eventDate: ''
  });
  const [existingMedia, setExistingMedia] = useState([]);
  const [mediaFiles, setMediaFiles] = useState([]);
  const [mediaError, setMediaError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);
  const [busyKey, setBusyKey] = useState(null);

  const loadAnnouncements = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch('/announcements?includeArchived=true');
      setAnnouncements(data.announcements || []);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadAnnouncements().catch(() => {});
  }, [loadAnnouncements]);

  const pagination = usePagination(announcements, 10);

  const openModal = (item = null) => {
    setEditing(item);
    setMediaFiles([]);
    setMediaError('');
    setExistingMedia(
      item
        ? Array.isArray(item.media) && item.media.length > 0
          ? item.media
          : item.imageUrl
            ? [{ url: item.imageUrl, type: 'image', mime: 'image/jpeg' }]
            : []
        : []
    );
    setForm(
      item
        ? {
            title: item.title,
            category: item.category,
            summary: item.summary,
            content: item.content,
            tags: Array.isArray(item.tags) ? item.tags.join(', ') : '',
            isPublished: Boolean(item.isPublished),
            eventDate: item.eventDate ? item.eventDate.slice(0, 16) : ''
          }
        : {
            title: '',
            category: 'GENERAL',
            summary: '',
            content: '',
            tags: '',
            isPublished: true,
            eventDate: ''
          }
    );
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setMediaError('');
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('category', form.category);
      fd.append('summary', form.summary);
      fd.append('content', form.content);
      fd.append('tags', form.tags);
      fd.append('isPublished', String(form.isPublished));
      if (form.eventDate) fd.append('eventDate', new Date(form.eventDate).toISOString());
      if (editing) {
        fd.append('existingMedia', JSON.stringify(existingMedia));
      }
      for (const file of mediaFiles) {
        fd.append('media', file);
      }

      if (editing) {
        await apiFetch(`/announcements/${editing.id}`, { method: 'PUT', body: fd });
      } else {
        await apiFetch('/announcements', { method: 'POST', body: fd });
      }
      setModalOpen(false);
      setFeedback({ type: 'success', text: 'Announcement saved.' });
      loadAnnouncements();
    } catch (err) {
      setMediaError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (ann) => {
    setBusyKey(`pub:${ann.id}`);
    try {
      await apiFetch(`/announcements/${ann.id}/publish`, {
        method: 'PATCH',
        body: JSON.stringify({ isPublished: !ann.isPublished })
      });
      loadAnnouncements();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setBusyKey(null);
    }
  };

  const handleArchive = async (ann) => {
    setBusyKey(`arch:${ann.id}`);
    try {
      await apiFetch(`/announcements/${ann.id}/archive`, {
        method: 'PATCH',
        body: JSON.stringify({ archive: !ann.isArchived })
      });
      loadAnnouncements();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
        <div>
          <span className="eyebrow">Public Bulletins</span>
          <h1 className="section-title">Announcements & Events</h1>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => openModal()}>
          <Plus size={16} /> New Announcement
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
                <th>Title</th>
                <th>Category</th>
                <th>Status</th>
                <th>Published</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <Skeleton type="table-rows" rows={4} columns={5} />
              ) : announcements.length === 0 ? (
                <EmptyState colSpan={5} description="No announcements have been created yet." />
              ) : (
                pagination.pageItems.map((ann) => (
                  <tr key={ann.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{ann.title}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{ann.summary}</div>
                    </td>
                    <td className="font-mono" style={{ fontSize: '0.78rem' }}>
                      {ann.category}
                    </td>
                    <td>
                      {ann.isArchived ? (
                        <StatusBadge status="ARCHIVED" />
                      ) : (
                        <StatusBadge status={ann.isPublished ? 'PUBLISHED' : 'DRAFT'} />
                      )}
                    </td>
                    <td className="font-mono" style={{ fontSize: '0.78rem' }}>
                      {formatDateTime(ann.publishedAt || ann.createdAt)}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.45rem' }}>
                        <LoadingButton
                          type="button"
                          className="btn btn-secondary btn-sm"
                          loading={busyKey === `pub:${ann.id}`}
                          loadingText={ann.isPublished ? 'Unpublishing...' : 'Publishing...'}
                          onClick={() => handleTogglePublish(ann)}
                        >
                          {ann.isPublished ? 'Unpublish' : 'Publish'}
                        </LoadingButton>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => openModal(ann)}>
                          Edit
                        </button>
                        <LoadingButton
                          type="button"
                          className="btn btn-danger btn-sm"
                          loading={busyKey === `arch:${ann.id}`}
                          loadingText={ann.isArchived ? 'Restoring...' : 'Archiving...'}
                          onClick={() => handleArchive(ann)}
                        >
                          {ann.isArchived ? 'Restore' : 'Archive'}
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
            label="announcements"
          />
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Announcement' : 'Create Announcement'}>
        <form onSubmit={handleSave}>
          <div className="form-group">
            <label className="form-label">Title</label>
            <input
              className="input"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Category</label>
              <select
                className="select"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                <option value="GENERAL">General</option>
                <option value="EVENT">Event</option>
                <option value="SCHEDULE">Schedule Change</option>
                <option value="PROMOTION">Promotion</option>
                <option value="CLOSURE">Holiday Closure</option>
                <option value="EQUIPMENT">Equipment Update</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Optional Event Date</label>
              <input
                className="input"
                type="datetime-local"
                value={form.eventDate}
                onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
              />
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Short Summary</label>
            <input
              className="input"
              required
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Full Content</label>
            <textarea
              className="textarea"
              required
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Tags (optional, comma-separated)</label>
            <input
              className="input"
              placeholder="e.g. Strength, Clinic, Bocaue"
              value={form.tags}
              onChange={(e) => setForm({ ...form, tags: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
              />
              <span>Publish immediately</span>
            </label>
          </div>
          <FileDropzone
            label={`Pictures & Videos (optional, up to ${MAX_MEDIA_FILES} files)`}
            hint="JPEG, PNG, WebP (max 5 MB) · MP4, WebM, MOV (max 25 MB) · Uploaded on save"
            accept={ALLOWED_MEDIA_TYPES.join(',')}
            allowedTypes={ALLOWED_MEDIA_TYPES}
            multiple
            maxFiles={MAX_MEDIA_FILES}
            files={mediaFiles}
            onFilesChange={setMediaFiles}
            existingItems={existingMedia}
            onRemoveExisting={(idx) => setExistingMedia((prev) => prev.filter((_, i) => i !== idx))}
            error={mediaError}
            onError={setMediaError}
          />
          <LoadingButton
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%' }}
            loading={saving}
            loadingText="Saving..."
          >
            Save Announcement
          </LoadingButton>
        </form>
      </Modal>
    </div>
  );
}
