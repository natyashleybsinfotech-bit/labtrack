import { run } from './dbHelper.js';

export interface AuditLogEntry {
  actorUserId?: number | null;
  action: string;
  module: 'AUTH' | 'ASSETS' | 'MAINTENANCE' | 'USERS' | 'BACKUP' | 'SYSTEM';
  entityType: string;
  entityId?: number | null;
  previousValues?: Record<string, any> | null;
  newValues?: Record<string, any> | null;
}

// Sanitize sensitive values before logging to audit trail
function sanitize(obj: Record<string, any> | null | undefined): string | null {
  if (!obj) return null;
  const clone = { ...obj };
  const sensitiveKeys = ['password', 'password_hash', 'passwordHash', 'token', 'session', 'secret'];
  for (const key of Object.keys(clone)) {
    if (sensitiveKeys.some(s => key.toLowerCase().includes(s))) {
      clone[key] = '[REDACTED]';
    }
  }
  return JSON.stringify(clone);
}

export async function logAuditEvent(entry: AuditLogEntry): Promise<void> {
  try {
    const prevStr = sanitize(entry.previousValues);
    const newStr = sanitize(entry.newValues);

    await run(
      `INSERT INTO audit_logs (actor_user_id, action, module, entity_type, entity_id, previous_values, new_values, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
      [
        entry.actorUserId || null,
        entry.action,
        entry.module,
        entry.entityType,
        entry.entityId || null,
        prevStr,
        newStr
      ]
    );
  } catch (err) {
    console.error('Failed to log audit event:', err);
  }
}
