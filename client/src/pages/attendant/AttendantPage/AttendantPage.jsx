import { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CheckCircle2, QrCode, RefreshCw, UserPlus } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useDebounce } from '../../../hooks/useDebounce.js';
import { useLiveOccupancy } from '../../../hooks/useLiveOccupancy.js';
import { usePagination } from '../../../hooks/usePagination.js';
import { EmptyState } from '../../../components/ui/EmptyState/EmptyState.jsx';
import { FilterChips } from '../../../components/ui/FilterChips/FilterChips.jsx';
import { LoadingButton } from '../../../components/ui/LoadingButton/LoadingButton.jsx';
import { Modal } from '../../../components/ui/Modal/Modal.jsx';
import { Pagination } from '../../../components/ui/Pagination/Pagination.jsx';
import { SearchBar } from '../../../components/ui/SearchBar/SearchBar.jsx';
import { Skeleton } from '../../../components/ui/Skeleton/Skeleton.jsx';
import { StatusBadge } from '../../../components/ui/StatusBadge/StatusBadge.jsx';
import { formatTimeOnly } from '../../../utils/formatters.js';

export function AttendantPage() {
  const { token, apiFetch } = useAuth();
  const { currentOccupancy, activeSessions, refreshLive } = useLiveOccupancy(token);

  const [qrInput, setQrInput] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [clients, setClients] = useState([]);
  const [loadingClients, setLoadingClients] = useState(true);
  const [activePassFilter, setActivePassFilter] = useState('ALL');

  const [preview, setPreview] = useState(null);
  const [previewSourceQr, setPreviewSourceQr] = useState('');
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [cameraActive, setCameraActive] = useState(false);
  const scannerRef = useRef(null);
  const startTimerRef = useRef(null);
  const scanLockRef = useRef(false);
  const cameraSessionRef = useRef(0);

  // Offline Walk-In Registration Modal
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [walkInForm, setWalkInForm] = useState({
    fullName: '',
    username: '',
    email: '',
    phone: '',
    membershipType: 'NON_MEMBER'
  });
  const [walkInResult, setWalkInResult] = useState(null);
  const [walkInError, setWalkInError] = useState('');
  const [previewingKey, setPreviewingKey] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [resettingStale, setResettingStale] = useState(false);
  const [creatingWalkIn, setCreatingWalkIn] = useState(false);

  const loadClients = useCallback(async () => {
    setLoadingClients(true);
    try {
      const q = debouncedSearch ? `?search=${encodeURIComponent(debouncedSearch)}` : '';
      const data = await apiFetch(`/clients${q}`);
      setClients(data.clients || []);
    } catch {
      // Ignore
    } finally {
      setLoadingClients(false);
    }
  }, [apiFetch, debouncedSearch]);

  useEffect(() => {
    loadClients();
  }, [loadClients]);

  const filteredActiveSessions = activeSessions.filter((sess) => {
    if (activePassFilter === 'ALL') return true;
    return (sess.membershipType || 'NON_MEMBER') === activePassFilter;
  });

  const clientsPagination = usePagination(clients, 6, debouncedSearch);
  const activePagination = usePagination(filteredActiveSessions, 10, activePassFilter);

  const stopCamera = useCallback(async () => {
    cameraSessionRef.current += 1;
    if (startTimerRef.current) {
      clearTimeout(startTimerRef.current);
      startTimerRef.current = null;
    }
    // Hide the camera UI and Stop Camera button immediately before async teardown
    setCameraActive(false);
    const qr = scannerRef.current;
    scannerRef.current = null;
    if (qr) {
      await qr.stop().catch(() => {});
      await qr.clear().catch(() => {});
    }
  }, []);

  useEffect(() => () => { stopCamera(); }, [stopCamera]);

  const requestPreview = async ({ qrPayload, clientId, key }) => {
    setFeedback({ type: '', text: '' });
    setPreviewingKey(key || (qrPayload ? 'qr' : clientId));
    try {
      const data = await apiFetch('/attendance/preview', {
        method: 'POST',
        body: JSON.stringify(qrPayload ? { qrPayload } : { clientId })
      });
      setPreview(data.preview);
      setPreviewSourceQr(qrPayload || '');
    } catch (err) {
      setPreview(null);
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setPreviewingKey(null);
    }
  };

  const startCamera = () => {
    setFeedback({ type: '', text: '' });
    if (startTimerRef.current) {
      clearTimeout(startTimerRef.current);
    }
    const sessionId = ++cameraSessionRef.current;
    scanLockRef.current = false;
    setCameraActive(true);
    startTimerRef.current = setTimeout(async () => {
      startTimerRef.current = null;
      if (sessionId !== cameraSessionRef.current) return;
      try {
        const qr = new Html5Qrcode('bomba-qr-reader');
        scannerRef.current = qr;
        await qr.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText) => {
            if (scanLockRef.current) return;
            const payload = (decodedText || '').trim();
            if (!payload) return;
            scanLockRef.current = true;
            setQrInput(payload);
            stopCamera();
            requestPreview({ qrPayload: payload });
          },
          () => {}
        );
        if (sessionId !== cameraSessionRef.current) {
          scannerRef.current = null;
          await qr.stop().catch(() => {});
          await qr.clear().catch(() => {});
        }
      } catch (err) {
        if (sessionId !== cameraSessionRef.current) return;
        scannerRef.current = null;
        setCameraActive(false);
        setFeedback({
          type: 'error',
          text: `Camera unavailable (${err?.message || 'permission denied'}). Use manual QR paste or search below.`
        });
      }
    }, 100);
  };

  const handleConfirmAttendance = async () => {
    if (!preview) return;
    setFeedback({ type: '', text: '' });
    setConfirming(true);
    try {
      const res = await apiFetch('/attendance/commit', {
        method: 'POST',
        body: JSON.stringify({
          clientId: preview.clientId,
          expectedAction: preview.nextAction,
          method: preview.method,
          ...(previewSourceQr ? { qrPayload: previewSourceQr } : {})
        })
      });
      setFeedback({ type: 'success', text: res.message });
      setPreview(null);
      setQrInput('');
      setPreviewSourceQr('');
      await Promise.all([refreshLive(), loadClients()]);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setConfirming(false);
    }
  };

  const handleResetStale = async () => {
    if (!window.confirm('Force check-out all currently open sessions (e.g., end-of-day reset)?')) return;
    setResettingStale(true);
    try {
      const res = await apiFetch('/attendance/reset-stale', {
        method: 'POST',
        body: JSON.stringify({ forceAll: true })
      });
      setFeedback({ type: 'success', text: res.message });
      await Promise.all([refreshLive(), loadClients()]);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setResettingStale(false);
    }
  };

  const handleCreateWalkIn = async (e) => {
    e.preventDefault();
    setWalkInError('');
    setCreatingWalkIn(true);
    try {
      const res = await apiFetch('/clients/walk-in', {
        method: 'POST',
        body: JSON.stringify(walkInForm)
      });
      setWalkInResult(res);
      setWalkInForm({ fullName: '', username: '', email: '', phone: '', membershipType: 'NON_MEMBER' });
      loadClients();
    } catch (err) {
      setWalkInError(err.message);
    } finally {
      setCreatingWalkIn(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
        <div>
          <span className="eyebrow">Floor Attendance Desk</span>
          <h1 className="section-title" style={{ marginTop: '0.25rem' }}>
            Check-In & Check-Out Terminal
          </h1>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              setWalkInResult(null);
              setWalkInError('');
              setWalkInOpen(true);
            }}
          >
            <UserPlus size={16} /> Offline Walk-In Client
          </button>
          <LoadingButton
            type="button"
            className="btn btn-secondary btn-sm"
            loading={resettingStale}
            loadingText="Resetting..."
            onClick={handleResetStale}
          >
            <RefreshCw size={15} /> End-of-Day Reset ({currentOccupancy})
          </LoadingButton>
        </div>
      </div>

      {feedback.text && (
        <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {feedback.text}
        </div>
      )}

      <div className="grid-2">
        {/* QR SCANNER & VERIFICATION */}
        <div className="panel">
          <div className="panel-header">
            <h2 className="font-display" style={{ fontSize: '1.5rem' }}>
              <QrCode size={18} style={{ display: 'inline', marginRight: '0.5rem', color: 'var(--gold-primary)' }} />
              QR Code Attendance
            </h2>
            {!cameraActive ? (
              <button type="button" className="btn btn-secondary btn-sm" onClick={startCamera}>
                <Camera size={15} /> Open Camera
              </button>
            ) : (
              <button type="button" className="btn btn-danger btn-sm" onClick={stopCamera}>
                Stop Camera
              </button>
            )}
          </div>

          {cameraActive && (
            <div
              id="bomba-qr-reader"
              style={{ marginBottom: '1rem', border: '1px solid var(--gold-muted)' }}
            />
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (qrInput.trim()) requestPreview({ qrPayload: qrInput.trim() });
            }}
          >
            <div className="form-group">
              <label className="form-label">Scan or Paste Member QR Code</label>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  className="input font-mono"
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="BFG1.usr-..."
                />
                <LoadingButton
                  type="submit"
                  className="btn btn-primary btn-sm"
                  loading={previewingKey === 'qr'}
                  loadingText="Verifying..."
                >
                  Verify
                </LoadingButton>
              </div>
            </div>
          </form>

          {/* TWO-STEP CONFIRMATION CARD */}
          {preview && (
            <div
              className="panel"
              style={{
                marginTop: '1rem',
                borderColor: preview.canConfirm ? 'var(--gold-primary)' : 'var(--status-warning)',
                backgroundColor: 'var(--bg-steel)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span className="eyebrow">Step 2: Confirm Transition ({preview.method})</span>
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                  <StatusBadge status={preview.membershipType || 'NON_MEMBER'} />
                  <StatusBadge status={preview.currentStatus} />
                </div>
              </div>

              <h3 className="font-display" style={{ fontSize: '1.8rem' }}>
                {preview.fullName}
              </h3>
              <div className="font-mono" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                @{preview.username} · Total Visits: {preview.totalVisits}
              </div>

              {!preview.canConfirm ? (
                <div className="alert alert-warning" style={{ marginBottom: '0.75rem' }}>
                  Duplicate scan cooldown active: wait {preview.cooldownSecondsRemaining}s before
                  scanning this member again.
                </div>
              ) : null}

              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <LoadingButton
                  type="button"
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  disabled={!preview.canConfirm}
                  loading={confirming}
                  loadingText="Processing..."
                  onClick={handleConfirmAttendance}
                >
                  <CheckCircle2 size={17} />
                  {preview.nextAction === 'CHECK_IN' ? 'Confirm Check In' : 'Confirm Check Out'}
                </LoadingButton>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={confirming}
                  onClick={() => setPreview(null)}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>

        {/* MANUAL SEARCH */}
        <div className="panel">
          <div className="panel-header">
            <h2 className="font-display" style={{ fontSize: '1.5rem' }}>
              Manual Member Lookup
            </h2>
          </div>

          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search member name or @username..."
          />

          <div className="table-wrap" style={{ marginTop: '1rem' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {loadingClients ? (
                  <Skeleton type="table-rows" rows={4} columns={3} />
                ) : clients.length === 0 ? (
                  <EmptyState colSpan={3} description="No active members match your search." />
                ) : (
                  clientsPagination.pageItems.map((c) => (
                    <tr key={c.uid}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{c.fullName}</div>
                        <div className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          @{c.username}
                        </div>
                      </td>
                      <td>
                        <StatusBadge status={c.attendanceStatus} />
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <LoadingButton
                          type="button"
                          className="btn btn-secondary btn-sm"
                          loading={previewingKey === c.uid}
                          loadingText="Loading..."
                          onClick={() => requestPreview({ clientId: c.uid })}
                        >
                          {c.attendanceStatus === 'INSIDE' ? 'Prepare Check-Out' : 'Prepare Check-In'}
                        </LoadingButton>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {!loadingClients && (
            <Pagination
              page={clientsPagination.page}
              totalPages={clientsPagination.totalPages}
              totalItems={clientsPagination.totalItems}
              startIndex={clientsPagination.startIndex}
              endIndex={clientsPagination.endIndex}
              onPageChange={clientsPagination.setPage}
              label="members"
            />
          )}
        </div>
      </div>

      {/* CURRENTLY INSIDE ROSTER */}
      <div className="panel">
        <div className="panel-header" style={{ flexWrap: 'wrap' }}>
          <h2 className="font-display" style={{ fontSize: '1.5rem' }}>
            Currently Training Inside ({filteredActiveSessions.length}
            {activePassFilter !== 'ALL' ? ` of ${activeSessions.length}` : ''})
          </h2>
          <FilterChips
            options={[
              { value: 'ALL', label: 'All Passes' },
              { value: 'MEMBER', label: 'Monthly Membership' },
              { value: 'NON_MEMBER', label: 'Day Pass' }
            ]}
            value={activePassFilter}
            onChange={setActivePassFilter}
          />
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Member</th>
                <th>Pass Type</th>
                <th>Check-In Time</th>
                <th>Method</th>
                <th style={{ textAlign: 'right' }}>Quick Check-Out</th>
              </tr>
            </thead>
            <tbody>
              {filteredActiveSessions.length === 0 ? (
                <EmptyState
                  colSpan={5}
                  description={
                    activeSessions.length === 0
                      ? 'No members are currently checked in on the gym floor.'
                      : 'No currently training members match the selected pass filter.'
                  }
                />
              ) : (
                activePagination.pageItems.map((sess) => (
                  <tr key={sess.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{sess.clientName}</div>
                      <div className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        @{sess.clientUsername}
                      </div>
                    </td>
                    <td>
                      <StatusBadge status={sess.membershipType || 'NON_MEMBER'} />
                    </td>
                    <td className="font-mono">{formatTimeOnly(sess.checkInAt)}</td>
                    <td className="font-mono">{sess.checkInMethod}</td>
                    <td style={{ textAlign: 'right' }}>
                      <LoadingButton
                        type="button"
                        className="btn btn-secondary btn-sm"
                        loading={previewingKey === `out:${sess.clientId}`}
                        loadingText="Loading..."
                        onClick={() => requestPreview({ clientId: sess.clientId, key: `out:${sess.clientId}` })}
                      >
                        Check Out
                      </LoadingButton>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          page={activePagination.page}
          totalPages={activePagination.totalPages}
          totalItems={activePagination.totalItems}
          startIndex={activePagination.startIndex}
          endIndex={activePagination.endIndex}
          onPageChange={activePagination.setPage}
          label="active sessions"
        />
      </div>

      {/* OFFLINE WALK-IN MODAL */}
      <Modal
        open={walkInOpen}
        onClose={() => setWalkInOpen(false)}
        title="Offline / Walk-In Client Registration"
      >
        {walkInResult ? (
          <div>
            <div className="alert alert-success">
              Account created for <strong>{walkInResult.client.fullName}</strong>.
            </div>
            <div
              className="panel"
              style={{
                borderColor: 'var(--gold-primary)',
                backgroundColor: 'var(--bg-steel)',
                marginBottom: '1rem'
              }}
            >
              <div className="eyebrow">Temporary Initial Password (Shown Once)</div>
              <div
                className="font-mono"
                style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--gold-bright)', marginBlock: '0.5rem' }}
              >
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
            {walkInError && <div className="alert alert-error">{walkInError}</div>}
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginBottom: '1rem' }}>
              Use this when a walk-in member has no mobile data. An initial password will be
              generated once, and they will be forced to change it on first login.
            </p>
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
              loading={creatingWalkIn}
              loadingText="Creating..."
            >
              Create Walk-In Account
            </LoadingButton>
          </form>
        )}
      </Modal>
    </div>
  );
}
