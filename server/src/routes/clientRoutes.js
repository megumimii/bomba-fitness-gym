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
import { generateRegistrationToken } from '../utils/qrCrypto.js';

const router = Router();

const MEMBERSHIP_TYPES = ['MEMBER', 'NON_MEMBER'];
const BIDI_CONTROL_RE = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069]/;
const safeFullName = z
  .string()
  .trim()
  .min(2)
  .max(80)
  .refine((v) => !BIDI_CONTROL_RE.test(v), 'Name contains unsupported control characters.');

const archiveSchema = z.object({
  archive: z.boolean().default(true)
});

const walkInSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_]+$/, 'Username may only contain letters, numbers, and underscores.'),
  email: z.string().trim().email().max(120),
  fullName: safeFullName,
  phone: z.string().trim().min(7).max(24),
  membershipType: z.enum(MEMBERSHIP_TYPES).default('NON_MEMBER')
});

const updateClientSchema = z.object({
  fullName: safeFullName.optional(),
  phone: z.string().trim().min(7).max(24).optional(),
  username: z
    .string()
    .trim()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_]+$/)
    .optional(),
  email: z.string().trim().email().max(120).optional(),
  membershipType: z.enum(MEMBERSHIP_TYPES).optional()
});

// List clients (Admin: full list + filters; Attendant: basic search for attendance)
router.get(
  '/',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN', 'ATTENDANT'),
  asyncHandler(async (req, res) => {
    const search = String(req.query.search || '').trim().toLowerCase();
    const statusFilter = String(req.query.status || '').toUpperCase();
    const attendanceFilter = String(req.query.attendanceStatus || '').toUpperCase();
    const membershipFilter = String(req.query.membershipType || '').toUpperCase();
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));

    let clients = await dbAdapter.listCollection('users', (u) => u.role === 'CLIENT');

    if (req.user.role === 'ATTENDANT') {
      clients = clients.filter((c) => c.accountStatus === 'ACTIVE');
    } else if (statusFilter && statusFilter !== 'ALL') {
      clients = clients.filter((c) => c.accountStatus === statusFilter);
    }

    if (attendanceFilter && attendanceFilter !== 'ALL') {
      clients = clients.filter((c) => c.attendanceStatus === attendanceFilter);
    }

    if (membershipFilter && membershipFilter !== 'ALL') {
      clients = clients.filter((c) => (c.membershipType || 'NON_MEMBER') === membershipFilter);
    }

    if (search) {
      clients = clients.filter(
        (c) =>
          c.fullName?.toLowerCase().includes(search) ||
          c.username?.toLowerCase().includes(search) ||
          (req.user.role === 'ADMIN' && c.email?.toLowerCase().includes(search)) ||
          (req.user.role === 'ADMIN' && c.phone?.toLowerCase().includes(search))
      );
    }

    clients.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const sliced = clients.slice(0, limit).map((c) => sanitizeUserForRole(c, req.user.role));

    res.json({
      clients: sliced,
      total: clients.length
    });
  })
);

// Generate 30-minute single-use new-customer registration QR token (Admin only)
router.post(
  '/registration-qr',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const { rawToken, tokenHash } = generateRegistrationToken();
    const now = Date.now();
    const expiresAt = new Date(now + 30 * 60 * 1000).toISOString();

    await dbAdapter.setDoc('registrationTokens', tokenHash, {
      tokenHash,
      status: 'ACTIVE',
      createdBy: req.user.uid,
      createdAt: new Date(now).toISOString(),
      expiresAt,
      usedByUid: null,
      usedAt: null
    });

    await recordAuditLog({
      category: 'CLIENT',
      action: 'REGISTRATION_QR_GENERATED',
      actor: req.user,
      targetId: tokenHash.slice(0, 12),
      targetLabel: '30-minute Single-Use Registration QR',
      metadata: { expiresAt }
    });

    res.status(201).json({
      token: rawToken,
      registrationPath: `/register?token=${rawToken}`,
      expiresAt,
      ttlMinutes: 30
    });
  })
);

// Offline / Walk-in registration by Admin or Attendant
router.post(
  '/walk-in',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN', 'ATTENDANT'),
  validateBody(walkInSchema),
  asyncHandler(async (req, res) => {
    const { username, email, fullName, phone, membershipType } = req.validatedBody;
    const normalizedEmail = email.toLowerCase();
    const normalizedUsername = username.toLowerCase();

    const users = await dbAdapter.listCollection('users');
    if (users.some((u) => u.email?.toLowerCase() === normalizedEmail)) {
      throw new AppError(409, 'Email is already registered.', 'EMAIL_EXISTS');
    }
    if (users.some((u) => u.username?.toLowerCase() === normalizedUsername)) {
      throw new AppError(409, 'Username is already taken.', 'USERNAME_EXISTS');
    }

    const temporaryPassword = generateTemporaryPassword(10);
    const createdAuth = await authAdapter.createUser({
      email: normalizedEmail,
      password: temporaryPassword,
      displayName: fullName,
      role: 'CLIENT'
    });

    const nowIso = new Date().toISOString();
    const clientRecord = {
      uid: createdAuth.uid,
      role: 'CLIENT',
      username,
      email: normalizedEmail,
      fullName,
      phone,
      accountStatus: 'ACTIVE',
      mustChangePassword: true,
      attendanceStatus: 'OUTSIDE',
      membershipType: membershipType || 'NON_MEMBER',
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
      clientRecord.passwordHash = createdAuth.passwordHash;
    }

    try {
      await dbAdapter.setDoc('users', createdAuth.uid, clientRecord);
    } catch (err) {
      await authAdapter.disableUser(createdAuth.uid, true).catch(() => {});
      throw err;
    }

    await recordAuditLog({
      category: 'CLIENT',
      action: 'CLIENT_CREATED_WALK_IN',
      actor: req.user,
      targetId: createdAuth.uid,
      targetLabel: fullName,
      metadata: { username, mustChangePassword: true }
    });

    res.status(201).json({
      client: sanitizeUserForRole(clientRecord, req.user.role, req.user.uid),
      temporaryPassword,
      notice:
        'Share this temporary password directly with the customer now. It will not be shown again, and the customer must change it on first login.'
    });
  })
);

// Get single client (Admin, Attendant basic summary, or Client own ID only)
router.get(
  '/:clientId',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN', 'ATTENDANT', 'CLIENT'),
  asyncHandler(async (req, res) => {
    const { clientId } = req.params;
    if (req.user.role === 'CLIENT' && req.user.uid !== clientId) {
      throw new AppError(403, 'You may only view your own profile.', 'IDOR_FORBIDDEN');
    }

    const client = await dbAdapter.getDoc('users', clientId);
    if (!client || client.role !== 'CLIENT') {
      throw new AppError(404, 'Client not found.', 'NOT_FOUND');
    }

    const sessions = await dbAdapter.listCollection(
      'attendanceSessions',
      (s) => s.clientId === clientId
    );
    sessions.sort((a, b) => new Date(b.checkInAt) - new Date(a.checkInAt));

    res.json({
      client: sanitizeUserForRole(client, req.user.role, req.user.uid),
      recentAttendance: sessions.slice(0, 25)
    });
  })
);

// Update client profile (Admin or Owner for allowed self-fields)
router.put(
  '/:clientId',
  verifyAuth,
  enforcePasswordChanged,
  validateBody(updateClientSchema),
  asyncHandler(async (req, res) => {
    const { clientId } = req.params;
    const isAdmin = req.user.role === 'ADMIN';
    const isOwner = req.user.role === 'CLIENT' && req.user.uid === clientId;

    if (!isAdmin && !isOwner) {
      throw new AppError(403, 'Not authorized to update this client.', 'FORBIDDEN');
    }

    const existing = await dbAdapter.getDoc('users', clientId);
    if (!existing || existing.role !== 'CLIENT') {
      throw new AppError(404, 'Client not found.', 'NOT_FOUND');
    }

    const updates = req.validatedBody;
    if (!isAdmin && updates.email && updates.email.toLowerCase() !== existing.email?.toLowerCase()) {
      throw new AppError(403, 'Only an Admin can change an account email.', 'FORBIDDEN');
    }
    if (
      !isAdmin &&
      updates.membershipType &&
      updates.membershipType !== (existing.membershipType || 'NON_MEMBER')
    ) {
      throw new AppError(403, 'Only an Admin can change membership type.', 'FORBIDDEN');
    }

    if (updates.username && updates.username.toLowerCase() !== existing.username?.toLowerCase()) {
      const users = await dbAdapter.listCollection('users');
      if (
        users.some(
          (u) => u.uid !== clientId && u.username?.toLowerCase() === updates.username.toLowerCase()
        )
      ) {
        throw new AppError(409, 'Username is already taken.', 'USERNAME_EXISTS');
      }
    }

    const patch = {
      ...(updates.fullName !== undefined ? { fullName: updates.fullName } : {}),
      ...(updates.phone !== undefined ? { phone: updates.phone } : {}),
      ...(updates.username !== undefined ? { username: updates.username } : {}),
      ...(isAdmin && updates.email !== undefined ? { email: updates.email.toLowerCase() } : {}),
      ...(isAdmin && updates.membershipType !== undefined
        ? { membershipType: updates.membershipType }
        : {}),
      updatedAt: new Date().toISOString()
    };

    const updated = await dbAdapter.updateDoc('users', clientId, patch);
    await recordAuditLog({
      category: 'CLIENT',
      action: 'CLIENT_PROFILE_UPDATED',
      actor: req.user,
      targetId: clientId,
      targetLabel: updated.fullName,
      metadata: { updatedFields: Object.keys(patch) }
    });

    res.json({
      client: sanitizeUserForRole(updated, req.user.role, req.user.uid)
    });
  })
);

// Archive or restore client (Admin only)
router.patch(
  '/:clientId/archive',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN'),
  validateBody(archiveSchema),
  asyncHandler(async (req, res) => {
    const { clientId } = req.params;
    const { archive } = req.validatedBody;

    const client = await dbAdapter.getDoc('users', clientId);
    if (!client || client.role !== 'CLIENT') {
      throw new AppError(404, 'Client not found.', 'NOT_FOUND');
    }

    if (archive && client.attendanceStatus === 'INSIDE') {
      throw new AppError(
        400,
        'Client is currently checked in. Check them out before archiving.',
        'CLIENT_CURRENTLY_INSIDE'
      );
    }

    const nextStatus = archive ? 'ARCHIVED' : 'ACTIVE';
    await authAdapter.disableUser(clientId, archive);
    const nextTokenVersion = (client.tokenVersion || 1) + 1;
    const updated = await dbAdapter.updateDoc('users', clientId, {
      accountStatus: nextStatus,
      tokenVersion: nextTokenVersion,
      updatedAt: new Date().toISOString()
    });

    await recordAuditLog({
      category: 'CLIENT',
      action: archive ? 'CLIENT_ARCHIVED' : 'CLIENT_RESTORED',
      actor: req.user,
      targetId: clientId,
      targetLabel: updated.fullName
    });

    res.json({
      client: sanitizeUserForRole(updated, 'ADMIN', req.user.uid)
    });
  })
);

// Rotate personal QR token version (Admin or Owner)
router.post(
  '/:clientId/rotate-qr',
  verifyAuth,
  enforcePasswordChanged,
  asyncHandler(async (req, res) => {
    const { clientId } = req.params;
    if (req.user.role !== 'ADMIN' && req.user.uid !== clientId) {
      throw new AppError(403, 'Not authorized to rotate this QR code.', 'FORBIDDEN');
    }

    const client = await dbAdapter.getDoc('users', clientId);
    if (!client || client.role !== 'CLIENT') {
      throw new AppError(404, 'Client not found.', 'NOT_FOUND');
    }

    const nextVersion = (client.qrTokenVersion || 1) + 1;
    const updated = await dbAdapter.updateDoc('users', clientId, {
      qrTokenVersion: nextVersion,
      updatedAt: new Date().toISOString()
    });

    await recordAuditLog({
      category: 'CLIENT',
      action: 'CLIENT_QR_ROTATED',
      actor: req.user,
      targetId: clientId,
      targetLabel: updated.fullName,
      metadata: { qrTokenVersion: nextVersion }
    });

    res.json({
      client: sanitizeUserForRole(updated, req.user.role, req.user.uid)
    });
  })
);

export default router;
