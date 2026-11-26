import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load server/.env first, then root .env if not found or empty
const serverEnv = path.resolve(__dirname, '../../.env');
const rootEnv = path.resolve(__dirname, '../../../.env');

if (fs.existsSync(rootEnv)) {
  dotenv.config({ path: rootEnv });
}
if (fs.existsSync(serverEnv)) {
  dotenv.config({ path: serverEnv, override: true });
}

const isPlaceholder = (val) => !val || val.includes('YOUR_FIREBASE_') || val.trim() === '';

let privateKey = (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n');
const endKeyMarker = '-----END PRIVATE KEY-----';
const endIdx = privateKey.indexOf(endKeyMarker);
if (endIdx !== -1) {
  privateKey = privateKey.slice(0, endIdx + endKeyMarker.length) + '\n';
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  qrHmacSecret: process.env.QR_HMAC_SECRET || 'bomba-fitness-dev-hmac-secret-change-in-production',
  authTokenSecret: process.env.AUTH_TOKEN_SECRET || 'bomba-fitness-dev-jwt-secret-change-in-production',
  firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID || '',
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL || '',
    privateKey,
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET || '',
    isConfigured:
      !isPlaceholder(process.env.FIREBASE_PROJECT_ID) &&
      !isPlaceholder(process.env.FIREBASE_CLIENT_EMAIL) &&
      !isPlaceholder(process.env.FIREBASE_PRIVATE_KEY)
  }
};
