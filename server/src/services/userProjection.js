import { generateClientQrPayload } from '../utils/qrCrypto.js';

/**
 * Strips sensitive fields like passwordHash and enforces role-based field projection.
 */
export function sanitizeUserForRole(user, viewerRole, viewerUid = null) {
  if (!user) return null;

  const isOwner = viewerUid && viewerUid === user.uid;
  const isAdmin = viewerRole === 'ADMIN';

  // Attendants only see fields strictly required for floor attendance & basic lookup
  if (viewerRole === 'ATTENDANT' && !isOwner) {
    return {
      uid: user.uid,
      role: user.role,
      username: user.username,
      fullName: user.fullName,
      accountStatus: user.accountStatus,
      attendanceStatus: user.attendanceStatus,
      membershipType: user.membershipType || 'NON_MEMBER',
      currentSessionId: user.currentSessionId,
      lastAttendanceActionAt: user.lastAttendanceActionAt,
      totalVisits: user.totalVisits || 0
    };
  }

  // Admin or self-owner
  const base = {
    uid: user.uid,
    role: user.role,
    username: user.username,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone || '',
    accountStatus: user.accountStatus,
    mustChangePassword: Boolean(user.mustChangePassword),
    attendanceStatus: user.attendanceStatus || 'OUTSIDE',
    membershipType: user.membershipType || 'NON_MEMBER',
    currentSessionId: user.currentSessionId || null,
    lastAttendanceActionAt: user.lastAttendanceActionAt || null,
    qrTokenVersion: user.qrTokenVersion || 1,
    totalVisits: user.totalVisits || 0,
    membership: user.membership || null,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt
  };

  if (user.role === 'CLIENT' && (isOwner || isAdmin)) {
    base.qrPayload = generateClientQrPayload(user.uid, user.qrTokenVersion || 1);
  }

  if (isAdmin) {
    base.createdBy = user.createdBy || null;
  }

  return base;
}
