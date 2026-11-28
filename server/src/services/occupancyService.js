import { dbAdapter } from '../config/firebase.js';
import { getTodayDateKey } from './seedData.js';
import { recordAuditLog } from './auditService.js';

/**
 * Membership-ready extensibility hook (Decision 4B).
 * Currently all active accounts are eligible; future membership billing can plug in here.
 */
export function checkMembershipEligibility(user) {
  return {
    eligible: user?.accountStatus === 'ACTIVE',
    membership: user?.membership || null
  };
}

/**
 * Reconciles stale INSIDE sessions from previous dates (or when manually triggered by staff).
 * Resets occupancy safely to match truly active today sessions.
 */
export async function reconcileStaleSessions({ forceAll = false, actor = null } = {}) {
  const todayKey = getTodayDateKey();
  if (!forceAll) {
    const liveCheck = await dbAdapter.getDoc('gymStats', 'live');
    if (liveCheck && liveCheck.currentDateKey === todayKey) {
      return { closedCount: 0, currentOccupancy: liveCheck.currentOccupancy || 0 };
    }
  }
  const sessions = await dbAdapter.listCollection('attendanceSessions', (s) => s.status === 'INSIDE');
  const staleSessions = sessions.filter((s) => forceAll || s.dateKey !== todayKey);

  if (staleSessions.length === 0) {
    // Also ensure gymStats/live date rollover is fresh
    const live = await dbAdapter.getDoc('gymStats', 'live');
    if (live && live.currentDateKey !== todayKey) {
      await dbAdapter.setDoc('gymStats', 'live', {
        currentOccupancy: sessions.length,
        todayCheckIns: 0,
        todayCheckOuts: 0,
        peakOccupancyToday: sessions.length,
        currentDateKey: todayKey,
        updatedAt: new Date().toISOString()
      });
    }
    return { closedCount: 0, currentOccupancy: sessions.length };
  }

  const nowIso = new Date().toISOString();
  let closedCount = 0;

  for (const sess of staleSessions) {
    await dbAdapter.runTransaction(async (tx) => {
      const currentSess = await tx.get('attendanceSessions', sess.id);
      if (!currentSess || currentSess.status !== 'INSIDE') return;

      const checkInMs = new Date(currentSess.checkInAt).getTime();
      const durationMinutes = Math.max(1, Math.round((Date.now() - checkInMs) / 60000));

      tx.update('attendanceSessions', sess.id, {
        status: 'AUTO_CLOSED',
        checkOutAt: nowIso,
        checkOutBy: actor?.uid || 'SYSTEM',
        checkOutMethod: actor ? 'MANUAL_RESET' : 'AUTO',
        durationMinutes
      });

      const user = await tx.get('users', currentSess.clientId);
      if (user && user.currentSessionId === sess.id) {
        tx.update('users', user.uid, {
          attendanceStatus: 'OUTSIDE',
          currentSessionId: null,
          lastAttendanceActionAt: nowIso,
          updatedAt: nowIso
        });
      }

      closedCount += 1;
    });
  }

  const remainingInside = await dbAdapter.listCollection(
    'attendanceSessions',
    (s) => s.status === 'INSIDE'
  );
  const live = (await dbAdapter.getDoc('gymStats', 'live')) || {};
  const isNewDay = live.currentDateKey !== todayKey;

  const updatedLive = {
    currentOccupancy: remainingInside.length,
    todayCheckIns: isNewDay ? 0 : live.todayCheckIns || 0,
    todayCheckOuts: (isNewDay ? 0 : live.todayCheckOuts || 0) + closedCount,
    peakOccupancyToday: isNewDay
      ? remainingInside.length
      : Math.max(live.peakOccupancyToday || 0, remainingInside.length),
    currentDateKey: todayKey,
    updatedAt: nowIso
  };
  await dbAdapter.setDoc('gymStats', 'live', updatedLive);

  if (closedCount > 0) {
    await recordAuditLog({
      category: 'ATTENDANCE',
      action: forceAll ? 'STALE_SESSIONS_MANUAL_RESET' : 'STALE_SESSIONS_AUTO_CLOSED',
      actor,
      targetId: 'gymStats/live',
      targetLabel: `Closed ${closedCount} stale session(s)`,
      metadata: { closedCount, forceAll, dateKey: todayKey }
    });
  }

  return { closedCount, currentOccupancy: remainingInside.length };
}
