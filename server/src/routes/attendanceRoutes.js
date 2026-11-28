import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { dbAdapter } from '../config/firebase.js';
import {
  enforcePasswordChanged,
  optionalAuth,
  requireRole,
  verifyAuth
} from '../middleware/authMiddleware.js';
import { scanLimiter } from '../middleware/rateLimiter.js';
import { validateBody } from '../middleware/validate.js';
import { recordAuditLog } from '../services/auditService.js';
import {
  checkMembershipEligibility,
  reconcileStaleSessions
} from '../services/occupancyService.js';
import { getTodayDateKey } from '../services/seedData.js';
import { AppError, asyncHandler } from '../utils/appError.js';
import { verifyClientQrPayload } from '../utils/qrCrypto.js';

const router = Router();
const COOLDOWN_SECONDS = 60;

const previewSchema = z
  .object({
    qrPayload: z.string().trim().min(5).max(256).optional(),
    clientId: z.string().trim().min(2).max(128).optional()
  })
  .refine((d) => d.qrPayload || d.clientId, {
    message: 'Provide either qrPayload or clientId.'
  });

const commitSchema = z.object({
  clientId: z.string().trim().min(2).max(128),
  expectedAction: z.enum(['CHECK_IN', 'CHECK_OUT']),
  method: z.enum(['QR', 'MANUAL']).default('QR'),
  qrPayload: z.string().trim().max(256).optional()
});

const resetStaleSchema = z.object({
  forceAll: z.boolean().optional().default(false)
});

function getCooldownRemaining(lastActionIso) {
  if (!lastActionIso) return 0;
  const elapsedSec = Math.floor((Date.now() - new Date(lastActionIso).getTime()) / 1000);
  return elapsedSec < COOLDOWN_SECONDS ? COOLDOWN_SECONDS - elapsedSec : 0;
}

// Public safe occupancy + optional staff active roster
router.get(
  '/live',
  optionalAuth,
  asyncHandler(async (req, res) => {
    // Run automatic stale-session check if day rolled over
    await reconcileStaleSessions({ forceAll: false });
    const live = (await dbAdapter.getDoc('gymStats', 'live')) || {
      currentOccupancy: 0,
      todayCheckIns: 0,
      todayCheckOuts: 0,
      peakOccupancyToday: 0,
      currentDateKey: getTodayDateKey(),
      updatedAt: new Date().toISOString()
    };

    const isStaff = req.user && (req.user.role === 'ADMIN' || req.user.role === 'ATTENDANT');
    if (!isStaff) {
      return res.json({
        currentOccupancy: live.currentOccupancy,
        updatedAt: live.updatedAt
      });
    }

    const [activeSessions, clientUsers] = await Promise.all([
      dbAdapter.listCollection('attendanceSessions', (s) => s.status === 'INSIDE'),
      dbAdapter.listCollection('users', (u) => u.role === 'CLIENT')
    ]);
    const membershipByUid = new Map(
      clientUsers.map((u) => [u.uid, u.membershipType || 'NON_MEMBER'])
    );
    const enrichedSessions = activeSessions
      .map((s) => ({
        ...s,
        membershipType: membershipByUid.get(s.clientId) || s.membershipType || 'NON_MEMBER'
      }))
      .sort((a, b) => new Date(b.checkInAt) - new Date(a.checkInAt));

    res.json({
      ...live,
      activeSessions: enrichedSessions
    });
  })
);

// Step 1 of Two-Step Scan/Lookup: Preview client & proposed attendance transition
router.post(
  '/preview',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN', 'ATTENDANT'),
  scanLimiter,
  validateBody(previewSchema),
  asyncHandler(async (req, res) => {
    await reconcileStaleSessions({ forceAll: false });
    const { qrPayload, clientId } = req.validatedBody;
    let resolvedUid = clientId;
    let method = 'MANUAL';

    if (qrPayload) {
      method = 'QR';
      const verification = verifyClientQrPayload(qrPayload);
      if (!verification.valid) {
        throw new AppError(400, verification.reason, 'INVALID_QR');
      }
      resolvedUid = verification.uid;

      const userCheck = await dbAdapter.getDoc('users', resolvedUid);
      if (!userCheck) {
        throw new AppError(404, 'Client account not found.', 'CLIENT_NOT_FOUND');
      }
      if ((userCheck.qrTokenVersion || 1) !== verification.qrTokenVersion) {
        throw new AppError(401, 'This QR code has been rotated/revoked. Ask the member for their latest QR.', 'QR_REVOKED');
      }
    }

    const client = await dbAdapter.getDoc('users', resolvedUid);
    if (!client || client.role !== 'CLIENT') {
      throw new AppError(404, 'Client record not found.', 'CLIENT_NOT_FOUND');
    }
    if (client.accountStatus !== 'ACTIVE') {
      throw new AppError(403, 'Archived clients cannot check in or out.', 'CLIENT_ARCHIVED');
    }

    const eligibility = checkMembershipEligibility(client);
    if (!eligibility.eligible) {
      throw new AppError(403, 'Client is not eligible for floor entry.', 'NOT_ELIGIBLE');
    }

    const currentStatus = client.attendanceStatus === 'INSIDE' ? 'INSIDE' : 'OUTSIDE';
    const nextAction = currentStatus === 'OUTSIDE' ? 'CHECK_IN' : 'CHECK_OUT';
    const cooldownSecondsRemaining = getCooldownRemaining(client.lastAttendanceActionAt);

    res.json({
      preview: {
        clientId: client.uid,
        fullName: client.fullName,
        username: client.username,
        membershipType: client.membershipType || 'NON_MEMBER',
        currentStatus,
        nextAction,
        method,
        cooldownSecondsRemaining,
        canConfirm: cooldownSecondsRemaining === 0,
        lastAttendanceActionAt: client.lastAttendanceActionAt,
        totalVisits: client.totalVisits || 0
      }
    });
  })
);

// Step 2: Commit attendance transition atomically inside a transaction
router.post(
  '/commit',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN', 'ATTENDANT'),
  scanLimiter,
  validateBody(commitSchema),
  asyncHandler(async (req, res) => {
    await reconcileStaleSessions({ forceAll: false });
    const { clientId, expectedAction, method, qrPayload } = req.validatedBody;

    if (method === 'QR') {
      if (!qrPayload) {
        throw new AppError(400, 'QR payload is required for QR attendance.', 'INVALID_QR');
      }
      const verification = verifyClientQrPayload(qrPayload);
      if (!verification.valid || verification.uid !== clientId) {
        throw new AppError(400, 'QR verification mismatch.', 'INVALID_QR');
      }
    }

    const nowIso = new Date().toISOString();
    const todayKey = getTodayDateKey();

    const outcome = await dbAdapter.runTransaction(async (tx) => {
      const client = await tx.get('users', clientId);
      if (!client || client.role !== 'CLIENT') {
        throw new AppError(404, 'Client not found.', 'CLIENT_NOT_FOUND');
      }
      if (client.accountStatus !== 'ACTIVE') {
        throw new AppError(403, 'Archived clients cannot perform attendance actions.', 'CLIENT_ARCHIVED');
      }
      if (method === 'QR' && qrPayload) {
        const verification = verifyClientQrPayload(qrPayload);
        if ((client.qrTokenVersion || 1) !== verification.qrTokenVersion) {
          throw new AppError(401, 'QR code was rotated and is no longer valid.', 'QR_REVOKED');
        }
      }

      const cooldown = getCooldownRemaining(client.lastAttendanceActionAt);
      if (cooldown > 0) {
        throw new AppError(
          429,
          `Duplicate scan protection active. Please wait ${cooldown}s before scanning this member again.`,
          'ATTENDANCE_COOLDOWN'
        );
      }

      const currentStatus = client.attendanceStatus === 'INSIDE' ? 'INSIDE' : 'OUTSIDE';
      if (expectedAction === 'CHECK_IN' && currentStatus !== 'OUTSIDE') {
        throw new AppError(
          409,
          `${client.fullName} is already checked in (INSIDE). Duplicate check-in rejected.`,
          'ALREADY_INSIDE'
        );
      }
      if (expectedAction === 'CHECK_OUT' && currentStatus !== 'INSIDE') {
        throw new AppError(
          409,
          `${client.fullName} is currently OUTSIDE. Cannot perform check-out.`,
          'ALREADY_OUTSIDE'
        );
      }

      const live = (await tx.get('gymStats', 'live')) || {
        currentOccupancy: 0,
        todayCheckIns: 0,
        todayCheckOuts: 0,
        peakOccupancyToday: 0,
        currentDateKey: todayKey,
        updatedAt: nowIso
      };

      const isNewDay = live.currentDateKey !== todayKey;
      let nextOccupancy = live.currentOccupancy || 0;
      let nextCheckIns = isNewDay ? 0 : live.todayCheckIns || 0;
      let nextCheckOuts = isNewDay ? 0 : live.todayCheckOuts || 0;
      let nextPeak = isNewDay ? nextOccupancy : live.peakOccupancyToday || 0;

      if (expectedAction === 'CHECK_IN') {
        const sessionId = `sess-${crypto.randomUUID().slice(0, 12)}`;
        const membershipType = client.membershipType || 'NON_MEMBER';
        const sessionDoc = {
          id: sessionId,
          clientId: client.uid,
          clientName: client.fullName,
          clientUsername: client.username,
          membershipType,
          status: 'INSIDE',
          dateKey: todayKey,
          checkInAt: nowIso,
          checkInBy: req.user.uid,
          checkInMethod: method,
          checkOutAt: null,
          checkOutBy: null,
          checkOutMethod: null,
          durationMinutes: null
        };

        nextOccupancy += 1;
        nextCheckIns += 1;
        nextPeak = Math.max(nextPeak, nextOccupancy);

        tx.set('attendanceSessions', sessionId, sessionDoc);
        tx.update('users', client.uid, {
          attendanceStatus: 'INSIDE',
          currentSessionId: sessionId,
          lastAttendanceActionAt: nowIso,
          totalVisits: (client.totalVisits || 0) + 1,
          updatedAt: nowIso
        });
        tx.set('gymStats', 'live', {
          currentOccupancy: nextOccupancy,
          todayCheckIns: nextCheckIns,
          todayCheckOuts: nextCheckOuts,
          peakOccupancyToday: nextPeak,
          currentDateKey: todayKey,
          updatedAt: nowIso
        });

        return {
          action: 'CHECK_IN',
          session: sessionDoc,
          membershipType,
          currentOccupancy: nextOccupancy,
          clientName: client.fullName
        };
      }

      // CHECK_OUT
      const activeSessionId = client.currentSessionId;
      const activeSession = activeSessionId
        ? await tx.get('attendanceSessions', activeSessionId)
        : null;

      let durationMinutes = 1;
      if (activeSession) {
        const checkInMs = new Date(activeSession.checkInAt).getTime();
        durationMinutes = Math.max(1, Math.round((Date.now() - checkInMs) / 60000));
        tx.update('attendanceSessions', activeSessionId, {
          status: 'COMPLETED',
          checkOutAt: nowIso,
          checkOutBy: req.user.uid,
          checkOutMethod: method,
          durationMinutes
        });
      }

      nextOccupancy = Math.max(0, nextOccupancy - 1);
      nextCheckOuts += 1;

      tx.update('users', client.uid, {
        attendanceStatus: 'OUTSIDE',
        currentSessionId: null,
        lastAttendanceActionAt: nowIso,
        updatedAt: nowIso
      });
      tx.set('gymStats', 'live', {
        currentOccupancy: nextOccupancy,
        todayCheckIns: nextCheckIns,
        todayCheckOuts: nextCheckOuts,
        peakOccupancyToday: nextPeak,
        currentDateKey: todayKey,
        updatedAt: nowIso
      });

      return {
        action: 'CHECK_OUT',
        session: activeSession ? { ...activeSession, status: 'COMPLETED', checkOutAt: nowIso, durationMinutes } : null,
        membershipType: client.membershipType || 'NON_MEMBER',
        currentOccupancy: nextOccupancy,
        clientName: client.fullName
      };
    });

    await recordAuditLog({
      category: 'ATTENDANCE',
      action: outcome.action === 'CHECK_IN' ? 'CLIENT_CHECK_IN' : 'CLIENT_CHECK_OUT',
      actor: req.user,
      targetId: clientId,
      targetLabel: outcome.clientName,
      metadata: {
        method,
        membershipType: outcome.membershipType,
        currentOccupancy: outcome.currentOccupancy
      }
    });

    res.json({
      message: `${outcome.clientName} ${outcome.action === 'CHECK_IN' ? 'checked in' : 'checked out'} successfully.`,
      ...outcome
    });
  })
);

// Staff closing-time / manual reset for open sessions
router.post(
  '/reset-stale',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN', 'ATTENDANT'),
  validateBody(resetStaleSchema),
  asyncHandler(async (req, res) => {
    const { forceAll } = req.validatedBody;
    const result = await reconcileStaleSessions({ forceAll, actor: req.user });
    res.json({
      message: `Closed ${result.closedCount} active session(s).`,
      ...result
    });
  })
);

// Attendance history (Clients see ONLY their own sessions)
router.get(
  '/history',
  verifyAuth,
  enforcePasswordChanged,
  asyncHandler(async (req, res) => {
    const isStaff = req.user.role === 'ADMIN' || req.user.role === 'ATTENDANT';
    const requestedClientId = req.query.clientId ? String(req.query.clientId) : null;
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 40));

    if (!isStaff && requestedClientId && requestedClientId !== req.user.uid) {
      throw new AppError(403, 'You may only view your own attendance history.', 'IDOR_FORBIDDEN');
    }

    const filterClientId = isStaff ? requestedClientId : req.user.uid;
    let sessions = await dbAdapter.listCollection('attendanceSessions', (s) =>
      filterClientId ? s.clientId === filterClientId : true
    );

    const search = String(req.query.search || '').trim().toLowerCase();
    if (search && isStaff) {
      sessions = sessions.filter(
        (s) =>
          s.clientName?.toLowerCase().includes(search) ||
          s.clientUsername?.toLowerCase().includes(search)
      );
    }

    sessions.sort((a, b) => new Date(b.checkInAt) - new Date(a.checkInAt));
    res.json({
      sessions: sessions.slice(0, limit),
      total: sessions.length
    });
  })
);

// End-of-Day / Date-Time Range Attendance Report (Admin only)
router.get(
  '/report',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const todayKey = getTodayDateKey();
    const mode = String(req.query.mode || 'DAY').toUpperCase() === 'RANGE' ? 'RANGE' : 'DAY';
    const membershipType = String(req.query.membershipType || 'ALL').toUpperCase();

    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    const timePattern = /^\d{2}:\d{2}$/;

    const startDate =
      mode === 'RANGE' && datePattern.test(String(req.query.startDate || ''))
        ? String(req.query.startDate)
        : datePattern.test(String(req.query.date || ''))
          ? String(req.query.date)
          : todayKey;

    const endDate =
      mode === 'RANGE' && datePattern.test(String(req.query.endDate || ''))
        ? String(req.query.endDate)
        : startDate;

    const startTime = timePattern.test(String(req.query.startTime || ''))
      ? String(req.query.startTime)
      : '00:00';
    const endTime = timePattern.test(String(req.query.endTime || ''))
      ? String(req.query.endTime)
      : '23:59';

    const startMs = new Date(`${startDate}T${startTime}:00+08:00`).getTime();
    const endMs = new Date(`${endDate}T${endTime}:59.999+08:00`).getTime();

    if (Number.isNaN(startMs) || Number.isNaN(endMs) || startMs > endMs) {
      throw new AppError(400, 'Invalid report date or time range.', 'INVALID_DATE_RANGE');
    }

    const [allSessions, clientUsers] = await Promise.all([
      dbAdapter.listCollection('attendanceSessions'),
      dbAdapter.listCollection('users', (u) => u.role === 'CLIENT')
    ]);

    const membershipByUid = new Map(
      clientUsers.map((u) => [u.uid, u.membershipType || 'NON_MEMBER'])
    );

    let sessions = allSessions
      .map((s) => ({
        ...s,
        membershipType: s.membershipType || membershipByUid.get(s.clientId) || 'NON_MEMBER'
      }))
      .filter((s) => {
        const ts = new Date(s.checkInAt).getTime();
        return !Number.isNaN(ts) && ts >= startMs && ts <= endMs;
      });

    if (membershipType === 'MEMBER' || membershipType === 'NON_MEMBER') {
      sessions = sessions.filter((s) => s.membershipType === membershipType);
    }

    sessions.sort((a, b) => new Date(b.checkInAt) - new Date(a.checkInAt));

    const uniqueMembers = new Set(sessions.map((s) => s.clientId)).size;
    const monthlyMembers = sessions.filter((s) => s.membershipType === 'MEMBER').length;
    const dayPassUsers = sessions.filter((s) => s.membershipType !== 'MEMBER').length;
    const stillInside = sessions.filter((s) => s.status === 'INSIDE').length;
    const completed = sessions.filter((s) => s.status === 'COMPLETED').length;
    const autoClosed = sessions.filter((s) => s.status === 'AUTO_CLOSED').length;
    const durations = sessions
      .map((s) => Number(s.durationMinutes))
      .filter((d) => Number.isFinite(d) && d > 0);
    const avgDurationMinutes =
      durations.length > 0
        ? Math.round(durations.reduce((sum, d) => sum + d, 0) / durations.length)
        : 0;
    const longestDurationMinutes = durations.length > 0 ? Math.max(...durations) : 0;
    const qrCheckIns = sessions.filter((s) => s.checkInMethod === 'QR').length;
    const manualCheckIns = sessions.length - qrCheckIns;

    const hourCounts = new Map();
    for (const s of sessions) {
      const hour = Number(
        new Intl.DateTimeFormat('en-US', {
          timeZone: 'Asia/Manila',
          hour: 'numeric',
          hour12: false
        }).format(new Date(s.checkInAt))
      );
      if (Number.isFinite(hour)) {
        hourCounts.set(hour, (hourCounts.get(hour) || 0) + 1);
      }
    }
    let peakHourLabel = '—';
    let peakHourCount = 0;
    for (const [hour, count] of hourCounts.entries()) {
      if (count > peakHourCount) {
        peakHourCount = count;
        const fmt = (h) => `${((h + 11) % 12) + 1}:00 ${h % 24 >= 12 ? 'PM' : 'AM'}`;
        peakHourLabel = `${fmt(hour)} – ${fmt(hour + 1)} (${count})`;
      }
    }

    res.json({
      generatedAt: new Date().toISOString(),
      range: {
        mode,
        startDate,
        endDate,
        startTime,
        endTime,
        label:
          mode === 'DAY'
            ? `${startDate} (${startTime} – ${endTime} PHT)`
            : `${startDate} ${startTime} to ${endDate} ${endTime} PHT`
      },
      summary: {
        totalSessions: sessions.length,
        uniqueMembers,
        monthlyMembers,
        dayPassUsers,
        stillInside,
        completed,
        autoClosed,
        avgDurationMinutes,
        longestDurationMinutes,
        qrCheckIns,
        manualCheckIns,
        peakHourLabel
      },
      sessions
    });
  })
);

export default router;
