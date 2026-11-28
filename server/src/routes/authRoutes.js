import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { authAdapter, dbAdapter } from '../config/firebase.js';
import { verifyAuth } from '../middleware/authMiddleware.js';
import { authLimiter, loginLimiter } from '../middleware/rateLimiter.js';
import { validateBody } from '../middleware/validate.js';
import { recordAuditLog } from '../services/auditService.js';
import { sanitizeUserForRole } from '../services/userProjection.js';
import { AppError, asyncHandler } from '../utils/appError.js';
import { verifyPasswordLocal } from '../utils/passwordGen.js';
import { hashToken } from '../utils/qrCrypto.js';

const router = Router();
const BIDI_CONTROL_RE = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069]/;
const safeDisplayName = z
  .string()
  .trim()
  .min(2)
  .max(80)
  .refine((v) => !BIDI_CONTROL_RE.test(v), 'Name contains unsupported control characters.');

const loginSchema = z.object({
  identifier: z.string().trim().min(2).max(120),
  password: z.string().min(6).max(128)
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128).optional(),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must include a letter.')
    .regex(/[0-9]/, 'Password must include a number.')
});

const registerQrSchema = z.object({
  token: z.string().trim().regex(/^[a-f0-9]{48}$/i, 'Invalid registration token format.'),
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
  fullName: safeDisplayName,
  phone: z.string().trim().min(7).max(24)
});

async function verifyFirebasePassword(email, password) {
  if (!env.firebase.webApiKey) return false;
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(env.firebase.webApiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: false })
    }
  );
  return res.ok;
}

// Credential login (Local JWT mode, or Firebase username->customToken verification)
router.post(
  '/login',
  loginLimiter,
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const { identifier, password } = req.validatedBody;

    if (dbAdapter.isFirebase()) {
      if (!env.firebase.webApiKey) {
        throw new AppError(
          400,
          'Firebase Auth is active. Sign in with your email via Firebase Client SDK.',
          'USE_FIREBASE_CLIENT_AUTH'
        );
      }
      const normalized = identifier.toLowerCase();
      const users = await dbAdapter.listCollection('users');
      const user = users.find(
        (u) => u.email?.toLowerCase() === normalized || u.username?.toLowerCase() === normalized
      );
      const valid = user ? await verifyFirebasePassword(user.email, password) : false;
      if (!user || !valid) {
        await recordAuditLog({
          category: 'AUTH',
          action: 'LOGIN_FAILED',
          actor: { uid: 'ANONYMOUS', fullName: identifier.slice(0, 60), role: 'PUBLIC' },
          targetLabel: 'Firebase Login'
        });
        throw new AppError(401, 'Invalid username/email or password.', 'INVALID_CREDENTIALS');
      }
      if (user.accountStatus !== 'ACTIVE') {
        throw new AppError(403, 'This account is archived or inactive.', 'ACCOUNT_INACTIVE');
      }
      const customToken = await authAdapter.createFirebaseCustomToken(user.uid, { role: user.role });
      await recordAuditLog({
        category: 'AUTH',
        action: 'USER_LOGIN',
        actor: user,
        targetId: user.uid,
        targetLabel: user.fullName
      });
      return res.json({
        customToken,
        user: sanitizeUserForRole(user, user.role, user.uid)
      });
    }

    const result = await authAdapter.loginWithCredentials(identifier, password);
    if (!result) {
      await recordAuditLog({
        category: 'AUTH',
        action: 'LOGIN_FAILED',
        actor: { uid: 'ANONYMOUS', fullName: identifier.slice(0, 60), role: 'PUBLIC' },
        targetLabel: 'Local Login'
      });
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

router.post(
  '/logout',
  verifyAuth,
  asyncHandler(async (req, res) => {
    const nextVersion = (req.user.tokenVersion || 1) + 1;
    await authAdapter.revokeTokens(req.user.uid);
    await dbAdapter.updateDoc('users', req.user.uid, {
      tokenVersion: nextVersion,
      updatedAt: new Date().toISOString()
    });
    await recordAuditLog({
      category: 'AUTH',
      action: 'USER_LOGOUT',
      actor: req.user,
      targetId: req.user.uid,
      targetLabel: req.user.fullName
    });
    res.json({ message: 'Logged out successfully.' });
  })
);

router.post(
  '/change-initial-password',
  verifyAuth,
  authLimiter,
  validateBody(changePasswordSchema),
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.validatedBody;
    if (!req.user.mustChangePassword) {
      if (!currentPassword) {
        throw new AppError(400, 'Current password is required.', 'CURRENT_PASSWORD_REQUIRED');
      }
      if (dbAdapter.isFirebase()) {
        if (env.firebase.webApiKey) {
          const ok = await verifyFirebasePassword(req.user.email, currentPassword);
          if (!ok) {
            throw new AppError(401, 'Current password is incorrect.', 'INVALID_CURRENT_PASSWORD');
          }
        }
      } else if (!verifyPasswordLocal(currentPassword, req.user.passwordHash)) {
        throw new AppError(401, 'Current password is incorrect.', 'INVALID_CURRENT_PASSWORD');
      }
    }

    const updatedHash = await authAdapter.updatePassword(req.user.uid, newPassword);
    const nextTokenVersion = (req.user.tokenVersion || 1) + 1;
    const patch = {
      mustChangePassword: false,
      tokenVersion: nextTokenVersion,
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

    const response = {
      message: 'Password updated successfully.',
      user: sanitizeUserForRole(updatedUser, updatedUser.role, updatedUser.uid)
    };
    if (!dbAdapter.isFirebase()) {
      response.token = authAdapter.signUserToken(updatedUser);
    }
    res.json(response);
  })
);

// Validate single-use 30-minute registration QR token
router.get(
  '/register-token/:token',
  loginLimiter,
  asyncHandler(async (req, res) => {
    if (!/^[a-f0-9]{48}$/i.test(String(req.params.token || ''))) {
      throw new AppError(400, 'Invalid registration token format.', 'INVALID_TOKEN_FORMAT');
    }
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
  loginLimiter,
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
