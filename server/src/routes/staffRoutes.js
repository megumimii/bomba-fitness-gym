import { Router } from 'express';
import { z } from 'zod';
import { authAdapter, dbAdapter } from '../config/firebase.js';
import {
  enforcePasswordChanged,
  requireRole,
  verifyAuth
} from '../middleware/authMiddleware.js';
import { validateBody } from '../middleware/validate.js';
import { recordAuditLog } from '../services/auditService.js';
import { sanitizeUserForRole } from '../services/userProjection.js';
import { AppError, asyncHandler } from '../utils/appError.js';
import { generateTemporaryPassword } from '../utils/passwordGen.js';

const router = Router();

const staffStatusSchema = z.object({
  accountStatus: z.enum(['ACTIVE', 'ARCHIVED'])
});

const createStaffSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_]+$/),
  email: z.string().trim().email().max(120),
  fullName: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(7).max(24).optional().default(''),
  role: z.enum(['ATTENDANT', 'ADMIN']).default('ATTENDANT')
});

router.get(
  '/',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN'),
  asyncHandler(async (_req, res) => {
    const staff = await dbAdapter.listCollection(
      'users',
      (u) => u.role === 'ATTENDANT' || u.role === 'ADMIN'
    );
    staff.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json({
      staff: staff.map((s) => sanitizeUserForRole(s, 'ADMIN'))
    });
  })
);

router.post(
  '/',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN'),
  validateBody(createStaffSchema),
  asyncHandler(async (req, res) => {
    const { username, email, fullName, phone, role } = req.validatedBody;
    const normalizedEmail = email.toLowerCase();
    const normalizedUsername = username.toLowerCase();

    const users = await dbAdapter.listCollection('users');
    if (users.some((u) => u.email?.toLowerCase() === normalizedEmail)) {
      throw new AppError(409, 'Email is already in use.', 'EMAIL_EXISTS');
    }
    if (users.some((u) => u.username?.toLowerCase() === normalizedUsername)) {
      throw new AppError(409, 'Username is already in use.', 'USERNAME_EXISTS');
    }

    const temporaryPassword = generateTemporaryPassword(10);
    const createdAuth = await authAdapter.createUser({
      email: normalizedEmail,
      password: temporaryPassword,
      displayName: fullName,
      role
    });

    const nowIso = new Date().toISOString();
    const staffRecord = {
      uid: createdAuth.uid,
      role,
      username,
      email: normalizedEmail,
      fullName,
      phone,
      accountStatus: 'ACTIVE',
      mustChangePassword: true,
      attendanceStatus: 'OUTSIDE',
      currentSessionId: null,
      lastAttendanceActionAt: null,
      qrTokenVersion: 1,
      totalVisits: 0,
      membership: null,
      createdAt: nowIso,
      createdBy: req.user.uid,
      updatedAt: nowIso
    };
    if (createdAuth.passwordHash) {
      staffRecord.passwordHash = createdAuth.passwordHash;
    }

    try {
      await dbAdapter.setDoc('users', createdAuth.uid, staffRecord);
    } catch (err) {
      await authAdapter.disableUser(createdAuth.uid, true).catch(() => {});
      throw err;
    }
    await recordAuditLog({
      category: 'STAFF',
      action: 'STAFF_ACCOUNT_CREATED',
      actor: req.user,
      targetId: createdAuth.uid,
      targetLabel: `${fullName} (${role})`
    });

    res.status(201).json({
      staff: sanitizeUserForRole(staffRecord, 'ADMIN'),
      temporaryPassword
    });
  })
);

router.patch(
  '/:uid/status',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN'),
  validateBody(staffStatusSchema),
  asyncHandler(async (req, res) => {
    const { uid } = req.params;
    const { accountStatus } = req.validatedBody;
    if (uid === req.user.uid && accountStatus !== 'ACTIVE') {
      throw new AppError(400, 'You cannot deactivate your own active admin account.', 'SELF_LOCKOUT');
    }

    const target = await dbAdapter.getDoc('users', uid);
    if (!target || (target.role !== 'ATTENDANT' && target.role !== 'ADMIN')) {
      throw new AppError(404, 'Staff member not found.', 'NOT_FOUND');
    }

    await authAdapter.disableUser(uid, accountStatus !== 'ACTIVE');
    const updated = await dbAdapter.updateDoc('users', uid, {
      accountStatus,
      tokenVersion: (target.tokenVersion || 1) + 1,
      updatedAt: new Date().toISOString()
    });

    await recordAuditLog({
      category: 'STAFF',
      action: accountStatus === 'ACTIVE' ? 'STAFF_REACTIVATED' : 'STAFF_DEACTIVATED',
      actor: req.user,
      targetId: uid,
      targetLabel: updated.fullName
    });

    res.json({ staff: sanitizeUserForRole(updated, 'ADMIN') });
  })
);

export default router;
