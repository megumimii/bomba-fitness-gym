import { authAdapter, dbAdapter } from '../config/firebase.js';
import { AppError, asyncHandler } from '../utils/appError.js';

function extractBearer(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

export const verifyAuth = asyncHandler(async (req, _res, next) => {
  const token = extractBearer(req);
  if (!token) {
    throw new AppError(401, 'Authentication token is required.', 'UNAUTHORIZED');
  }

  let decoded;
  try {
    decoded = await authAdapter.verifyToken(token);
  } catch {
    throw new AppError(401, 'Invalid or expired authentication token.', 'INVALID_TOKEN');
  }

  const user = await dbAdapter.getDoc('users', decoded.uid);
  if (!user) {
    throw new AppError(401, 'Authenticated user profile not found.', 'USER_NOT_FOUND');
  }

  if (user.accountStatus !== 'ACTIVE') {
    throw new AppError(403, 'Account is archived or suspended.', 'ACCOUNT_INACTIVE');
  }

  if (!dbAdapter.isFirebase() && (decoded.tv || 1) !== (user.tokenVersion || 1)) {
    throw new AppError(401, 'Session has been revoked. Please sign in again.', 'TOKEN_REVOKED');
  }

  req.user = user;
  next();
});

export const optionalAuth = async (req, _res, next) => {
  const token = extractBearer(req);
  if (!token) {
    req.user = null;
    return next();
  }
  try {
    const decoded = await authAdapter.verifyToken(token);
    const user = await dbAdapter.getDoc('users', decoded.uid);
    const versionOk = dbAdapter.isFirebase() || (decoded.tv || 1) === (user?.tokenVersion || 1);
    req.user = user && user.accountStatus === 'ACTIVE' && versionOk ? user : null;
  } catch {
    req.user = null;
  }
  return next();
};

export function enforcePasswordChanged(req, _res, next) {
  if (req.user?.mustChangePassword) {
    throw new AppError(
      403,
      'You must change your temporary password before accessing your account.',
      'MUST_CHANGE_PASSWORD'
    );
  }
  next();
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) {
      throw new AppError(401, 'Authentication required.', 'UNAUTHORIZED');
    }
    if (!roles.includes(req.user.role)) {
      throw new AppError(403, 'You do not have permission to perform this action.', 'FORBIDDEN');
    }
    next();
  };
}
