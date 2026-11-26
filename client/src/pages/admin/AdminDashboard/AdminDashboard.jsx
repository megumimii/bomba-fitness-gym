import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QrCode } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useLiveOccupancy } from '../../../hooks/useLiveOccupancy.js';
import { Modal } from '../../../components/ui/Modal/Modal.jsx';
import { LoadingButton } from '../../../components/ui/LoadingButton/LoadingButton.jsx';
import { QRCodeDisplay } from '../../../components/ui/QRCodeDisplay/QRCodeDisplay.jsx';
import { Skeleton } from '../../../components/ui/Skeleton/Skeleton.jsx';
import { StatusBadge } from '../../../components/ui/StatusBadge/StatusBadge.jsx';
import { DashboardCharts } from '../../../components/ui/DashboardCharts/DashboardCharts.jsx';
import { formatDateTime } from '../../../utils/formatters.js';

export function AdminDashboard() {
  const { token, apiFetch } = useAuth();
  const { currentOccupancy } = useLiveOccupancy(token);
  const [summary, setSummary] = useState(null);
  const [chartDays, setChartDays] = useState(7);
  const [chartsLoading, setChartsLoading] = useState(false);
  const [qrModal, setQrModal] = useState({ open: false, data: null, error: '' });
  const [generatingQr, setGeneratingQr] = useState(false);

  const loadSummary = useCallback(
    (days) => {
      apiFetch(`/dashboard/summary?days=${days}`)
        .then(setSummary)
        .catch(() => {});
    },
    [apiFetch]
  );

  useEffect(() => {
    loadSummary(7);
  }, [loadSummary]);

  const handleDaysChange = (nextDays) => {
    if (nextDays === chartDays) return;
    setChartDays(nextDays);
    setChartsLoading(true);
    apiFetch(`/dashboard/summary?days=${nextDays}`)
      .then(setSummary)
      .catch(() => {})
      .finally(() => setChartsLoading(false));
  };

  const handleGenerateRegQr = async () => {
    setGeneratingQr(true);
    setQrModal({ open: true, data: null, error: '' });
    try {
      const data = await apiFetch('/clients/registration-qr', { method: 'POST' });
      setQrModal({ open: true, data, error: '' });
    } catch (err) {
      setQrModal({ open: true, data: null, error: err.message });
    } finally {
      setGeneratingQr(false);
    }
  };

  if (!summary) {
    return <Skeleton type="dashboard" label="Loading operational dashboard..." />;
  }

  const registrationFullUrl = qrModal.data
    ? `${window.location.origin}${qrModal.data.registrationPath}`
    : '';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
        <div>
          <span className="eyebrow">Operations Command</span>
          <h1 className="section-title" style={{ marginTop: '0.2rem' }}>
            Admin Dashboard
          </h1>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
          <LoadingButton
            type="button"
            className="btn btn-primary btn-sm"
            loading={generatingQr}
            loadingText="Generating..."
            onClick={handleGenerateRegQr}
          >
            <QrCode size={16} /> Generate 30m Registration QR
          </LoadingButton>
          <Link to="/admin/attendance" className="btn btn-secondary btn-sm">
            Open Attendance Desk
          </Link>
        </div>
      </div>

      {/* ATTENDANCE KPI STRIP */}
      <div className="grid-4">
        <div className="stat-card" style={{ borderColor: 'var(--gold-muted)' }}>
          <div className="eyebrow">Current Occupancy</div>
          <div className="stat-value" style={{ color: 'var(--gold-primary)' }}>
            {currentOccupancy}
          </div>
          <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.35rem' }}>
            Peak Today: {summary.attendance.peakOccupancyToday}
          </div>
        </div>
        <div className="stat-card">
          <div className="eyebrow">Today Check-Ins / Outs</div>
          <div className="stat-value">
            {summary.attendance.todayCheckIns}{' '}
            <span style={{ fontSize: '1.25rem', color: 'var(--text-muted)' }}>
              / {summary.attendance.todayCheckOuts}
            </span>
          </div>
          <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.35rem' }}>
            Active Clients: {summary.attendance.totalActiveClients}
          </div>
        </div>
        <div className="stat-card">
          <div className="eyebrow">Equipment Readiness</div>
          <div className="stat-value">
            {summary.equipment.available}
            <span style={{ fontSize: '1.25rem', color: 'var(--text-muted)' }}>
              /{summary.equipment.total}
            </span>
          </div>
          <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--status-warning)', marginTop: '0.35rem' }}>
            Under Maintenance: {summary.equipment.underMaintenance}
          </div>
        </div>
        <div className="stat-card">
          <div className="eyebrow">Inventory & Bulletins</div>
          <div className="stat-value" style={{ color: summary.inventory.lowStockCount > 0 ? 'var(--status-warning)' : 'var(--text-primary)' }}>
            {summary.inventory.lowStockCount}
            <span style={{ fontSize: '1rem', color: 'var(--text-secondary)', marginLeft: '0.35rem' }}>
              LOW STOCK
            </span>
          </div>
          <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.35rem' }}>
            Published Notices: {summary.announcements.published} ({summary.announcements.drafts} Drafts)
          </div>
        </div>
      </div>

      {/* 50/50 ANALYTICS GRAPHS: ATTENDANCE TREND & COUNTER SALES REVENUE */}
      <DashboardCharts
        charts={summary.charts}
        days={chartDays}
        loading={chartsLoading}
        onDaysChange={handleDaysChange}
      />

      {/* OPERATIONAL ALERTS: LOW STOCK & MAINTENANCE */}
      <div className="grid-2">
        <div className="panel">
          <div className="panel-header">
            <h2 className="font-display" style={{ fontSize: '1.45rem' }}>
              Low-Stock Inventory Alerts
            </h2>
            <Link to="/admin/items" className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--gold-primary)' }}>
              Manage Items →
            </Link>
          </div>
          {summary.inventory.lowStockProducts.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              All active counter products are above their low-stock thresholds.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {summary.inventory.lowStockProducts.map((p) => (
                <div
                  key={p.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingBottom: '0.55rem',
                    borderBottom: '1px solid var(--border-structural)'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{p.name}</div>
                    <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      Threshold: {p.lowStockThreshold}
                    </div>
                  </div>
                  <StatusBadge status="LOW_STOCK" label={`${p.currentStock} Remaining`} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="panel">
          <div className="panel-header">
            <h2 className="font-display" style={{ fontSize: '1.45rem' }}>
              Equipment Under Maintenance
            </h2>
            <Link to="/admin/equipment" className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--gold-primary)' }}>
              Equipment Registry →
            </Link>
          </div>
          {summary.equipment.maintenanceList.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              No equipment currently marked under maintenance.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {summary.equipment.maintenanceList.map((eq) => (
                <div
                  key={eq.id}
                  style={{
                    paddingBottom: '0.55rem',
                    borderBottom: '1px solid var(--border-structural)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Link to={`/admin/equipment/${eq.id}`} style={{ fontWeight: 600, color: 'var(--gold-primary)' }}>
                      {eq.name}
                    </Link>
                    <StatusBadge status={eq.status} />
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                    {eq.notes}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* RECENT ATTENDANCE & SYSTEM AUDIT STREAM */}
      <div className="grid-2">
        <div className="panel">
          <div className="panel-header">
            <h2 className="font-display" style={{ fontSize: '1.45rem' }}>
              Recent Floor Attendance
            </h2>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {summary.attendance.recentSessions.map((s) => (
              <div
                key={s.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingBottom: '0.5rem',
                  borderBottom: '1px solid var(--border-structural)'
                }}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>{s.clientName}</div>
                  <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {formatDateTime(s.checkInAt)} · {s.checkInMethod}
                  </div>
                </div>
                <StatusBadge status={s.status} />
              </div>
            ))}
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <h2 className="font-display" style={{ fontSize: '1.45rem' }}>
              Recent Audit Activity
            </h2>
            <Link to="/admin/logs" className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--gold-primary)' }}>
              Full Logs →
            </Link>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {summary.recentAuditLogs.slice(0, 8).map((log) => (
              <div
                key={log.id}
                style={{
                  paddingBottom: '0.5rem',
                  borderBottom: '1px solid var(--border-structural)',
                  fontSize: '0.85rem'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <span className="font-mono" style={{ color: 'var(--gold-primary)', fontSize: '0.72rem' }}>
                    [{log.category}] {log.action}
                  </span>
                  <span className="font-mono" style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>
                    {formatDateTime(log.createdAt)}
                  </span>
                </div>
                <div style={{ color: 'var(--text-secondary)' }}>
                  {log.actorName} → {log.targetLabel || log.targetId}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* REGISTRATION QR MODAL */}
      <Modal
        open={qrModal.open}
        onClose={() => setQrModal({ open: false, data: null, error: '' })}
        title="30-Minute Single-Use Registration QR"
      >
        {qrModal.error ? (
          <div className="alert alert-error">{qrModal.error}</div>
        ) : !qrModal.data ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem', paddingBlock: '1rem' }}>
            <Skeleton type="rect" width="220px" height="220px" label="Generating registration QR..." />
            <Skeleton type="text" lines={2} width="16rem" label="Generating registration QR..." />
          </div>
        ) : (
          <div style={{ textAlign: 'center' }}>
            <QRCodeDisplay
              value={registrationFullUrl}
              size={220}
              caption="SCAN TO REGISTER (SINGLE-USE · 30 MIN)"
            />
            <div
              className="font-mono"
              style={{
                marginTop: '1rem',
                padding: '0.65rem',
                backgroundColor: 'var(--bg-steel)',
                fontSize: '0.72rem',
                wordBreak: 'break-all'
              }}
            >
              <a href={qrModal.data.registrationPath} target="_blank" rel="noreferrer" style={{ color: 'var(--gold-primary)' }}>
                {registrationFullUrl}
              </a>
            </div>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.82rem', marginTop: '0.75rem' }}>
              Expires at {formatDateTime(qrModal.data.expiresAt)}. Automatically locks after 1
              account creation.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
