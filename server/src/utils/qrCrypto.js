import crypto from 'crypto';
import { env } from '../config/env.js';

const QR_PREFIX = 'BFG1';

function signPayload(uid, qrTokenVersion) {
  return crypto
    .createHmac('sha256', env.qrHmacSecret)
    .update(`${QR_PREFIX}.${uid}.${qrTokenVersion}`)
    .digest('hex')
    .slice(0, 32);
}

/**
 * Generates a signed attendance QR payload: BFG1.<uid>.<version>.<hmac>
 */
export function generateClientQrPayload(uid, qrTokenVersion = 1) {
  const sig = signPayload(uid, qrTokenVersion);
  return `${QR_PREFIX}.${uid}.${qrTokenVersion}.${sig}`;
}

/**
 * Verifies a signed attendance QR payload using constant-time comparison.
 */
export function verifyClientQrPayload(rawPayload) {
  if (typeof rawPayload !== 'string') {
    return { valid: false, reason: 'QR payload must be a string.' };
  }
  const trimmed = rawPayload.trim();
  const parts = trimmed.split('.');
  if (parts.length !== 4 || parts[0] !== QR_PREFIX) {
    return { valid: false, reason: 'Unrecognized QR format.' };
  }

  const [, uid, versionStr, providedSig] = parts;
  const qrTokenVersion = Number(versionStr);
  if (!uid || !Number.isInteger(qrTokenVersion) || qrTokenVersion < 1 || !/^[a-f0-9]{32}$/i.test(providedSig)) {
    return { valid: false, reason: 'Malformed QR token fields.' };
  }

  const expectedSig = signPayload(uid, qrTokenVersion);
  const a = Buffer.from(providedSig.toLowerCase(), 'utf8');
  const b = Buffer.from(expectedSig.toLowerCase(), 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, reason: 'Invalid QR signature.' };
  }

  return { valid: true, uid, qrTokenVersion };
}

/**
 * Generates a single-use cryptographic registration token and its SHA-256 hash.
 */
export function generateRegistrationToken() {
  const rawToken = crypto.randomBytes(24).toString('hex');
  return {
    rawToken,
    tokenHash: hashToken(rawToken)
  };
}

export function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}
