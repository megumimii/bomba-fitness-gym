import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { EmptyState } from '../EmptyState/EmptyState.jsx';
import { FilterChips } from '../FilterChips/FilterChips.jsx';
import { Skeleton } from '../Skeleton/Skeleton.jsx';
import { formatPhp } from '../../../utils/formatters.js';
import './dashboard-charts.css';

const RANGE_OPTIONS = [
  { value: 7, label: '7D' },
  { value: 14, label: '14D' },
  { value: 30, label: '30D' }
];

const AXIS_TICK = {
  fill: '#8e8e8e',
  fontSize: 11,
  fontFamily: 'JetBrains Mono, monospace'
};

function ChartTooltip({ active, payload, mode }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="dashboard-chart-tooltip">
      <div className="dashboard-chart-tooltip-label">{row.dateKey}</div>
      {mode === 'attendance' ? (
        <>
          <div className="dashboard-chart-tooltip-row">
            <span>Monthly Members</span>
            <strong>{row.memberCheckIns}</strong>
          </div>
          <div className="dashboard-chart-tooltip-row">
            <span>Day Pass</span>
            <strong>{row.dayPassCheckIns}</strong>
          </div>
          <div className="dashboard-chart-tooltip-row" style={{ marginTop: '0.25rem', paddingTop: '0.25rem', borderTop: '1px solid var(--border-structural)' }}>
            <span>Total Check-Ins</span>
            <strong style={{ color: 'var(--gold-primary)' }}>{row.totalCheckIns}</strong>
          </div>
        </>
      ) : (
        <>
          <div className="dashboard-chart-tooltip-row">
            <span>Revenue</span>
            <strong style={{ color: 'var(--gold-primary)' }}>{formatPhp(row.revenuePhp)}</strong>
          </div>
          <div className="dashboard-chart-tooltip-row">
            <span>Units Sold</span>
            <strong>{row.unitsSold}</strong>
          </div>
          <div className="dashboard-chart-tooltip-row">
            <span>Transactions</span>
            <strong>{row.salesCount}</strong>
          </div>
        </>
      )}
    </div>
  );
}

function formatPhpAxis(value) {
  if (value >= 1000) {
    return `₱${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k`;
  }
  return `₱${value}`;
}

export function DashboardCharts({ charts, days, loading, onDaysChange }) {
  const attendanceTrend = charts?.attendanceTrend || [];
  const salesTrend = charts?.salesTrend || [];
  const totals = charts?.totals || {
    totalCheckIns: 0,
    memberCheckIns: 0,
    dayPassCheckIns: 0,
    totalRevenuePhp: 0,
    totalUnitsSold: 0,
    totalSalesCount: 0
  };

  const tickInterval = days >= 30 ? 4 : days >= 14 ? 1 : 0;
  const reduceMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  return (
    <section className="dashboard-charts-section" aria-label="Operational Analytics">
      <div className="dashboard-charts-toolbar">
        <div className="dashboard-chart-meta">
          <span className="eyebrow">Operations Pulse</span>
          <span className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            Last {days} Days · Asia/Manila (PHT)
          </span>
        </div>
        <FilterChips options={RANGE_OPTIONS} value={days} onChange={onDaysChange} />
      </div>

      <div className="grid-2">
        {/* LEFT 50%: ATTENDANCE TREND */}
        <div className="panel" role="region" aria-label="Attendance Trend Chart">
          <div className="panel-header">
            <h2 className="font-display" style={{ fontSize: '1.45rem' }}>
              Attendance Trend
            </h2>
            <span className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--gold-primary)' }}>
              {totals.totalCheckIns} Check-Ins
            </span>
          </div>

          <div className="dashboard-chart-legend" aria-hidden="true">
            <span className="dashboard-legend-item">
              <span className="dashboard-legend-swatch" style={{ backgroundColor: 'var(--gold-primary)' }} />
              Monthly Members ({totals.memberCheckIns})
            </span>
            <span className="dashboard-legend-item">
              <span className="dashboard-legend-swatch" style={{ backgroundColor: '#6b7280' }} />
              Day Pass ({totals.dayPassCheckIns})
            </span>
          </div>

          <div className="dashboard-chart-body">
            {loading ? (
              <Skeleton type="rect" height="240px" label="Updating attendance trend..." />
            ) : totals.totalCheckIns === 0 ? (
              <EmptyState
                title="No Check-Ins Recorded"
                description={`No attendance sessions logged in the last ${days} days.`}
              />
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={attendanceTrend} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke="#222222" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={AXIS_TICK}
                    axisLine={{ stroke: '#383838' }}
                    tickLine={false}
                    interval={tickInterval}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={AXIS_TICK}
                    axisLine={false}
                    tickLine={false}
                    width={36}
                  />
                  <Tooltip
                    content={<ChartTooltip mode="attendance" />}
                    cursor={{ fill: 'rgba(212, 175, 55, 0.06)' }}
                  />
                  <Bar
                    dataKey="memberCheckIns"
                    name="Monthly Members"
                    stackId="attendance"
                    fill="#d4af37"
                    maxBarSize={28}
                    isAnimationActive={!reduceMotion}
                    animationDuration={250}
                  />
                  <Bar
                    dataKey="dayPassCheckIns"
                    name="Day Pass"
                    stackId="attendance"
                    fill="#6b7280"
                    maxBarSize={28}
                    isAnimationActive={!reduceMotion}
                    animationDuration={250}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* RIGHT 50%: COUNTER SALES REVENUE */}
        <div className="panel" role="region" aria-label="Counter Sales Revenue Chart">
          <div className="panel-header">
            <h2 className="font-display" style={{ fontSize: '1.45rem' }}>
              Counter Sales Revenue
            </h2>
            <span className="font-mono" style={{ fontSize: '0.75rem', color: 'var(--gold-primary)' }}>
              {formatPhp(totals.totalRevenuePhp)} · {totals.totalUnitsSold} Units
            </span>
          </div>

          <div className="dashboard-chart-legend" aria-hidden="true">
            <span className="dashboard-legend-item">
              <span className="dashboard-legend-swatch" style={{ backgroundColor: 'var(--gold-primary)' }} />
              Daily Sales Revenue (PHP)
            </span>
            <span className="dashboard-legend-item" style={{ color: 'var(--text-muted)' }}>
              {totals.totalSalesCount} Sale{totals.totalSalesCount === 1 ? '' : 's'}
            </span>
          </div>

          <div className="dashboard-chart-body">
            {loading ? (
              <Skeleton type="rect" height="240px" label="Updating counter sales chart..." />
            ) : totals.totalSalesCount === 0 ? (
              <EmptyState
                title="No Counter Sales Recorded"
                description={`No inventory sales logged in the last ${days} days.`}
              />
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={salesTrend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="bombaGoldArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#d4af37" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="#d4af37" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#222222" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={AXIS_TICK}
                    axisLine={{ stroke: '#383838' }}
                    tickLine={false}
                    interval={tickInterval}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={AXIS_TICK}
                    tickFormatter={formatPhpAxis}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                  />
                  <Tooltip
                    content={<ChartTooltip mode="sales" />}
                    cursor={{ stroke: 'rgba(212, 175, 55, 0.35)', strokeDasharray: '3 3' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenuePhp"
                    name="Sales Revenue"
                    stroke="#d4af37"
                    strokeWidth={2}
                    fill="url(#bombaGoldArea)"
                    activeDot={{ r: 4, fill: '#f3cf55', stroke: '#0a0a0a', strokeWidth: 2 }}
                    isAnimationActive={!reduceMotion}
                    animationDuration={250}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
