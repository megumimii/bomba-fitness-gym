import admin from 'firebase-admin';
import { env } from '../src/config/env.js';
import '../src/config/firebase.js';

async function seedAuthUsers() {
  const auth = admin.auth();
  const db = admin.firestore();

  console.log('[Auth Seed] Connected to Firebase Project:', env.firebase.projectId);

  const users = [
    {
      uid: 'admin-bomba-01',
      email: 'admin@bombafitnessgym.com',
      password: 'Admin@Bomba2026!',
      displayName: 'Bomba Head Admin',
      role: 'ADMIN',
      username: 'bomba_admin',
      fullName: 'Bomba Head Admin',
      phone: '+63 917 000 0001'
    },
    {
      uid: 'attendant-bomba-01',
      email: 'desk@bombafitnessgym.com',
      password: 'Attendant@Bomba2026!',
      displayName: 'Marco Santos',
      role: 'ATTENDANT',
      username: 'desk_attendant',
      fullName: 'Marco Santos',
      phone: '+63 917 000 0002'
    },
    {
      uid: 'client-bomba-01',
      email: 'juan@example.com',
      password: 'Client@Bomba2026!',
      displayName: 'Juan Dela Cruz',
      role: 'CLIENT',
      username: 'juan_lifter',
      fullName: 'Juan Dela Cruz',
      phone: '+63 917 555 1010'
    }
  ];

  for (const u of users) {
    let authUser = null;
    try {
      authUser = await auth.getUserByEmail(u.email);
      console.log(`[Auth Seed] Found existing Firebase Auth account for ${u.email} (UID: ${authUser.uid})`);
      await auth.updateUser(authUser.uid, {
        password: u.password,
        displayName: u.displayName
      });
      await auth.setCustomUserClaims(authUser.uid, { role: u.role });
      console.log(`[Auth Seed] Updated password & custom claims for ${u.email}`);
    } catch (err) {
      if (err.code === 'auth/user-not-found') {
        authUser = await auth.createUser({
          uid: u.uid,
          email: u.email,
          password: u.password,
          displayName: u.displayName
        });
        console.log(`[Auth Seed] Created new Firebase Auth account for ${u.email} (UID: ${authUser.uid})`);
        await auth.setCustomUserClaims(authUser.uid, { role: u.role });
      } else {
        throw err;
      }
    }

    // Synchronize Firestore user document so backend queries and client profiles match
    const now = new Date().toISOString();
    const userDocRef = db.collection('users').doc(authUser.uid);
    const existingSnap = await userDocRef.get();

    const profileData = {
      uid: authUser.uid,
      email: u.email,
      username: u.username,
      fullName: u.fullName,
      phone: u.phone,
      role: u.role,
      accountStatus: 'ACTIVE',
      mustChangePassword: false,
      attendanceStatus: 'OUTSIDE',
      currentSessionId: null,
      lastAttendanceActionAt: null,
      qrTokenVersion: 1,
      totalVisits: 0,
      membership: null,
      updatedAt: now
    };

    if (!existingSnap.exists) {
      profileData.createdAt = now;
      profileData.createdBy = 'SYSTEM';
    }

    await userDocRef.set(profileData, { merge: true });
    console.log(`[Auth Seed] Synchronized Firestore document users/${authUser.uid}`);
  }

  console.log('\n[Auth Seed] Successfully created/verified all accounts:');
  console.log('1. Admin: admin@bombafitnessgym.com / Admin@Bomba2026!');
  console.log('2. Attendant: desk@bombafitnessgym.com / Attendant@Bomba2026!');
  console.log('3. Client: juan@example.com / Client@Bomba2026!');
}

seedAuthUsers()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[Auth Seed] Failed:', err);
    process.exit(1);
  });
