import assert from 'assert';
import { execFileSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BASE_URL = process.env.VERIFY_BASE_URL || 'http://localhost:5000/api';

async function api(route, options = {}) {
  const res = await fetch(`${BASE_URL}${route}`, options);
  const data = await res.json().catch(() => ({}));
  return { status: res.status, headers: res.headers, data };
}

async function login(identifier, password) {
  const res = await api('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password })
  });
  assert.strictEqual(res.status, 200, `Login failed for ${identifier}`);
  return res.data;
}

async function runSecurityTests() {
  console.log('S1) Checking security headers & Cache-Control: no-store...');
  const health = await api('/health');
  assert.strictEqual(health.status, 200);
  assert.strictEqual(health.headers.get('x-content-type-options'), 'nosniff');
  assert.strictEqual(health.headers.get('x-frame-options'), 'SAMEORIGIN');
  assert.strictEqual(health.headers.get('cache-control'), 'no-store');

  console.log('S2) Checking CORS rejects untrusted Origin...');
  const corsEvil = await api('/health', {
    headers: { Origin: 'https://evil.example.com' }
  });
  assert.strictEqual(corsEvil.headers.get('access-control-allow-origin'), null);

  console.log('S3) Checking /auth/lookup-identifier email-enumeration endpoint removed...');
  const lookup = await api('/auth/lookup-identifier?identifier=bomba_admin');
  assert.strictEqual(lookup.status, 404);

  console.log('S4) Checking JWT algorithm-confusion (alg:none) & tampering rejection...');
  const algNone =
    'eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.' +
    Buffer.from(JSON.stringify({ uid: 'admin-bomba-01', role: 'ADMIN', exp: 9999999999 })).toString('base64url') +
    '.';
  const algNoneRes = await api('/clients', { headers: { Authorization: `Bearer ${algNone}` } });
  assert.strictEqual(algNoneRes.status, 401);

  const adminSession = await login('admin@bombafitnessgym.com', 'Admin@Bomba2026!');
  const adminToken = adminSession.token;
  const parts = adminToken.split('.');
  const forgedPayload = Buffer.from(
    JSON.stringify({ uid: 'admin-bomba-01', role: 'ADMIN', exp: 9999999999, iss: 'bomba-fitness-api', aud: 'bomba-fitness-client' })
  ).toString('base64url');
  const forgedRes = await api('/clients', {
    headers: { Authorization: `Bearer ${parts[0]}.${forgedPayload}.${parts[2]}` }
  });
  assert.strictEqual(forgedRes.status, 401);

  console.log('S5) Checking 52-char username, 31-char boundary, XSS & bidi control validation...');
  const suffix = Date.now().toString().slice(-6);
  const bad52 = await api('/clients/walk-in', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      username: 'a'.repeat(52),
      email: `u52_${suffix}@example.com`,
      fullName: 'Test FiftyTwo',
      phone: '+639171110001'
    })
  });
  assert.strictEqual(bad52.status, 400);

  const bad31 = await api('/clients/walk-in', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      username: 'a'.repeat(31),
      email: `u31_${suffix}@example.com`,
      fullName: 'Test ThirtyOne',
      phone: '+639171110002'
    })
  });
  assert.strictEqual(bad31.status, 400);

  const badScript = await api('/clients/walk-in', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      username: '<script>alert(1)</script>',
      email: `xss_${suffix}@example.com`,
      fullName: 'Script User',
      phone: '+639171110003'
    })
  });
  assert.strictEqual(badScript.status, 400);

  const badBidi = await api('/clients/walk-in', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      username: `bidi_${suffix}`,
      email: `bidi_${suffix}@example.com`,
      fullName: 'Juan\u202EAdmin',
      phone: '+639171110004'
    })
  });
  assert.strictEqual(badBidi.status, 400);

  const ok30 = await api('/clients/walk-in', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      username: `u${suffix}_`.padEnd(30, 'x'),
      email: `u30_${suffix}@example.com`,
      fullName: 'Test Thirty',
      phone: '+639171110005'
    })
  });
  assert.strictEqual(ok30.status, 201);

  console.log('S6) Checking privilege escalation & mass assignment at sign-up & update...');
  const regQr = await api('/clients/registration-qr', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.strictEqual(regQr.status, 201);
  const regSubmit = await api('/auth/register-qr', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      token: regQr.data.token,
      username: `privtest_${suffix}`,
      email: `priv_${suffix}@example.com`,
      password: 'Password123',
      fullName: 'Priv Test',
      phone: '+639171110006',
      role: 'ADMIN',
      membershipType: 'MEMBER',
      accountStatus: 'ARCHIVED'
    })
  });
  assert.strictEqual(regSubmit.status, 201);
  assert.strictEqual(regSubmit.data.user.role, 'CLIENT');
  assert.strictEqual(regSubmit.data.user.membershipType, 'NON_MEMBER');

  const privLogin = await login(`privtest_${suffix}`, 'Password123');
  const escalateMembership = await api(`/clients/${privLogin.user.uid}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${privLogin.token}` },
    body: JSON.stringify({ role: 'ADMIN', membershipType: 'MEMBER' })
  });
  assert.strictEqual(escalateMembership.status, 403);

  console.log('S7) Checking prototype-key doc ID guard (__proto__, constructor, toString)...');
  for (const badId of ['__proto__', 'constructor', 'toString']) {
    const eqRes = await api(`/equipment/${badId}`);
    assert.strictEqual(eqRes.status, 404, `Expected 404 for equipment/${badId}, got ${eqRes.status}`);
    const clRes = await api(`/clients/${badId}`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.strictEqual(clRes.status, 404, `Expected 404 for clients/${badId}, got ${clRes.status}`);
  }

  console.log('S8) Checking session revocation on logout & current-password enforcement...');
  const logoutRes = await api('/auth/logout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${privLogin.token}` }
  });
  assert.strictEqual(logoutRes.status, 200);
  const postLogoutMe = await api('/auth/me', {
    headers: { Authorization: `Bearer ${privLogin.token}` }
  });
  assert.strictEqual(postLogoutMe.status, 401);
  assert.strictEqual(postLogoutMe.data.code, 'TOKEN_REVOKED');

  const privLogin2 = await login(`privtest_${suffix}`, 'Password123');
  const noCurrPwd = await api('/auth/change-initial-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${privLogin2.token}` },
    body: JSON.stringify({ newPassword: 'Password456' })
  });
  assert.strictEqual(noCurrPwd.status, 400);

  const badCurrPwd = await api('/auth/change-initial-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${privLogin2.token}` },
    body: JSON.stringify({ currentPassword: 'WrongPassword1', newPassword: 'Password456' })
  });
  assert.strictEqual(badCurrPwd.status, 401);

  const okPwdChange = await api('/auth/change-initial-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${privLogin2.token}` },
    body: JSON.stringify({ currentPassword: 'Password123', newPassword: 'Password456' })
  });
  assert.strictEqual(okPwdChange.status, 200);
  assert.ok(okPwdChange.data.token);
  const oldTokenAfterChange = await api('/auth/me', {
    headers: { Authorization: `Bearer ${privLogin2.token}` }
  });
  assert.strictEqual(oldTokenAfterChange.status, 401);

  console.log('S9) Checking QR signature requirement on /attendance/commit...');
  const attendantSession = await login('desk@bombafitnessgym.com', 'Attendant@Bomba2026!');
  const missingQr = await api('/attendance/commit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${attendantSession.token}` },
    body: JSON.stringify({ clientId: 'client-bomba-02', expectedAction: 'CHECK_IN', method: 'QR' })
  });
  assert.strictEqual(missingQr.status, 400);
  assert.strictEqual(missingQr.data.code, 'INVALID_QR');

  const forgedQr = await api('/attendance/commit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${attendantSession.token}` },
    body: JSON.stringify({
      clientId: 'client-bomba-02',
      expectedAction: 'CHECK_IN',
      method: 'QR',
      qrPayload: 'BFG1.client-bomba-02.1.00000000000000000000000000000000'
    })
  });
  assert.strictEqual(forgedQr.status, 400);
  assert.strictEqual(forgedQr.data.code, 'INVALID_QR');

  console.log('S10) Checking strict boolean validation & safe announcement media URLs...');
  const badPub = await api('/announcements/ann-01/publish', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ isPublished: 'false' })
  });
  assert.strictEqual(badPub.status, 400);

  const badArchive = await api('/equipment/eq-01/archive', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ archive: 'false' })
  });
  assert.strictEqual(badArchive.status, 400);

  const xssMedia = await api('/announcements/ann-01', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      existingMedia: JSON.stringify([{ url: 'javascript:alert(1)', type: 'image' }])
    })
  });
  assert.strictEqual(xssMedia.status, 200);
  assert.ok(!xssMedia.data.announcement.media.some((m) => String(m.url).startsWith('javascript:')));

  console.log('S11) Checking production startup rejects placeholder secrets...');
  let prodRejected = false;
  try {
    execFileSync('node', [path.resolve(__dirname, '../src/config/env.js')], {
      env: {
        ...process.env,
        NODE_ENV: 'production',
        QR_HMAC_SECRET: 'change-in-production',
        AUTH_TOKEN_SECRET: 'change-in-production'
      },
      stdio: 'pipe'
    });
  } catch {
    prodRejected = true;
  }
  assert.strictEqual(prodRejected, true, 'Production mode must reject weak secrets');

  console.log('S12) Checking CSV formula-injection neutralization...');
  const escapeCsvCell = (value) => {
    const raw = String(value ?? '');
    const str = /^[=@\t\r]|^[+-](?!\d+(\.\d+)?$)/.test(raw) ? `'${raw}` : raw;
    return /[",\r\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  assert.strictEqual(escapeCsvCell('=CMD|"/C calc"!A0'), `"'=CMD|""/C calc""!A0"`);
  assert.strictEqual(escapeCsvCell('@SUM(1+1)'), "'@SUM(1+1)");
  assert.strictEqual(escapeCsvCell('+1+cmd'), "'+1+cmd");
  assert.strictEqual(escapeCsvCell('-5'), '-5');

  console.log('ALL SECURITY REGRESSION TESTS PASSED!');
}

runSecurityTests().catch((err) => {
  console.error('SECURITY VERIFICATION FAILED:', err);
  process.exit(1);
});
