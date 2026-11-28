import admin from 'firebase-admin';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from './env.js';
import { createInitialSeedData } from '../services/seedData.js';
import { hashPasswordLocal, verifyPasswordLocal } from '../utils/passwordGen.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOCAL_DB_PATH = path.resolve(__dirname, '../../data/local-db.json');
const LOCAL_UPLOAD_ROOT = path.resolve(__dirname, '../../uploads');

let firestore = null;
let firebaseAuth = null;
let firebaseBucket = null;
let usingFirebase = false;

if (env.firebase.isConfigured) {
  try {
    if (!admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId: env.firebase.projectId,
          clientEmail: env.firebase.clientEmail,
          privateKey: env.firebase.privateKey
        }),
        storageBucket: env.firebase.storageBucket || undefined
      });
    }
    firestore = admin.firestore();
    firebaseAuth = admin.auth();
    if (env.firebase.storageBucket) {
      firebaseBucket = admin.storage().bucket();
    }
    usingFirebase = true;
    console.log('[Firebase] Connected to Firebase Admin SDK.');
    seedFirestoreIfEmpty(firestore);
  } catch (err) {
    console.warn('[Firebase] Failed to initialize Admin SDK; using local persistent store:', err.message);
  }
} else {
  console.log('[Datastore] Firebase keys are placeholders in .env -> running in local persistent store mode.');
}

async function seedFirestoreIfEmpty(db) {
  try {
    const liveDoc = await db.collection('gymStats').doc('live').get();
    if (!liveDoc.exists) {
      console.log('[Firebase] Cloud Firestore is empty. Seeding initial gym data...');
      const seed = createInitialSeedData();
      const batch = db.batch();

      batch.set(db.collection('gymStats').doc('live'), seed.gymStats.live);

      for (const [id, c] of Object.entries(seed.coaches)) {
        batch.set(db.collection('coaches').doc(id), c);
      }
      for (const [id, eq] of Object.entries(seed.equipment)) {
        batch.set(db.collection('equipment').doc(id), eq);
      }
      for (const [id, log] of Object.entries(seed.equipmentLogs)) {
        batch.set(db.collection('equipmentLogs').doc(id), log);
      }
      for (const [id, p] of Object.entries(seed.products)) {
        batch.set(db.collection('products').doc(id), p);
      }
      for (const [id, log] of Object.entries(seed.inventoryLogs)) {
        batch.set(db.collection('inventoryLogs').doc(id), log);
      }
      for (const [id, ann] of Object.entries(seed.announcements)) {
        batch.set(db.collection('announcements').doc(id), ann);
      }
      for (const [id, u] of Object.entries(seed.users)) {
        batch.set(db.collection('users').doc(id), u);
      }

      await batch.commit();
      console.log('[Firebase] Cloud Firestore successfully populated with Bomba Fitness Gym initial records.');
    }
  } catch (err) {
    console.warn('[Firebase] Firestore auto-seed note:', err.message);
  }
}

// ---------- Local Persistent JSON Store (for immediate zero-config dev/testing) ----------
let localState = null;
let txQueue = Promise.resolve();

function ensureLocalDb() {
  if (localState) return localState;
  fs.mkdirSync(path.dirname(LOCAL_DB_PATH), { recursive: true });
  if (fs.existsSync(LOCAL_DB_PATH)) {
    try {
      const raw = fs.readFileSync(LOCAL_DB_PATH, 'utf8');
      localState = JSON.parse(raw);
      return localState;
    } catch {
      // Fallback to re-seed if corrupted
    }
  }
  localState = createInitialSeedData();
  persistLocalDb();
  return localState;
}

function persistLocalDb() {
  fs.mkdirSync(path.dirname(LOCAL_DB_PATH), { recursive: true });
  fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(localState, null, 2), 'utf8');
}

function clone(obj) {
  return obj === undefined ? undefined : JSON.parse(JSON.stringify(obj));
}

const RESERVED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
function isSafeDocId(id) {
  return (
    typeof id === 'string' &&
    id.length > 0 &&
    id.length <= 128 &&
    !RESERVED_KEYS.has(id) &&
    !id.includes('/') &&
    !id.includes('\\') &&
    !id.includes('..')
  );
}

const LOCAL_JWT_ISS = 'bomba-fitness-api';
const LOCAL_JWT_AUD = 'bomba-fitness-client';
const DUMMY_PASSWORD_HASH = hashPasswordLocal(crypto.randomBytes(16).toString('hex'));

function signLocalJwt(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const nowSec = Math.floor(Date.now() / 1000);
  const exp = nowSec + 12 * 60 * 60; // 12h
  const body = Buffer.from(
    JSON.stringify({
      ...payload,
      tv: payload.tv || 1,
      iss: LOCAL_JWT_ISS,
      aud: LOCAL_JWT_AUD,
      iat: nowSec,
      exp
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', env.authTokenSecret)
    .update(`${header}.${body}`)
    .digest('base64url');
  return `${header}.${body}.${sig}`;
}

function verifyLocalJwt(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  const [headerB64, bodyB64, sig] = parts;
  const expected = crypto
    .createHmac('sha256', env.authTokenSecret)
    .update(`${headerB64}.${bodyB64}`)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
    if (header?.alg !== 'HS256' || header?.typ !== 'JWT') return null;
    const decoded = JSON.parse(Buffer.from(bodyB64, 'base64url').toString('utf8'));
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      typeof decoded?.uid !== 'string' ||
      decoded.iss !== LOCAL_JWT_ISS ||
      decoded.aud !== LOCAL_JWT_AUD ||
      !decoded.exp ||
      decoded.exp < nowSec
    ) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

// ---------- Unified Database Adapter ----------
export const dbAdapter = {
  isFirebase: () => usingFirebase,

  async getDoc(collection, id) {
    if (!isSafeDocId(id)) return null;
    if (usingFirebase) {
      const snap = await firestore.collection(collection).doc(id).get();
      return snap.exists ? { id: snap.id, ...snap.data() } : null;
    }
    const db = ensureLocalDb();
    const col = db[collection];
    const record = col && Object.hasOwn(col, id) ? col[id] : undefined;
    return record ? { id, ...clone(record) } : null;
  },

  async listCollection(collection, filterFn = null) {
    if (usingFirebase) {
      const snap = await firestore.collection(collection).get();
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      return filterFn ? items.filter(filterFn) : items;
    }
    const db = ensureLocalDb();
    const col = db[collection] || {};
    const items = Object.entries(col).map(([id, data]) => ({ id, ...clone(data) }));
    return filterFn ? items.filter(filterFn) : items;
  },

  async setDoc(collection, id, data) {
    if (!isSafeDocId(id)) {
      throw new Error('Invalid document ID');
    }
    if (usingFirebase) {
      await firestore.collection(collection).doc(id).set(data);
      return { id, ...data };
    }
    const db = ensureLocalDb();
    if (!db[collection]) db[collection] = {};
    db[collection][id] = clone(data);
    persistLocalDb();
    return { id, ...clone(data) };
  },

  async updateDoc(collection, id, patch) {
    if (!isSafeDocId(id)) {
      throw new Error('Invalid document ID');
    }
    if (usingFirebase) {
      await firestore.collection(collection).doc(id).update(patch);
      const updated = await firestore.collection(collection).doc(id).get();
      return { id: updated.id, ...updated.data() };
    }
    const db = ensureLocalDb();
    const col = db[collection];
    if (!col || !Object.hasOwn(col, id)) {
      throw new Error(`Document ${collection}/${id} not found`);
    }
    col[id] = { ...col[id], ...clone(patch) };
    persistLocalDb();
    return { id, ...clone(col[id]) };
  },

  async addDoc(collection, data) {
    const id = crypto.randomUUID();
    return this.setDoc(collection, id, { ...data, id });
  },

  async runTransaction(workFn) {
    if (usingFirebase) {
      return firestore.runTransaction(async (tx) => {
        const txWrapper = {
          async get(collection, id) {
            if (!isSafeDocId(id)) return null;
            const ref = firestore.collection(collection).doc(id);
            const snap = await tx.get(ref);
            return snap.exists ? { id: snap.id, ...snap.data() } : null;
          },
          set(collection, id, data) {
            if (!isSafeDocId(id)) throw new Error('Invalid document ID');
            tx.set(firestore.collection(collection).doc(id), data);
          },
          update(collection, id, patch) {
            if (!isSafeDocId(id)) throw new Error('Invalid document ID');
            tx.update(firestore.collection(collection).doc(id), patch);
          }
        };
        return workFn(txWrapper);
      });
    }

    // Serialized atomic queue for local JSON mode
    const run = async () => {
      const db = ensureLocalDb();
      const snapshot = clone(db);
      const pendingOps = [];

      const txWrapper = {
        async get(collection, id) {
          if (!isSafeDocId(id)) return null;
          const col = snapshot[collection];
          const rec = col && Object.hasOwn(col, id) ? col[id] : undefined;
          return rec ? { id, ...clone(rec) } : null;
        },
        set(collection, id, data) {
          if (!isSafeDocId(id)) throw new Error('Invalid document ID');
          if (!snapshot[collection]) snapshot[collection] = {};
          snapshot[collection][id] = clone(data);
          pendingOps.push({ type: 'set', collection, id, data: clone(data) });
        },
        update(collection, id, patch) {
          if (!isSafeDocId(id)) throw new Error('Invalid document ID');
          const col = snapshot[collection];
          if (!col || !Object.hasOwn(col, id)) {
            throw new Error(`Document ${collection}/${id} not found`);
          }
          col[id] = { ...col[id], ...clone(patch) };
          pendingOps.push({ type: 'update', collection, id, patch: clone(patch) });
        }
      };

      const result = await workFn(txWrapper);
      for (const op of pendingOps) {
        if (!db[op.collection]) db[op.collection] = {};
        if (op.type === 'set') {
          db[op.collection][op.id] = op.data;
        } else {
          db[op.collection][op.id] = { ...db[op.collection][op.id], ...op.patch };
        }
      }
      persistLocalDb();
      return result;
    };

    const next = txQueue.then(run, run);
    txQueue = next.catch(() => {});
    return next;
  }
};

// ---------- Unified Auth Adapter ----------
export const authAdapter = {
  async createUser({ email, password, displayName, role }) {
    if (usingFirebase) {
      const userRecord = await firebaseAuth.createUser({
        email,
        password,
        displayName
      });
      await firebaseAuth.setCustomUserClaims(userRecord.uid, { role });
      return { uid: userRecord.uid, email: userRecord.email };
    }
    const uid = `usr-${crypto.randomUUID().slice(0, 12)}`;
    return {
      uid,
      email,
      passwordHash: hashPasswordLocal(password)
    };
  },

  async setCustomRole(uid, role) {
    if (usingFirebase) {
      await firebaseAuth.setCustomUserClaims(uid, { role });
    }
  },

  async updatePassword(uid, newPassword) {
    if (usingFirebase) {
      await firebaseAuth.updateUser(uid, { password: newPassword });
      await firebaseAuth.revokeRefreshTokens(uid);
      return null;
    }
    return hashPasswordLocal(newPassword);
  },

  async disableUser(uid, disabled) {
    if (usingFirebase) {
      await firebaseAuth.updateUser(uid, { disabled });
      if (disabled) {
        await firebaseAuth.revokeRefreshTokens(uid);
      }
    }
  },

  async revokeTokens(uid) {
    if (usingFirebase) {
      await firebaseAuth.revokeRefreshTokens(uid);
    }
  },

  async createFirebaseCustomToken(uid, claims = {}) {
    if (!usingFirebase) return null;
    return firebaseAuth.createCustomToken(uid, claims);
  },

  signUserToken(user) {
    return signLocalJwt({
      uid: user.uid,
      email: user.email,
      role: user.role,
      tv: user.tokenVersion || 1
    });
  },

  async verifyToken(token) {
    if (usingFirebase) {
      const decoded = await firebaseAuth.verifyIdToken(token, true);
      return { uid: decoded.uid, email: decoded.email, role: decoded.role };
    }
    const decoded = verifyLocalJwt(token);
    if (!decoded) {
      throw new Error('Invalid or expired session token');
    }
    return decoded;
  },

  async loginWithCredentials(identifier, password) {
    const normalized = String(identifier || '').trim().toLowerCase();
    const users = await dbAdapter.listCollection('users');
    const user = users.find(
      (u) =>
        u.email?.toLowerCase() === normalized ||
        u.username?.toLowerCase() === normalized
    );

    if (!user || usingFirebase) {
      // Equalize scrypt work on unknown identifiers to avoid timing enumeration
      verifyPasswordLocal(String(password || ''), DUMMY_PASSWORD_HASH);
      return null;
    }

    if (!verifyPasswordLocal(password, user.passwordHash)) {
      return null;
    }

    const token = this.signUserToken(user);
    return { token, user };
  }
};

// ---------- Unified Storage Adapter ----------
export const storageAdapter = {
  async saveImageBuffer(storagePath, buffer, contentType) {
    if (usingFirebase && firebaseBucket) {
      const file = firebaseBucket.file(storagePath);
      await file.save(buffer, {
        metadata: {
          contentType,
          cacheControl: 'public, max-age=31536000'
        }
      });
      await file.makePublic();
      return `https://storage.googleapis.com/${firebaseBucket.name}/${storagePath}`;
    }

    const rootWithSep = LOCAL_UPLOAD_ROOT.endsWith(path.sep)
      ? LOCAL_UPLOAD_ROOT
      : LOCAL_UPLOAD_ROOT + path.sep;
    const targetPath = path.resolve(LOCAL_UPLOAD_ROOT, storagePath);
    if (!targetPath.startsWith(rootWithSep)) {
      throw new Error('Invalid upload path');
    }
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, buffer);
    return `/uploads/${storagePath}`;
  },

  getLocalUploadsRoot() {
    fs.mkdirSync(LOCAL_UPLOAD_ROOT, { recursive: true });
    return LOCAL_UPLOAD_ROOT;
  }
};
