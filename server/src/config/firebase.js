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

function signLocalJwt(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + 12 * 60 * 60; // 12h
  const body = Buffer.from(JSON.stringify({ ...payload, exp })).toString('base64url');
  const sig = crypto
    .createHmac('sha256', env.authTokenSecret)
    .update(`${header}.${body}`)
    .digest('base64url');
  return `${header}.${body}.${sig}`;
}

function verifyLocalJwt(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = crypto
    .createHmac('sha256', env.authTokenSecret)
    .update(`${header}.${body}`)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const decoded = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) return null;
  return decoded;
}

// ---------- Unified Database Adapter ----------
export const dbAdapter = {
  isFirebase: () => usingFirebase,

  async getDoc(collection, id) {
    if (usingFirebase) {
      const snap = await firestore.collection(collection).doc(id).get();
      return snap.exists ? { id: snap.id, ...snap.data() } : null;
    }
    const db = ensureLocalDb();
    const record = db[collection]?.[id];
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
    if (usingFirebase) {
      await firestore.collection(collection).doc(id).update(patch);
      const updated = await firestore.collection(collection).doc(id).get();
      return { id: updated.id, ...updated.data() };
    }
    const db = ensureLocalDb();
    if (!db[collection]?.[id]) {
      throw new Error(`Document ${collection}/${id} not found`);
    }
    db[collection][id] = { ...db[collection][id], ...clone(patch) };
    persistLocalDb();
    return { id, ...clone(db[collection][id]) };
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
            const ref = firestore.collection(collection).doc(id);
            const snap = await tx.get(ref);
            return snap.exists ? { id: snap.id, ...snap.data() } : null;
          },
          set(collection, id, data) {
            tx.set(firestore.collection(collection).doc(id), data);
          },
          update(collection, id, patch) {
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
          const rec = snapshot[collection]?.[id];
          return rec ? { id, ...clone(rec) } : null;
        },
        set(collection, id, data) {
          if (!snapshot[collection]) snapshot[collection] = {};
          snapshot[collection][id] = clone(data);
          pendingOps.push({ type: 'set', collection, id, data: clone(data) });
        },
        update(collection, id, patch) {
          if (!snapshot[collection]?.[id]) {
            throw new Error(`Document ${collection}/${id} not found`);
          }
          snapshot[collection][id] = { ...snapshot[collection][id], ...clone(patch) };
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
      return null;
    }
    return hashPasswordLocal(newPassword);
  },

  async disableUser(uid, disabled) {
    if (usingFirebase) {
      await firebaseAuth.updateUser(uid, { disabled });
    }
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
    if (!user) return null;

    if (usingFirebase) {
      // In Firebase mode, frontend signs in with Firebase Client SDK and sends ID token to /api/auth/me.
      // This endpoint remains available for local/dev credential login when Firebase keys aren't set.
      return null;
    }

    if (!verifyPasswordLocal(password, user.passwordHash)) {
      return null;
    }

    const token = signLocalJwt({
      uid: user.uid,
      email: user.email,
      role: user.role
    });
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

    const targetPath = path.resolve(LOCAL_UPLOAD_ROOT, storagePath);
    if (!targetPath.startsWith(LOCAL_UPLOAD_ROOT)) {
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
