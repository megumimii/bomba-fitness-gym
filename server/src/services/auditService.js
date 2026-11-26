import { dbAdapter } from '../config/firebase.js';

/**
 * Appends an immutable audit log entry.
 */
export async function recordAuditLog({
  category,
  action,
  actor,
  targetId = null,
  targetLabel = null,
  metadata = {}
}) {
  const entry = {
    category,
    action,
    actorUid: actor?.uid || 'SYSTEM',
    actorName: actor?.fullName || actor?.username || 'System',
    actorRole: actor?.role || 'SYSTEM',
    targetId,
    targetLabel,
    metadata,
    createdAt: new Date().toISOString()
  };

  return dbAdapter.addDoc('auditLogs', entry);
}
