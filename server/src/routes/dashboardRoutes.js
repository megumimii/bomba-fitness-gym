import { Router } from 'express';
import { dbAdapter } from '../config/firebase.js';
import {
  enforcePasswordChanged,
  requireRole,
  verifyAuth
} from '../middleware/authMiddleware.js';
import { reconcileStaleSessions } from '../services/occupancyService.js';
import { getTodayDateKey } from '../services/seedData.js';
import { asyncHandler } from '../utils/appError.js';

const router = Router();
const ALLOWED_CHART_DAYS = new Set([7, 14, 30]);
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function buildManilaDateWindow(days) {
  const todayKey = getTodayDateKey();
  const [year, month, day] = todayKey.split('-').map(Number);
  const endUtcMs = Date.UTC(year, month - 1, day);
  const window = [];

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const dt = new Date(endUtcMs - offset * 86_400_000);
    const y = dt.getUTCFullYear();
    const m = dt.getUTCMonth() + 1;
    const d = dt.getUTCDate();
    window.push({
      dateKey: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      label: `${SHORT_MONTHS[m - 1]} ${d}`
    });
  }
  return window;
}

export function buildDashboardCharts({ days, users, allProducts, sessions, inventoryLogs }) {
  const parsedDays = Number(days);
  const chartDays = ALLOWED_CHART_DAYS.has(parsedDays) ? parsedDays : 7;

  const dateWindow = buildManilaDateWindow(chartDays);
  const attendanceBuckets = new Map(
    dateWindow.map(({ dateKey, label }) => [
      dateKey,
      { dateKey, label, memberCheckIns: 0, dayPassCheckIns: 0, totalCheckIns: 0 }
    ])
  );
  const salesBuckets = new Map(
    dateWindow.map(({ dateKey, label }) => [
      dateKey,
      { dateKey, label, revenuePhp: 0, unitsSold: 0, salesCount: 0 }
    ])
  );

  const membershipByUid = new Map(
    users.map((u) => [u.uid, u.membershipType || 'NON_MEMBER'])
  );
  let totalCheckIns = 0;
  let memberCheckIns = 0;
  let dayPassCheckIns = 0;

  for (const s of sessions) {
    const checkInDate = s.checkInAt ? new Date(s.checkInAt) : null;
    const dateKey =
      checkInDate && !Number.isNaN(checkInDate.getTime())
        ? getTodayDateKey(checkInDate)
        : s.dateKey;
    const bucket = attendanceBuckets.get(dateKey);
    if (!bucket) continue;

    const mType = s.membershipType || membershipByUid.get(s.clientId) || 'NON_MEMBER';
    if (mType === 'MEMBER') {
      bucket.memberCheckIns += 1;
      memberCheckIns += 1;
    } else {
      bucket.dayPassCheckIns += 1;
      dayPassCheckIns += 1;
    }
    bucket.totalCheckIns += 1;
    totalCheckIns += 1;
  }

  const priceById = new Map(allProducts.map((p) => [p.id, Number(p.pricePhp || 0)]));
  let totalRevenuePhp = 0;
  let totalUnitsSold = 0;
  let totalSalesCount = 0;

  for (const log of inventoryLogs) {
    if (log.actionType !== 'SALE' || !log.createdAt) continue;
    const createdDate = new Date(log.createdAt);
    if (Number.isNaN(createdDate.getTime())) continue;

    const bucket = salesBuckets.get(getTodayDateKey(createdDate));
    if (!bucket) continue;

    const units = Math.abs(Number(log.quantityDelta || 0));
    const revenue = Math.round(units * (priceById.get(log.productId) || 0) * 100) / 100;
    bucket.unitsSold += units;
    bucket.salesCount += 1;
    bucket.revenuePhp = Math.round((bucket.revenuePhp + revenue) * 100) / 100;

    totalUnitsSold += units;
    totalSalesCount += 1;
    totalRevenuePhp = Math.round((totalRevenuePhp + revenue) * 100) / 100;
  }

  return {
    days: chartDays,
    attendanceTrend: Array.from(attendanceBuckets.values()),
    salesTrend: Array.from(salesBuckets.values()),
    totals: {
      totalCheckIns,
      memberCheckIns,
      dayPassCheckIns,
      totalRevenuePhp,
      totalUnitsSold,
      totalSalesCount
    }
  };
}

router.get(
  '/summary',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    await reconcileStaleSessions({ forceAll: false });

    const [
      liveStats,
      users,
      equipment,
      allProducts,
      announcements,
      sessions,
      auditLogs,
      inventoryLogs
    ] = await Promise.all([
      dbAdapter.getDoc('gymStats', 'live'),
      dbAdapter.listCollection('users', (u) => u.role === 'CLIENT'),
      dbAdapter.listCollection('equipment', (e) => !e.isArchived),
      dbAdapter.listCollection('products'),
      dbAdapter.listCollection('announcements', (a) => !a.isArchived),
      dbAdapter.listCollection('attendanceSessions'),
      dbAdapter.listCollection('auditLogs'),
      dbAdapter.listCollection('inventoryLogs')
    ]);

    const products = allProducts.filter((p) => !p.isArchived);
    const activeClients = users.filter((u) => u.accountStatus === 'ACTIVE');
    const maintenanceEquipment = equipment.filter((e) => e.status === 'UNDER_MAINTENANCE');
    const availableEquipment = equipment.filter((e) => e.status === 'AVAILABLE');
    const lowStockProducts = products.filter((p) => p.currentStock <= p.lowStockThreshold);
    const publishedAnnouncements = announcements.filter((a) => a.isPublished);
    const draftAnnouncements = announcements.filter((a) => !a.isPublished);
    const upcomingEvents = publishedAnnouncements.filter(
      (a) => a.eventDate && new Date(a.eventDate).getTime() >= Date.now()
    );

    const charts = buildDashboardCharts({
      days: req.query.days,
      users,
      allProducts,
      sessions,
      inventoryLogs
    });

    sessions.sort((a, b) => new Date(b.checkInAt) - new Date(a.checkInAt));
    auditLogs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    inventoryLogs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    equipment.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

    res.json({
      attendance: {
        currentOccupancy: liveStats?.currentOccupancy || 0,
        todayCheckIns: liveStats?.todayCheckIns || 0,
        todayCheckOuts: liveStats?.todayCheckOuts || 0,
        peakOccupancyToday: liveStats?.peakOccupancyToday || 0,
        totalActiveClients: activeClients.length,
        recentSessions: sessions.slice(0, 8)
      },
      equipment: {
        total: equipment.length,
        available: availableEquipment.length,
        underMaintenance: maintenanceEquipment.length,
        maintenanceList: maintenanceEquipment,
        recentlyUpdated: equipment.slice(0, 5)
      },
      inventory: {
        totalProducts: products.length,
        lowStockCount: lowStockProducts.length,
        lowStockProducts,
        recentChanges: inventoryLogs.slice(0, 6)
      },
      announcements: {
        published: publishedAnnouncements.length,
        drafts: draftAnnouncements.length,
        upcomingEventsCount: upcomingEvents.length,
        upcomingEvents: upcomingEvents.slice(0, 4)
      },
      charts,
      recentAuditLogs: auditLogs.slice(0, 12)
    });
  })
);

router.get(
  '/logs',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const category = String(req.query.category || '').trim().toUpperCase();
    const membershipType = String(req.query.membershipType || '').trim().toUpperCase();
    const search = String(req.query.search || '').trim().toLowerCase();
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 80));

    let logs = await dbAdapter.listCollection('auditLogs');
    if (category && category !== 'ALL') {
      logs = logs.filter((l) => l.category === category);
    }
    if (membershipType && membershipType !== 'ALL') {
      logs = logs.filter((l) => l.metadata?.membershipType === membershipType);
    }
    if (search) {
      logs = logs.filter(
        (l) =>
          l.action?.toLowerCase().includes(search) ||
          l.actorName?.toLowerCase().includes(search) ||
          l.targetLabel?.toLowerCase().includes(search)
      );
    }

    logs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json({
      logs: logs.slice(0, limit),
      total: logs.length
    });
  })
);

export default router;
