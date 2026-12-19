import { PoolClient } from 'pg';
import { query } from '../config/db';

interface AuditLogInput {
  actorId: string | null;
  action: string;
  tableName: string;
  recordId?: string | null;
  details?: Record<string, unknown> | null;
}

/**
 * Records an admin or super_admin action into audit_logs.
 * Strips sensitive keys such as password or password_hash from details.
 */
export async function logAuditAction(
  input: AuditLogInput,
  client?: PoolClient
): Promise<void> {
  const sanitizedDetails = input.details ? stripSensitiveKeys(input.details) : null;
  const sql = `
    INSERT INTO audit_logs (actor_id, action, table_name, record_id, details)
    VALUES ($1, $2, $3, $4, $5)
  `;
  const params = [
    input.actorId,
    input.action,
    input.tableName,
    input.recordId ?? null,
    sanitizedDetails ? JSON.stringify(sanitizedDetails) : null,
  ];

  if (client) {
    await client.query(sql, params);
  } else {
    await query(sql, params);
  }
}

const SENSITIVE_KEYS = new Set([
  'password',
  'password_hash',
  'currentPassword',
  'newPassword',
  'token',
]);

function stripSensitiveKeys(obj: Record<string, unknown>): Record<string, unknown> {
  const copy: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.has(k)) {
      copy[k] = '[REDACTED]';
    } else if (v && typeof v === 'object' && !Array.isArray(v)) {
      copy[k] = stripSensitiveKeys(v as Record<string, unknown>);
    } else {
      copy[k] = v;
    }
  }
  return copy;
}
