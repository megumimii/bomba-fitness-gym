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
import './admin-dashboard.css';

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
    <div className="admin-dash-page">
      <div className="admin-dash-header">
        <div>
          <span className="eyebrow">Operations Command</span>
          <h1 className="section-title admin-dash-title">
            Admin Dashboard
          </h1>
        </div>
        <div className="admin-dash-actions">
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
        <div className="stat-card admin-dash-stat-featured">
          <div className="eyebrow">Current Occupancy</div>
          <div className="stat-value admin-dash-stat-gold">
            {currentOccupancy}
          </div>
          <div className="font-mono admin-dash-stat-meta">
            Peak Today: {summary.attendance.peakOccupancyToday}
          </div>
        </div>
        <div className="stat-card">
          <div className="eyebrow">Today Check-Ins / Outs</div>
          <div className="stat-value">
            {summary.attendance.todayCheckIns}{' '}
            <span className="admin-dash-stat-denom">
              / {summary.attendance.todayCheckOuts}
            </span>
          </div>
          <div className="font-mono admin-dash-stat-meta">
            Active Clients: {summary.attendance.totalActiveClients}
          </div>
        </div>
        <div className="stat-card">
          <div className="eyebrow">Equipment Readiness</div>
          <div className="stat-value">
            {summary.equipment.available}
            <span className="admin-dash-stat-denom">
              /{summary.equipment.total}
            </span>
          </div>
          <div className="font-mono admin-dash-stat-meta admin-dash-stat-meta-warning">
            Under Maintenance: {summary.equipment.underMaintenance}
          </div>
        </div>
        <div className="stat-card">
          <div className="eyebrow">Inventory & Bulletins</div>
          <div className={`stat-value ${summary.inventory.lowStockCount > 0 ? 'admin-dash-stat-warning' : 'admin-dash-stat-primary'}`}>
            {summary.inventory.lowStockCount}
            <span className="admin-dash-stat-unit">
              LOW STOCK
            </span>
          </div>
          <div className="font-mono admin-dash-stat-meta">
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
            <h2 className="font-display admin-dash-panel-title">
              Low-Stock Inventory Alerts
            </h2>
            <Link to="/admin/items" className="font-mono admin-dash-panel-link">
              Manage Items →
            </Link>
          </div>
          {summary.inventory.lowStockProducts.length === 0 ? (
            <p className="admin-dash-empty-text">
              All active counter products are above their low-stock thresholds.
            </p>
          ) : (
            <div className="admin-dash-alert-list">
              {summary.inventory.lowStockProducts.map((p) => (
                <div
                  key={p.id}
                  className="admin-dash-alert-row"
                >
                  <div>
                    <div className="admin-dash-item-name">{p.name}</div>
                    <div className="font-mono admin-dash-item-sub">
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
            <h2 className="font-display admin-dash-panel-title">
              Equipment Under Maintenance
            </h2>
            <Link to="/admin/equipment" className="font-mono admin-dash-panel-link">
              Equipment Registry →
            </Link>
          </div>
          {summary.equipment.maintenanceList.length === 0 ? (
            <p className="admin-dash-empty-text">
              No equipment currently marked under maintenance.
            </p>
          ) : (
            <div className="admin-dash-alert-list">
              {summary.equipment.maintenanceList.map((eq) => (
                <div
                  key={eq.id}
                  className="admin-dash-maint-item"
                >
                  <div className="admin-dash-maint-head">
                    <Link to={`/admin/equipment/${eq.id}`} className="admin-dash-maint-link">
                      {eq.name}
                    </Link>
                    <StatusBadge status={eq.status} />
                  </div>
                  <div className="admin-dash-maint-notes">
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
            <h2 className="font-display admin-dash-panel-title">
              Recent Floor Attendance
            </h2>
          </div>
          <div className="admin-dash-feed-list">
            {summary.attendance.recentSessions.map((s) => (
              <div
                key={s.id}
                className="admin-dash-feed-row"
              >
                <div>
                  <div className="admin-dash-item-name">{s.clientName}</div>
                  <div className="font-mono admin-dash-item-sub">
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
            <h2 className="font-display admin-dash-panel-title">
              Recent Audit Activity
            </h2>
            <Link to="/admin/logs" className="font-mono admin-dash-panel-link">
              Full Logs →
            </Link>
          </div>
          <div className="admin-dash-feed-list">
            {summary.recentAuditLogs.slice(0, 8).map((log) => (
              <div
                key={log.id}
                className="admin-dash-audit-row"
              >
                <div className="admin-dash-audit-head">
                  <span className="font-mono admin-dash-audit-action">
                    [{log.category}] {log.action}
                  </span>
                  <span className="font-mono admin-dash-audit-time">
                    {formatDateTime(log.createdAt)}
                  </span>
                </div>
                <div className="admin-dash-audit-actor">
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
          <div className="admin-dash-qr-loading">
            <Skeleton type="rect" width="220px" height="220px" label="Generating registration QR..." />
            <Skeleton type="text" lines={2} width="16rem" label="Generating registration QR..." />
          </div>
        ) : (
          <div className="admin-dash-qr-body">
            <QRCodeDisplay
              value={registrationFullUrl}
              size={220}
              caption="SCAN TO REGISTER (SINGLE-USE · 30 MIN)"
            />
            <div className="font-mono admin-dash-qr-url-box">
              <a href={qrModal.data.registrationPath} target="_blank" rel="noreferrer" className="admin-dash-qr-link">
                {registrationFullUrl}
              </a>
            </div>
            <p className="admin-dash-qr-note">
              Expires at {formatDateTime(qrModal.data.expiresAt)}. Automatically locks after 1
              account creation.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
