import dotenv from 'dotenv';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Process env takes highest precedence, then server/.env, then root .env
const serverEnv = path.resolve(__dirname, '../../.env');
const rootEnv = path.resolve(__dirname, '../../../.env');

if (fs.existsSync(serverEnv)) {
  dotenv.config({ path: serverEnv });
}
if (fs.existsSync(rootEnv)) {
  dotenv.config({ path: rootEnv });
}

const isPlaceholder = (val) => !val || val.includes('YOUR_FIREBASE_') || val.trim() === '';
const isWeakSecret = (val) =>
  !val ||
  val.trim().length < 32 ||
  val.includes('change-in-production') ||
  val.includes('YOUR_') ||
  val.toLowerCase().includes('placeholder');

function resolveSecret(name, rawValue, nodeEnv) {
  if (!isWeakSecret(rawValue)) return rawValue.trim();
  if (nodeEnv === 'production') {
    throw new Error(`[Security] ${name} must be configured with a strong secret (>=32 chars) in production.`);
  }
  console.warn(`[Security] ${name} is missing or placeholder; using ephemeral runtime secret for this process.`);
  return crypto.randomBytes(32).toString('hex');
}

const nodeEnv = process.env.NODE_ENV || 'development';

let privateKey = (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n');
const endKeyMarker = '-----END PRIVATE KEY-----';
const endIdx = privateKey.indexOf(endKeyMarker);
if (endIdx !== -1) {
  privateKey = privateKey.slice(0, endIdx + endKeyMarker.length) + '\n';
}

export const env = {
  nodeEnv,
  port: Number(process.env.PORT) || 5000,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  trustProxy: process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true',
  qrHmacSecret: resolveSecret('QR_HMAC_SECRET', process.env.QR_HMAC_SECRET, nodeEnv),
  authTokenSecret: resolveSecret('AUTH_TOKEN_SECRET', process.env.AUTH_TOKEN_SECRET, nodeEnv),
  firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID || '',
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL || '',
    privateKey,
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET || '',
    webApiKey: process.env.FIREBASE_WEB_API_KEY || process.env.VITE_FIREBASE_API_KEY || '',
    isConfigured:
      !isPlaceholder(process.env.FIREBASE_PROJECT_ID) &&
      !isPlaceholder(process.env.FIREBASE_CLIENT_EMAIL) &&
      !isPlaceholder(process.env.FIREBASE_PRIVATE_KEY)
  }
};
