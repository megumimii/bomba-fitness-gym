import { useCallback, useEffect, useState } from 'react';
import { FileSpreadsheet, FileText, Search } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import { usePagination } from '../../../hooks/usePagination.js';
import { EmptyState } from '../../../components/ui/EmptyState/EmptyState.jsx';
import { FilterChips } from '../../../components/ui/FilterChips/FilterChips.jsx';
import { LoadingButton } from '../../../components/ui/LoadingButton/LoadingButton.jsx';
import { Pagination } from '../../../components/ui/Pagination/Pagination.jsx';
import { Skeleton } from '../../../components/ui/Skeleton/Skeleton.jsx';
import { StatusBadge } from '../../../components/ui/StatusBadge/StatusBadge.jsx';
import { formatDateTime, formatPhp, GYM_INFO } from '../../../utils/formatters.js';

function getManilaToday() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function passLabel(type) {
  return type === 'MEMBER' ? 'Monthly Member' : 'Day Pass';
}

function actionLabel(type) {
  if (type === 'SALE') return 'Sale';
  if (type === 'ADDITION') return 'Addition';
  if (type === 'ADJUSTMENT') return 'Adjustment';
  return 'All Actions';
}

function signedDelta(n) {
  const num = Number(n || 0);
  return num > 0 ? `+${num}` : String(num);
}

export function AdminReports() {
  const { apiFetch } = useAuth();
  const today = getManilaToday();

  const [reportType, setReportType] = useState('ATTENDANCE');
  const [mode, setMode] = useState('DAY');
  const [date, setDate] = useState(today);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [startTime, setStartTime] = useState('00:00');
  const [endTime, setEndTime] = useState('23:59');
  const [membershipType, setMembershipType] = useState('ALL');
  const [actionType, setActionType] = useState('ALL');

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ mode, startTime, endTime });
      if (mode === 'DAY') {
        params.set('date', date);
      } else {
        params.set('startDate', startDate);
        params.set('endDate', endDate);
      }

      const endpoint = reportType === 'INVENTORY' ? '/inventory/report' : '/attendance/report';
      if (reportType === 'INVENTORY') {
        params.set('actionType', actionType);
      } else {
        params.set('membershipType', membershipType);
      }

      const data = await apiFetch(`${endpoint}?${params.toString()}`);
      setReport({ ...data, _type: reportType });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [apiFetch, reportType, mode, date, startDate, endDate, startTime, endTime, membershipType, actionType]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const activeReport = report && report._type === reportType ? report : null;
  const isInventory = reportType === 'INVENTORY';
  const records = isInventory ? activeReport?.logs || [] : activeReport?.sessions || [];

  const pagination = usePagination(
    records,
    15,
    `${reportType}|${mode}|${date}|${startDate}|${endDate}|${startTime}|${endTime}|${membershipType}|${actionType}`
  );

  // shortcut: UTF-8 BOM CSV opens natively in Microsoft Excel with zero warnings; upgrade to ExcelJS if multi-sheet styling is required
  const handleExportExcel = () => {
    if (!activeReport) return;
    const s = activeReport.summary;
    const fileSlug = mode === 'DAY' ? date : `${startDate}_to_${endDate}`;

    const rows = isInventory
      ? [
          [GYM_INFO.name.toUpperCase()],
          ['Report Type', 'End of Day Inventory Report'],
          ['Address', GYM_INFO.location],
          ['Report Period', activeReport.range.label],
          ['Generated At', formatDateTime(activeReport.generatedAt)],
          [
            'Total Movements', s.totalMovements,
            'Units Sold', s.unitsSold,
            'Est. Sales (PHP)', s.estimatedSalesPhp,
            'Units Added', s.unitsAdded,
            'Net Delta', signedDelta(s.netUnitsDelta)
          ],
          [
            'Unique Products Moved', s.uniqueProductsMoved,
            'Top Sold Product', s.topSoldProduct ? `${s.topSoldProduct.name} (${s.topSoldProduct.units})` : 'None',
            'Low Stock Items', s.lowStockCount,
            'Out of Stock Items', s.outOfStockCount,
            'Catalog Value (PHP)', s.currentCatalogValuePhp
          ],
          [],
          ['#', 'Timestamp', 'Product', 'Category', 'Action', 'Delta', 'Prev Stock', 'New Stock', 'Est. Value (PHP)', 'Reason', 'Performed By'],
          ...records.map((l, idx) => [
            idx + 1,
            formatDateTime(l.createdAt),
            l.productName,
            l.category,
            actionLabel(l.actionType),
            signedDelta(l.quantityDelta),
            l.previousStock,
            l.newStock,
            l.estimatedValuePhp,
            l.reason,
            l.performedByName
          ])
        ]
      : [
          [GYM_INFO.name.toUpperCase()],
          ['Report Type', 'End of Day Attendance Report'],
          ['Address', GYM_INFO.location],
          ['Report Period', activeReport.range.label],
          ['Generated At', formatDateTime(activeReport.generatedAt)],
          [
            'Total Check-Ins', s.totalSessions,
            'Unique Members', s.uniqueMembers,
            'Monthly Members', s.monthlyMembers,
            'Day Pass', s.dayPassUsers
          ],
          [
            'QR Check-Ins', s.qrCheckIns,
            'Manual Check-Ins', s.manualCheckIns,
            'Peak Hour', s.peakHourLabel,
            'Avg Duration (mins)', s.avgDurationMinutes,
            'Longest Session (mins)', s.longestDurationMinutes,
            'Auto-Closed', s.autoClosed
          ],
          [],
          ['#', 'Member Name', 'Username', 'Pass Type', 'Check-In', 'Check-Out', 'Duration (mins)', 'Method', 'Status'],
          ...records.map((r, idx) => [
            idx + 1,
            r.clientName,
            `@${r.clientUsername}`,
            passLabel(r.membershipType),
            formatDateTime(r.checkInAt),
            formatDateTime(r.checkOutAt),
            r.durationMinutes ?? 'Active',
            r.checkInMethod,
            r.status
          ])
        ];

    const csv = '\uFEFF' + rows.map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bomba-eod-${isInventory ? 'inventory' : 'attendance'}-${fileSlug}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = () => {
    if (!activeReport) return;
    const win = window.open('', '_blank', 'width=980,height=720');
    if (!win) {
      setError('Pop-up blocked. Please allow pop-ups to generate the PDF report.');
      return;
    }

    const logoUrl = `${window.location.origin}/assets/bomba-logo.png`;
    const s = activeReport.summary;
    const reportTitle = isInventory ? 'End of Day Inventory Report' : 'End of Day Attendance Report';
    const filterMeta = isInventory
      ? `<div><strong>Action Filter:</strong> ${escapeHtml(actionLabel(actionType))}</div>`
      : `<div><strong>Pass Filter:</strong> ${escapeHtml(membershipType === 'ALL' ? 'All Passes' : passLabel(membershipType))}</div>`;

    const summaryCards = isInventory
      ? [
          ['Total Movements', `${s.totalMovements} (${s.uniqueProductsMoved} items)`],
          ['Units Sold', `${s.unitsSold} (${s.salesCount} sales)`],
          ['Est. Sales Value', formatPhp(s.estimatedSalesPhp)],
          ['Units Added', `${s.unitsAdded} (${s.additionsCount} restocks)`],
          ['Net Stock Delta', `${signedDelta(s.netUnitsDelta)} (${s.adjustmentsCount} adj.)`],
          ['Top Sold Item', s.topSoldProduct ? `${s.topSoldProduct.name} (${s.topSoldProduct.units})` : '—'],
          ['Stock Alerts', `${s.lowStockCount} Low · ${s.outOfStockCount} Out`],
          ['Catalog Value', `${formatPhp(s.currentCatalogValuePhp)} (${s.currentCatalogUnits} u)`]
        ]
      : [
          ['Total Check-Ins', `${s.totalSessions} (${s.uniqueMembers} unique)`],
          ['Monthly Members', s.monthlyMembers],
          ['Day Pass Users', s.dayPassUsers],
          ['Avg Session Duration', `${s.avgDurationMinutes} min`],
          ['QR / Manual', `${s.qrCheckIns} QR · ${s.manualCheckIns} Manual`],
          ['Peak Check-In Hour', s.peakHourLabel],
          ['Longest Session', `${s.longestDurationMinutes} min`],
          ['Session Status', `${s.completed} Done · ${s.stillInside} In · ${s.autoClosed} Auto`]
        ];

    const tableHeaders = isInventory
      ? '<th>#</th><th>Timestamp</th><th>Product</th><th>Action</th><th>Delta</th><th>Stock</th><th>Est. Value</th><th>Reason &amp; Staff</th>'
      : '<th>#</th><th>Member</th><th>Pass Type</th><th>Check-In</th><th>Check-Out</th><th>Duration</th><th>Method</th><th>Status</th>';

    const tableRows =
      records.length === 0
        ? `<tr><td colspan="8" style="text-align:center;padding:24px;color:#555;">No ${isInventory ? 'inventory movement' : 'attendance'} records found for this period.</td></tr>`
        : isInventory
          ? records
              .map(
                (l, idx) => `
          <tr>
            <td>${idx + 1}</td>
            <td>${escapeHtml(formatDateTime(l.createdAt))}</td>
            <td><strong>${escapeHtml(l.productName)}</strong><br/><span class="muted">${escapeHtml(l.category)}</span></td>
            <td>${escapeHtml(actionLabel(l.actionType))}</td>
            <td><strong>${escapeHtml(signedDelta(l.quantityDelta))}</strong></td>
            <td>${escapeHtml(l.previousStock)} &rarr; ${escapeHtml(l.newStock)}</td>
            <td>${escapeHtml(formatPhp(l.estimatedValuePhp))}</td>
            <td>${escapeHtml(l.reason)}<br/><span class="muted">By ${escapeHtml(l.performedByName)}</span></td>
          </tr>`
              )
              .join('')
          : records
              .map(
                (r, idx) => `
          <tr>
            <td>${idx + 1}</td>
            <td><strong>${escapeHtml(r.clientName)}</strong><br/><span class="muted">@${escapeHtml(r.clientUsername)}</span></td>
            <td>${escapeHtml(passLabel(r.membershipType))}</td>
            <td>${escapeHtml(formatDateTime(r.checkInAt))}</td>
            <td>${escapeHtml(formatDateTime(r.checkOutAt))}</td>
            <td>${r.durationMinutes ? `${escapeHtml(r.durationMinutes)} min` : 'Active'}</td>
            <td>${escapeHtml(r.checkInMethod)}</td>
            <td>${escapeHtml(r.status)}</td>
          </tr>`
              )
              .join('');

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Bomba Fitness Gym — ${escapeHtml(reportTitle)} (${escapeHtml(activeReport.range.label)})</title>
  <style>
    @page { size: A4 landscape; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111; margin: 0; font-size: 11px; }
    .header-box { display: flex; justify-content: space-between; align-items: center; gap: 16px; border: 2px solid #111; border-top: 6px solid #d4af37; padding: 14px 18px; margin-bottom: 14px; }
    .brand { display: flex; align-items: center; gap: 14px; }
    .brand img { width: 56px; height: 56px; object-fit: contain; }
    .brand h1 { margin: 0; font-size: 20px; letter-spacing: 0.04em; text-transform: uppercase; }
    .brand p { margin: 3px 0 0; font-size: 11px; color: #444; }
    .meta { text-align: right; font-size: 11px; line-height: 1.55; }
    .meta strong { text-transform: uppercase; letter-spacing: 0.04em; }
    .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 14px; }
    .stat { border: 1px solid #ccc; padding: 7px 10px; }
    .stat-label { font-size: 9px; text-transform: uppercase; letter-spacing: 0.06em; color: #555; }
    .stat-val { font-size: 14px; font-weight: 700; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; }
    thead { display: table-header-group; }
    th { background: #111; color: #fff; text-align: left; padding: 7px 8px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; border: 1px solid #111; }
    td { padding: 6px 8px; border: 1px solid #d4d4d4; vertical-align: top; }
    tr:nth-child(even) td { background: #fafafa; }
    .muted { color: #666; font-size: 10px; }
  </style>
</head>
<body>
  <div class="header-box">
    <div class="brand">
      <img src="${logoUrl}" alt="Bomba Fitness Gym Logo" />
      <div>
        <h1>${escapeHtml(GYM_INFO.name)}</h1>
        <p>${escapeHtml(GYM_INFO.location)} · ${escapeHtml(GYM_INFO.hours)}</p>
        <p><strong>${escapeHtml(reportTitle)}</strong></p>
      </div>
    </div>
    <div class="meta">
      <div><strong>Report Period:</strong> ${escapeHtml(activeReport.range.label)}</div>
      <div><strong>Report Generated:</strong> ${escapeHtml(formatDateTime(activeReport.generatedAt))}</div>
      ${filterMeta}
    </div>
  </div>

  <div class="summary">
    ${summaryCards
      .map(
        ([label, val]) =>
          `<div class="stat"><div class="stat-label">${escapeHtml(label)}</div><div class="stat-val">${escapeHtml(val)}</div></div>`
      )
      .join('')}
  </div>

  <table>
    <thead><tr>${tableHeaders}</tr></thead>
    <tbody>${tableRows}</tbody>
  </table>

  <script>
    window.addEventListener('load', () => {
      setTimeout(() => { window.print(); }, 250);
    });
  </script>
</body>
</html>`;

    win.document.open();
    win.document.write(html);
    win.document.close();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
        <div>
          <span className="eyebrow">{isInventory ? 'Inventory Reporting' : 'Attendance Reporting'}</span>
          <h1 className="section-title">End of Day Report Records</h1>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.65rem' }}>
          <FilterChips
            options={[
              { value: 'ATTENDANCE', label: 'Attendance' },
              { value: 'INVENTORY', label: 'Inventory' }
            ]}
            value={reportType}
            onChange={(next) => {
              setReport(null);
              setReportType(next);
            }}
          />
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={loading || !activeReport}
            onClick={handleExportExcel}
          >
            <FileSpreadsheet size={15} /> Export Excel
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={loading || !activeReport}
            onClick={handleExportPdf}
          >
            <FileText size={15} /> Export PDF
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {/* REPORT FILTER CONTROLS */}
      <div className="panel">
        <div className="panel-header" style={{ flexWrap: 'wrap' }}>
          <h2 className="font-display" style={{ fontSize: '1.35rem' }}>
            {isInventory ? 'Inventory Report Parameters' : 'Attendance Report Parameters'}
          </h2>
          <FilterChips
            options={[
              { value: 'DAY', label: 'Single Day' },
              { value: 'RANGE', label: 'Date / Time Range' }
            ]}
            value={mode}
            onChange={setMode}
          />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchReport();
          }}
        >
          <div className="grid-4" style={{ alignItems: 'end' }}>
            {mode === 'DAY' ? (
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="eod-date">Date</label>
                <input
                  id="eod-date"
                  className="input"
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
            ) : (
              <>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" htmlFor="eod-start-date">Start Date</label>
                  <input
                    id="eod-start-date"
                    className="input"
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" htmlFor="eod-end-date">End Date</label>
                  <input
                    id="eod-end-date"
                    className="input"
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                </div>
              </>
            )}

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="eod-start-time">Start Time</label>
              <input
                id="eod-start-time"
                className="input"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="eod-end-time">End Time</label>
              <input
                id="eod-end-time"
                className="input"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '1rem',
              marginTop: '1rem',
              paddingTop: '1rem',
              borderTop: '1px solid var(--border-structural)'
            }}
          >
            {isInventory ? (
              <FilterChips
                options={[
                  { value: 'ALL', label: 'All Actions' },
                  { value: 'SALE', label: 'Sales' },
                  { value: 'ADDITION', label: 'Additions' },
                  { value: 'ADJUSTMENT', label: 'Adjustments' }
                ]}
                value={actionType}
                onChange={setActionType}
              />
            ) : (
              <FilterChips
                options={[
                  { value: 'ALL', label: 'All Passes' },
                  { value: 'MEMBER', label: 'Monthly Membership' },
                  { value: 'NON_MEMBER', label: 'Day Pass' }
                ]}
                value={membershipType}
                onChange={setMembershipType}
              />
            )}
            <LoadingButton
              type="submit"
              className="btn btn-primary btn-sm"
              loading={loading}
              loadingText="Generating..."
            >
              <Search size={14} /> Generate Report
            </LoadingButton>
          </div>
        </form>
      </div>

      {/* SUMMARY KPI STRIP + ADDITIONAL STATISTICS */}
      {activeReport && !loading && (
        isInventory ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="grid-4">
              <div className="stat-card" style={{ borderColor: 'var(--gold-muted)' }}>
                <div className="eyebrow">Total Movements</div>
                <div className="stat-value" style={{ color: 'var(--gold-primary)' }}>
                  {activeReport.summary.totalMovements}
                </div>
                <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.3rem' }}>
                  Unique Products: {activeReport.summary.uniqueProductsMoved}
                </div>
              </div>
              <div className="stat-card">
                <div className="eyebrow">Units Sold</div>
                <div className="stat-value">{activeReport.summary.unitsSold}</div>
                <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.3rem' }}>
                  Sales Logged: {activeReport.summary.salesCount}
                </div>
              </div>
              <div className="stat-card">
                <div className="eyebrow">Est. Sales Value</div>
                <div className="stat-value" style={{ color: 'var(--gold-primary)' }}>
                  {formatPhp(activeReport.summary.estimatedSalesPhp)}
                </div>
              </div>
              <div className="stat-card">
                <div className="eyebrow">Units Added</div>
                <div className="stat-value">{activeReport.summary.unitsAdded}</div>
                <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.3rem' }}>
                  Restocks Logged: {activeReport.summary.additionsCount}
                </div>
              </div>
            </div>

            <div className="grid-4">
              <div className="stat-card">
                <div className="eyebrow">Net Stock Change</div>
                <div
                  className="stat-value"
                  style={{
                    color:
                      activeReport.summary.netUnitsDelta >= 0
                        ? 'var(--status-available)'
                        : 'var(--status-warning)'
                  }}
                >
                  {signedDelta(activeReport.summary.netUnitsDelta)}
                </div>
                <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.3rem' }}>
                  Adjustments: {activeReport.summary.adjustmentsCount}
                </div>
              </div>
              <div className="stat-card">
                <div className="eyebrow">Top Sold Item</div>
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: '1.05rem',
                    marginTop: '0.45rem',
                    lineHeight: 1.25
                  }}
                >
                  {activeReport.summary.topSoldProduct?.name || '—'}
                </div>
                <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.3rem' }}>
                  {activeReport.summary.topSoldProduct
                    ? `${activeReport.summary.topSoldProduct.units} sold · ${formatPhp(activeReport.summary.topSoldProduct.revenuePhp)}`
                    : 'No sales in period'}
                </div>
              </div>
              <div className="stat-card">
                <div className="eyebrow">Current Stock Alerts</div>
                <div className="stat-value">
                  {activeReport.summary.lowStockCount + activeReport.summary.outOfStockCount}
                </div>
                <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.3rem' }}>
                  Low: {activeReport.summary.lowStockCount} · Out: {activeReport.summary.outOfStockCount}
                </div>
              </div>
              <div className="stat-card">
                <div className="eyebrow">Current Catalog Value</div>
                <div className="stat-value" style={{ fontSize: '1.65rem' }}>
                  {formatPhp(activeReport.summary.currentCatalogValuePhp)}
                </div>
                <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.3rem' }}>
                  Units On Hand: {activeReport.summary.currentCatalogUnits}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="grid-4">
              <div className="stat-card" style={{ borderColor: 'var(--gold-muted)' }}>
                <div className="eyebrow">Total Sessions</div>
                <div className="stat-value" style={{ color: 'var(--gold-primary)' }}>
                  {activeReport.summary.totalSessions}
                </div>
                <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.3rem' }}>
                  Unique Members: {activeReport.summary.uniqueMembers}
                </div>
              </div>
              <div className="stat-card">
                <div className="eyebrow">Monthly Membership</div>
                <div className="stat-value">{activeReport.summary.monthlyMembers}</div>
              </div>
              <div className="stat-card">
                <div className="eyebrow">Day Pass</div>
                <div className="stat-value">{activeReport.summary.dayPassUsers}</div>
              </div>
              <div className="stat-card">
                <div className="eyebrow">Avg Duration</div>
                <div className="stat-value">
                  {activeReport.summary.avgDurationMinutes}
                  <span style={{ fontSize: '1rem', color: 'var(--text-muted)', marginLeft: '0.3rem' }}>MIN</span>
                </div>
                <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.3rem' }}>
                  Completed: {activeReport.summary.completed} · Inside: {activeReport.summary.stillInside}
                </div>
              </div>
            </div>

            <div className="grid-4">
              <div className="stat-card">
                <div className="eyebrow">Check-In Methods</div>
                <div className="stat-value">{activeReport.summary.qrCheckIns}</div>
                <div className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.3rem' }}>
                  QR: {activeReport.summary.qrCheckIns} · Manual: {activeReport.summary.manualCheckIns}
                </div>
              </div>
              <div className="stat-card">
                <div className="eyebrow">Peak Check-In Hour</div>
                <div
                  className="font-mono"
                  style={{ fontWeight: 700, fontSize: '1rem', marginTop: '0.55rem', color: 'var(--gold-primary)' }}
                >
                  {activeReport.summary.peakHourLabel}
                </div>
              </div>
              <div className="stat-card">
                <div className="eyebrow">Longest Session</div>
                <div className="stat-value">
                  {activeReport.summary.longestDurationMinutes}
                  <span style={{ fontSize: '1rem', color: 'var(--text-muted)', marginLeft: '0.3rem' }}>MIN</span>
                </div>
              </div>
              <div className="stat-card">
                <div className="eyebrow">Auto-Closed Sessions</div>
                <div className="stat-value">{activeReport.summary.autoClosed}</div>
              </div>
            </div>
          </div>
        )
      )}

      {/* REPORT TABLE */}
      <div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              {isInventory ? (
                <tr>
                  <th>Timestamp</th>
                  <th>Product</th>
                  <th>Action</th>
                  <th>Delta</th>
                  <th>Stock Change</th>
                  <th>Est. Value</th>
                  <th>Reason &amp; Staff</th>
                </tr>
              ) : (
                <tr>
                  <th>Member</th>
                  <th>Pass Type</th>
                  <th>Check-In</th>
                  <th>Check-Out</th>
                  <th>Duration</th>
                  <th>Method</th>
                  <th>Status</th>
                </tr>
              )}
            </thead>
            <tbody>
              {loading ? (
                <Skeleton type="table-rows" rows={5} columns={7} />
              ) : records.length === 0 ? (
                <EmptyState
                  colSpan={7}
                  description={`No ${isInventory ? 'inventory movement' : 'attendance'} records found for the selected date or time range.`}
                />
              ) : isInventory ? (
                pagination.pageItems.map((l) => (
                  <tr key={l.id}>
                    <td className="font-mono" style={{ fontSize: '0.78rem' }}>
                      {formatDateTime(l.createdAt)}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{l.productName}</div>
                      <div className="font-mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        {l.category} · {formatPhp(l.unitPricePhp)}
                      </div>
                    </td>
                    <td>
                      <StatusBadge status={l.actionType} />
                    </td>
                    <td
                      className="font-mono"
                      style={{
                        fontWeight: 600,
                        color: l.quantityDelta >= 0 ? 'var(--status-available)' : 'var(--status-warning)'
                      }}
                    >
                      {signedDelta(l.quantityDelta)}
                    </td>
                    <td className="font-mono">
                      {l.previousStock} → {l.newStock}
                    </td>
                    <td className="font-mono">{formatPhp(l.estimatedValuePhp)}</td>
                    <td>
                      <div>{l.reason}</div>
                      <div className="font-mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        By {l.performedByName}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                pagination.pageItems.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{s.clientName}</div>
                      <div className="font-mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        @{s.clientUsername}
                      </div>
                    </td>
                    <td>
                      <StatusBadge status={s.membershipType || 'NON_MEMBER'} />
                    </td>
                    <td className="font-mono" style={{ fontSize: '0.78rem' }}>
                      {formatDateTime(s.checkInAt)}
                    </td>
                    <td className="font-mono" style={{ fontSize: '0.78rem' }}>
                      {formatDateTime(s.checkOutAt)}
                    </td>
                    <td className="font-mono">
                      {s.durationMinutes ? `${s.durationMinutes} min` : 'Active'}
                    </td>
                    <td className="font-mono">{s.checkInMethod}</td>
                    <td>
                      <StatusBadge status={s.status} />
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
            label={isInventory ? 'movements' : 'records'}
          />
        )}
      </div>
    </div>
  );
}
