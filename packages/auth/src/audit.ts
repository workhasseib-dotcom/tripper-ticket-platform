import type { ClientBase } from 'pg';

/**
 * Security audit writers. Metadata is an allow-list of keys with primitive, short values: secrets (passwords, session
 * tokens, TOTP secrets, recovery codes, hashes) have no key to travel in, and values that look like tokens or
 * long encoded blobs are refused outright rather than redacted.
 */
export const AUDIT_METADATA_KEYS = [
  'reason',
  'method',
  'session_id',
  'target_session_id',
  'target_user_account_id',
  'factor_id',
  'assurance',
  'privileged',
  'permission',
  'business_entity_id',
  'recovery_codes_remaining',
  'revoked_sessions',
] as const;
const ALLOWED = new Set<string>(AUDIT_METADATA_KEYS);
const MAX_VALUE_LENGTH = 80;
const SECRET_SHAPES = [
  /^tt1\./,
  /^[A-Za-z0-9+/_-]{40,}={0,2}$/,
  /\$argon2/,
  /^[A-Z2-7]{4}(-?[A-Z2-7]{4}){3}$/,
  /^\d{6}$/,
];

export type AuditMetadata = Partial<
  Record<(typeof AUDIT_METADATA_KEYS)[number], string | number | boolean | null>
>;

export function assertSafeAuditMetadata(metadata: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(metadata)) {
    if (!ALLOWED.has(key)) throw new Error(`audit metadata key '${key}' is not allowed`);
    if (value === null || typeof value === 'boolean' || typeof value === 'number') continue;
    if (
      typeof value !== 'string' ||
      value.length > MAX_VALUE_LENGTH ||
      SECRET_SHAPES.some((r) => r.test(value))
    )
      throw new Error(`audit metadata value for '${key}' is not allowed`);
  }
}

export interface AuditActor {
  readonly tenantId: string;
  readonly userAccountId?: string;
  readonly membershipId?: string;
  readonly requestId: string;
  readonly correlationId: string;
}

/** Append-only tenant audit row; call inside the caller's tenant transaction so it commits with the change. */
export async function writeTenantAudit(
  client: ClientBase,
  actor: AuditActor,
  action: string,
  subject: { type: string; id?: string },
  metadata: AuditMetadata = {},
): Promise<void> {
  assertSafeAuditMetadata(metadata);
  await client.query(
    `INSERT INTO audit.event
       (tenant_id, actor_type, actor_account_id, actor_membership_id, action, subject_type, subject_id,
        request_id, correlation_id, metadata)
     VALUES ($1, 'USER', $2, $3, $4, $5, $6, $7, $8, $9::jsonb)`,
    [
      actor.tenantId,
      actor.userAccountId ?? null,
      actor.membershipId ?? null,
      action,
      subject.type,
      subject.id ?? null,
      actor.requestId,
      actor.correlationId,
      JSON.stringify(metadata),
    ],
  );
}

/** Pre-tenant security audit (login attempts that cannot be attributed to a tenant safely). */
export async function writePlatformAudit(
  client: ClientBase,
  actor: { userAccountId?: string; requestId: string; correlationId: string },
  action: string,
  subject: { type: string; id?: string },
  metadata: AuditMetadata = {},
): Promise<void> {
  assertSafeAuditMetadata(metadata);
  await client.query('SELECT iam.auth_record_platform_event($1, $2, $3, $4, $5, $6, $7::jsonb)', [
    action,
    actor.userAccountId ?? null,
    subject.type,
    subject.id ?? null,
    actor.requestId,
    actor.correlationId,
    JSON.stringify(metadata),
  ]);
}
