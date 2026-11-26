import { Router } from 'express';
import { z } from 'zod';
import { authAdapter, dbAdapter } from '../config/firebase.js';
import { verifyAuth } from '../middleware/authMiddleware.js';
import { authLimiter } from '../middleware/rateLimiter.js';
import { validateBody } from '../middleware/validate.js';
import { recordAuditLog } from '../services/auditService.js';
import { sanitizeUserForRole } from '../services/userProjection.js';
import { AppError, asyncHandler } from '../utils/appError.js';
import { hashToken } from '../utils/qrCrypto.js';

const router = Router();

const loginSchema = z.object({
  identifier: z.string().trim().min(2).max(120),
  password: z.string().min(6).max(128)
});

const changePasswordSchema = z.object({
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must include a letter.')
    .regex(/[0-9]/, 'Password must include a number.')
});

const registerQrSchema = z.object({
  token: z.string().trim().min(16).max(128),
  username: z
    .string()
    .trim()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_]+$/, 'Username may only contain letters, numbers, and underscores.'),
  email: z.string().trim().email().max(120),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must include a letter.')
    .regex(/[0-9]/, 'Password must include a number.'),
  fullName: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(7).max(24)
});

// Local/Dev credential login (when Firebase Client SDK keys are placeholders)
router.post(
  '/login',
  authLimiter,
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    if (dbAdapter.isFirebase()) {
      throw new AppError(
        400,
        'Firebase Auth is active. Sign in via Firebase Client SDK and pass the ID token.',
        'USE_FIREBASE_CLIENT_AUTH'
      );
    }

    const { identifier, password } = req.validatedBody;
    const result = await authAdapter.loginWithCredentials(identifier, password);
    if (!result) {
      throw new AppError(401, 'Invalid username/email or password.', 'INVALID_CREDENTIALS');
    }

    if (result.user.accountStatus !== 'ACTIVE') {
      throw new AppError(403, 'This account is archived or inactive.', 'ACCOUNT_INACTIVE');
    }

    await recordAuditLog({
      category: 'AUTH',
      action: 'USER_LOGIN',
      actor: result.user,
      targetId: result.user.uid,
      targetLabel: result.user.fullName
    });

    res.json({
      token: result.token,
      user: sanitizeUserForRole(result.user, result.user.role, result.user.uid)
    });
  })
);

router.get(
  '/me',
  verifyAuth,
  asyncHandler(async (req, res) => {
    res.json({
      user: sanitizeUserForRole(req.user, req.user.role, req.user.uid),
      authMode: dbAdapter.isFirebase() ? 'firebase' : 'local'
    });
  })
);

router.get('/mode', (_req, res) => {
  res.json({ authMode: dbAdapter.isFirebase() ? 'firebase' : 'local' });
});

// Lookup registered email by username or email for seamless login
router.get(
  '/lookup-identifier',
  authLimiter,
  asyncHandler(async (req, res) => {
    const raw = String(req.query.identifier || '').trim();
    if (!raw) {
      throw new AppError(400, 'Identifier query parameter is required.', 'IDENTIFIER_REQUIRED');
    }
    if (raw.includes('@')) {
      return res.json({ email: raw.toLowerCase() });
    }
    const lower = raw.toLowerCase();
    const users = await dbAdapter.listCollection('users', (u) => {
      const uName = (u.username || '').toLowerCase();
      return uName === lower;
    });
    if (!users.length) {
      throw new AppError(404, `No account found with username '${raw}'.`, 'USER_NOT_FOUND');
    }
    res.json({ email: users[0].email });
  })
);

router.post(
  '/change-initial-password',
  verifyAuth,
  validateBody(changePasswordSchema),
  asyncHandler(async (req, res) => {
    const { newPassword } = req.validatedBody;
    const updatedHash = await authAdapter.updatePassword(req.user.uid, newPassword);
    const patch = {
      mustChangePassword: false,
      updatedAt: new Date().toISOString()
    };
    if (updatedHash) {
      patch.passwordHash = updatedHash;
    }

    const updatedUser = await dbAdapter.updateDoc('users', req.user.uid, patch);
    await recordAuditLog({
      category: 'AUTH',
      action: 'PASSWORD_UPDATED',
      actor: req.user,
      targetId: req.user.uid,
      targetLabel: req.user.fullName,
      metadata: { initialForceChange: Boolean(req.user.mustChangePassword) }
    });

    res.json({
      message: 'Password updated successfully.',
      user: sanitizeUserForRole(updatedUser, updatedUser.role, updatedUser.uid)
    });
  })
);

// Validate single-use 30-minute registration QR token
router.get(
  '/register-token/:token',
  authLimiter,
  asyncHandler(async (req, res) => {
    const tokenHash = hashToken(req.params.token);
    const tokenDoc = await dbAdapter.getDoc('registrationTokens', tokenHash);

    if (!tokenDoc) {
      throw new AppError(404, 'Registration QR code is invalid or unknown.', 'TOKEN_NOT_FOUND');
    }
    if (tokenDoc.status !== 'ACTIVE') {
      throw new AppError(410, 'This registration QR code has already been used or revoked.', 'TOKEN_USED');
    }
    if (new Date(tokenDoc.expiresAt).getTime() < Date.now()) {
      await dbAdapter.updateDoc('registrationTokens', tokenHash, { status: 'EXPIRED' });
      throw new AppError(410, 'This registration QR code has expired (30-minute limit).', 'TOKEN_EXPIRED');
    }

    res.json({
      valid: true,
      expiresAt: tokenDoc.expiresAt
    });
  })
);

// Consume single-use registration QR token & create client profile
router.post(
  '/register-qr',
  authLimiter,
  validateBody(registerQrSchema),
  asyncHandler(async (req, res) => {
    const { token, username, email, password, fullName, phone } = req.validatedBody;
    const tokenHash = hashToken(token);

    // Check uniqueness before creating auth user
    const existingUsers = await dbAdapter.listCollection('users');
    const normalizedEmail = email.toLowerCase();
    const normalizedUsername = username.toLowerCase();

    if (existingUsers.some((u) => u.email?.toLowerCase() === normalizedEmail)) {
      throw new AppError(409, 'An account with this email already exists.', 'EMAIL_EXISTS');
    }
    if (existingUsers.some((u) => u.username?.toLowerCase() === normalizedUsername)) {
      throw new AppError(409, 'This username is already taken.', 'USERNAME_EXISTS');
    }

    // Verify token is still valid prior to auth creation
    const preCheck = await dbAdapter.getDoc('registrationTokens', tokenHash);
    if (!preCheck) {
      throw new AppError(404, 'Invalid registration QR token.', 'TOKEN_NOT_FOUND');
    }
    if (preCheck.status !== 'ACTIVE') {
      throw new AppError(410, 'Registration QR token has already been used.', 'TOKEN_USED');
    }
    if (new Date(preCheck.expiresAt).getTime() < Date.now()) {
      throw new AppError(410, 'Registration QR token has expired.', 'TOKEN_EXPIRED');
    }

    const createdAuth = await authAdapter.createUser({
      email: normalizedEmail,
      password,
      displayName: fullName,
      role: 'CLIENT'
    });

    const nowIso = new Date().toISOString();
    const newUser = {
      uid: createdAuth.uid,
      role: 'CLIENT',
      username,
      email: normalizedEmail,
      fullName,
      phone,
      accountStatus: 'ACTIVE',
      mustChangePassword: false,
      attendanceStatus: 'OUTSIDE',
      membershipType: 'NON_MEMBER',
      currentSessionId: null,
      lastAttendanceActionAt: null,
      qrTokenVersion: 1,
      totalVisits: 0,
      membership: null,
      createdAt: nowIso,
      createdBy: 'SELF_QR',
      updatedAt: nowIso
    };
    if (createdAuth.passwordHash) {
      newUser.passwordHash = createdAuth.passwordHash;
    }

    try {
      await dbAdapter.runTransaction(async (tx) => {
        const tokenDoc = await tx.get('registrationTokens', tokenHash);
        if (!tokenDoc || tokenDoc.status !== 'ACTIVE') {
          throw new AppError(410, 'Registration QR token has already been used.', 'TOKEN_USED');
        }
        if (new Date(tokenDoc.expiresAt).getTime() < Date.now()) {
          tx.update('registrationTokens', tokenHash, { status: 'EXPIRED' });
          throw new AppError(410, 'Registration QR token has expired.', 'TOKEN_EXPIRED');
        }

        tx.update('registrationTokens', tokenHash, {
          status: 'USED',
          usedByUid: createdAuth.uid,
          usedAt: nowIso
        });
        tx.set('users', createdAuth.uid, newUser);
      });
    } catch (err) {
      // Disable orphaned auth user if transaction rejected
      await authAdapter.disableUser(createdAuth.uid, true).catch(() => {});
      throw err;
    }

    await recordAuditLog({
      category: 'CLIENT',
      action: 'CLIENT_REGISTERED_VIA_QR',
      actor: newUser,
      targetId: createdAuth.uid,
      targetLabel: fullName,
      metadata: { username, createdByTokenAdmin: preCheck.createdBy }
    });

    res.status(201).json({
      message: 'Account created! You can now log in with your email/username and password.',
      user: sanitizeUserForRole(newUser, 'CLIENT', newUser.uid)
    });
  })
);

export default router;
