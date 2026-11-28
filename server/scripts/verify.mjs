import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BASE_URL = process.env.VERIFY_BASE_URL || 'http://localhost:5000/api';

async function api(route, options = {}) {
  const res = await fetch(`${BASE_URL}${route}`, options);
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function runTests() {
  console.log('1) Testing public health & safe occupancy...');
  const health = await api('/health');
  assert.strictEqual(health.status, 200);
  const live = await api('/attendance/live');
  assert.strictEqual(live.status, 200);
  assert.strictEqual(typeof live.data.currentOccupancy, 'number');
  assert.strictEqual(live.data.activeSessions, undefined, 'Public live endpoint must not expose activeSessions');

  console.log('2) Testing unauthenticated access protection (401)...');
  const unauthClients = await api('/clients');
  assert.strictEqual(unauthClients.status, 401);
  const unauthLogs = await api('/logs');
  assert.strictEqual(unauthLogs.status, 401);

  console.log('3) Testing Admin, Attendant, and Client authentication + RBAC + IDOR...');
  const adminLogin = await api('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'admin@bombafitnessgym.com', password: 'Admin@Bomba2026!' })
  });
  assert.strictEqual(adminLogin.status, 200);
  const adminToken = adminLogin.data.token;

  const attendantLogin = await api('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'desk@bombafitnessgym.com', password: 'Attendant@Bomba2026!' })
  });
  assert.strictEqual(attendantLogin.status, 200);
  const attendantToken = attendantLogin.data.token;

  const clientLogin = await api('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'juan@example.com', password: 'Client@Bomba2026!' })
  });
  assert.strictEqual(clientLogin.status, 200);
  const clientToken = clientLogin.data.token;

  // Client cannot access admin logs or another client's profile (IDOR)
  const clientToLogs = await api('/logs', { headers: { Authorization: `Bearer ${clientToken}` } });
  assert.strictEqual(clientToLogs.status, 403);
  const clientIdor = await api('/clients/client-bomba-02', {
    headers: { Authorization: `Bearer ${clientToken}` }
  });
  assert.strictEqual(clientIdor.status, 403);
  const clientOwn = await api('/clients/client-bomba-01', {
    headers: { Authorization: `Bearer ${clientToken}` }
  });
  assert.strictEqual(clientOwn.status, 200);

  // Attendant cannot access admin dashboard or central logs
  const attendantToDash = await api('/dashboard/summary', {
    headers: { Authorization: `Bearer ${attendantToken}` }
  });
  assert.strictEqual(attendantToDash.status, 403);

  console.log('4) Testing 30-min Single-Use Registration QR token flow...');
  const regQr = await api('/clients/registration-qr', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.strictEqual(regQr.status, 201);
  const regToken = regQr.data.token;

  const tokenValid = await api(`/auth/register-token/${regToken}`);
  assert.strictEqual(tokenValid.status, 200);

  const uniqueSuffix = Date.now().toString().slice(-6);
  const regSubmit = await api('/auth/register-qr', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      token: regToken,
      username: `qr_member_${uniqueSuffix}`,
      email: `qrmember_${uniqueSuffix}@example.com`,
      password: 'Password123',
      fullName: 'QR Test Member',
      phone: '+639171234567'
    })
  });
  assert.strictEqual(regSubmit.status, 201);
  const qrMember = regSubmit.data.user;

  // Re-using the same token must fail (single-use)
  const reuseToken = await api(`/auth/register-token/${regToken}`);
  assert.strictEqual(reuseToken.status, 410);

  console.log('5) Testing Offline Walk-In + Forced Initial Password Change...');
  const walkIn = await api('/clients/walk-in', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${attendantToken}`
    },
    body: JSON.stringify({
      username: `walkin_${uniqueSuffix}`,
      email: `walkin_${uniqueSuffix}@example.com`,
      fullName: 'Walk In Test',
      phone: '+639179876543'
    })
  });
  assert.strictEqual(walkIn.status, 201);
  assert.ok(walkIn.data.temporaryPassword);

  const walkInLogin = await api('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      identifier: `walkin_${uniqueSuffix}`,
      password: walkIn.data.temporaryPassword
    })
  });
  assert.strictEqual(walkInLogin.status, 200);
  assert.strictEqual(walkInLogin.data.user.mustChangePassword, true);
  const walkInToken = walkInLogin.data.token;

  // Blocked from normal endpoints until password is changed
  const blockedHistory = await api('/attendance/history', {
    headers: { Authorization: `Bearer ${walkInToken}` }
  });
  assert.strictEqual(blockedHistory.status, 403);
  assert.strictEqual(blockedHistory.data.code, 'MUST_CHANGE_PASSWORD');

  const changePwd = await api('/auth/change-initial-password', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${walkInToken}`
    },
    body: JSON.stringify({ newPassword: 'NewSecurePassword99' })
  });
  assert.strictEqual(changePwd.status, 200);
  assert.strictEqual(changePwd.data.user.mustChangePassword, false);
  const rotatedToken = changePwd.data.token || walkInToken;

  const allowedHistory = await api('/attendance/history', {
    headers: { Authorization: `Bearer ${rotatedToken}` }
  });
  assert.strictEqual(allowedHistory.status, 200);

  console.log('6) Testing Two-Step Attendance State Machine & 60s Cooldown...');
  const previewIn = await api('/attendance/preview', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${attendantToken}`
    },
    body: JSON.stringify({ qrPayload: qrMember.qrPayload })
  });
  assert.strictEqual(previewIn.status, 200);
  assert.strictEqual(previewIn.data.preview.nextAction, 'CHECK_IN');
  assert.strictEqual(previewIn.data.preview.canConfirm, true);

  const commitIn = await api('/attendance/commit', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${attendantToken}`
    },
    body: JSON.stringify({
      clientId: qrMember.uid,
      expectedAction: 'CHECK_IN',
      method: 'QR',
      qrPayload: qrMember.qrPayload
    })
  });
  assert.strictEqual(commitIn.status, 200);
  assert.strictEqual(commitIn.data.action, 'CHECK_IN');

  // Immediate duplicate check-in or rapid check-out within 60s must be blocked
  const dupScan = await api('/attendance/commit', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${attendantToken}`
    },
    body: JSON.stringify({
      clientId: qrMember.uid,
      expectedAction: 'CHECK_OUT',
      method: 'QR',
      qrPayload: qrMember.qrPayload
    })
  });
  assert.strictEqual(dupScan.status, 429);
  assert.strictEqual(dupScan.data.code, 'ATTENDANCE_COOLDOWN');

  console.log('7) Testing Negative Inventory Stock Prevention...');
  const negStock = await api('/inventory/prod-02/stock', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`
    },
    body: JSON.stringify({
      actionType: 'SALE',
      quantity: 9999,
      reason: 'Over-sale test'
    })
  });
  assert.strictEqual(negStock.status, 400);
  assert.strictEqual(negStock.data.code, 'NEGATIVE_STOCK_FORBIDDEN');

  console.log('8) Testing File Upload Magic-Byte Guard...');
  const fakeForm = new FormData();
  fakeForm.append('name', 'Malicious Rack');
  fakeForm.append('category', 'FREE WEIGHTS');
  fakeForm.append(
    'image',
    new Blob(['#!/bin/sh\necho pwned'], { type: 'image/jpeg' }),
    'exploit.jpg'
  );
  const badUploadRes = await fetch(`${BASE_URL}/equipment`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: fakeForm
  });
  const badUploadJson = await badUploadRes.json();
  assert.strictEqual(badUploadRes.status, 400);
  assert.strictEqual(badUploadJson.code, 'INVALID_FILE_SIGNATURE');

  // Valid PNG magic bytes check
  const pngHeader = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52
  ]);
  const goodForm = new FormData();
  goodForm.append('name', 'Verified Olympic Bench');
  goodForm.append('category', 'FREE WEIGHTS');
  goodForm.append('image', new Blob([pngHeader], { type: 'image/png' }), 'bench.png');
  const goodUploadRes = await fetch(`${BASE_URL}/equipment`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: goodForm
  });
  assert.strictEqual(goodUploadRes.status, 201);
  const goodUploadJson = await goodUploadRes.json();
  assert.ok(goodUploadJson.equipment.imageUrl.endsWith('.png'));

  // Remove the uploaded test file cleanly
  const relPath = goodUploadJson.equipment.imageUrl.replace(/^\/uploads\//, '');
  const fullUploadPath = path.resolve(__dirname, '../uploads', relPath);
  if (fs.existsSync(fullUploadPath)) fs.unlinkSync(fullUploadPath);

  console.log('9) Testing EOD Attendance & Inventory Report Endpoints...');
  const attendantInvReport = await api('/inventory/report', {
    headers: { Authorization: `Bearer ${attendantToken}` }
  });
  assert.strictEqual(attendantInvReport.status, 403);

  const badRangeReport = await api('/inventory/report?mode=RANGE&startDate=2026-12-10&endDate=2026-12-01', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.strictEqual(badRangeReport.status, 400);
  assert.strictEqual(badRangeReport.data.code, 'INVALID_DATE_RANGE');

  const invReport = await api('/inventory/report', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.strictEqual(invReport.status, 200);
  assert.ok(Array.isArray(invReport.data.logs));
  assert.strictEqual(typeof invReport.data.summary.totalMovements, 'number');
  assert.strictEqual(typeof invReport.data.summary.estimatedSalesPhp, 'number');
  assert.strictEqual(typeof invReport.data.summary.currentCatalogValuePhp, 'number');

  const attReport = await api('/attendance/report', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.strictEqual(attReport.status, 200);
  assert.ok(Array.isArray(attReport.data.sessions));
  assert.strictEqual(typeof attReport.data.summary.qrCheckIns, 'number');
  assert.strictEqual(typeof attReport.data.summary.longestDurationMinutes, 'number');
  assert.strictEqual(typeof attReport.data.summary.peakHourLabel, 'string');

  console.log('ALL VERIFICATION TESTS PASSED!');
}

runTests().catch((err) => {
  console.error('VERIFICATION FAILED:', err);
  process.exit(1);
});
