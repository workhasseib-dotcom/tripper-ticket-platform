import type { ClientBase } from 'pg';
import type { SessionProof } from './context.js';

/**
 * Typed wrappers over the proof-bound SECURITY DEFINER functions of migration 0006. They are executable only by the
 * `app_auth` runtime role. Every post-login call carries the session proof (tenant, session id, raw secret) and
 * the request ids; the database re-validates the session and derives the acting user from it, so there is no
 * parameter that names "the user to act as". Calls must run in a `withTenant` transaction (the functions require the
 * tenant context) and the caller must COMMIT rather than throw after a negative outcome, because denials and
 * revocations are audited by the functions themselves.
 */

export interface CallMeta {
  readonly requestId: string;
  readonly correlationId: string;
  readonly leewaySeconds: number;
}

const proofArgs = (proof: SessionProof, m: CallMeta): unknown[] => [
  proof.tenantId,
  proof.sessionId,
  proof.reveal(),
  m.leewaySeconds,
  m.requestId,
  m.correlationId,
];

// ------------------------------------------------------------------------------------------- pre-session

export interface LoginCandidate {
  readonly userAccountId: string;
  readonly tenantId: string;
  readonly passwordHash: string;
}

export async function resolveLogin(
  db: ClientBase,
  emailNormalized: string,
  tenantSlug: string,
): Promise<LoginCandidate | undefined> {
  const { rows } = await db.query<{ user_account_id: string; tenant_id: string; password_hash: string }>(
    'SELECT user_account_id, tenant_id, password_hash FROM iam.auth_resolve_login($1, $2)',
    [emailNormalized, tenantSlug],
  );
  const r = rows.length === 1 ? rows[0] : undefined; // ambiguity (never expected) is treated as not found
  return r && { userAccountId: r.user_account_id, tenantId: r.tenant_id, passwordHash: r.password_hash };
}

export async function recordLoginFailure(
  db: ClientBase,
  p: { userId: string; tenantId: string; reason: string; count: boolean; max: number; lockSeconds: number },
  meta: { requestId: string; correlationId: string },
): Promise<void> {
  await db.query('SELECT iam.auth_record_login_failure($1, $2, $3, $4, $5, $6, $7, $8)', [
    p.userId,
    p.tenantId,
    p.reason,
    p.count,
    p.max,
    p.lockSeconds,
    meta.requestId,
    meta.correlationId,
  ]);
}

export async function recordPlatformFailure(
  db: ClientBase,
  meta: { requestId: string; correlationId: string },
): Promise<void> {
  await db.query('SELECT iam.auth_record_platform_failure($1, $2)', [meta.requestId, meta.correlationId]);
}

export interface IssuedRow {
  readonly outcome: 'AUTHENTICATED' | 'MFA_REQUIRED' | 'MFA_ENROLLMENT_REQUIRED' | 'DENIED';
  readonly sessionId?: string;
  readonly secret?: Buffer;
  readonly expiresAt?: Date;
}

export async function issueSession(
  db: ClientBase,
  p: {
    userId: string;
    entityId?: string;
    idle: number;
    absolute: number;
    pending: number;
    /** The exact stored hash the password was verified against; the database refuses to issue if it changed. */
    verifiedHash: string;
    /** Optional re-hash, applied atomically only while the stored hash still equals `verifiedHash`. */
    newHash?: string;
  },
  meta: { requestId: string; correlationId: string },
): Promise<IssuedRow> {
  const { rows } = await db.query<{
    outcome: IssuedRow['outcome'];
    session_id: string | null;
    secret: Buffer | null;
    expires_at: Date | null;
  }>('SELECT * FROM iam.auth_session_issue($1, $2, $3, $4, $5, $6, $7, $8, $9)', [
    p.userId,
    p.entityId ?? null,
    p.idle,
    p.absolute,
    p.pending,
    p.verifiedHash,
    p.newHash ?? null,
    meta.requestId,
    meta.correlationId,
  ]);
  const r = rows[0];
  if (!r) throw new Error('session issue returned nothing');
  return {
    outcome: r.outcome,
    ...(r.session_id ? { sessionId: r.session_id } : {}),
    ...(r.secret ? { secret: r.secret } : {}),
    ...(r.expires_at ? { expiresAt: r.expires_at } : {}),
  };
}

// ----------------------------------------------------------------------------------------------- sessions

export interface AuthenticatedRow {
  readonly outcome: 'OK' | 'UNKNOWN' | 'REVOKED' | 'EXPIRED' | 'REUSE';
  readonly sessionId?: string;
  readonly userAccountId?: string;
  readonly membershipId?: string;
  readonly businessEntityId?: string;
  readonly assurance?: 'PASSWORD' | 'MFA';
  readonly mfaRequired?: boolean;
  readonly mfaEnrollmentRequired?: boolean;
  readonly rotationDue?: boolean;
  readonly expiresAt?: Date;
}

export async function authenticateSession(
  db: ClientBase,
  p: { tenantId: string; sessionId: string; secret: Buffer },
  policy: { leewaySeconds: number; idleSeconds: number; rotationSeconds: number },
  meta: { requestId: string; correlationId: string },
): Promise<AuthenticatedRow> {
  const { rows } = await db.query<{
    outcome: AuthenticatedRow['outcome'];
    session_id: string | null;
    user_account_id: string | null;
    membership_id: string | null;
    business_entity_id: string | null;
    assurance: 'PASSWORD' | 'MFA' | null;
    mfa_required: boolean | null;
    mfa_enrollment_required: boolean | null;
    rotation_due: boolean | null;
    expires_at: Date | null;
  }>('SELECT * FROM iam.auth_session_authenticate($1, $2, $3, $4, $5, $6, $7, $8)', [
    p.tenantId,
    p.sessionId,
    p.secret,
    policy.leewaySeconds,
    policy.idleSeconds,
    policy.rotationSeconds,
    meta.requestId,
    meta.correlationId,
  ]);
  const r = rows[0];
  if (!r) throw new Error('session authenticate returned nothing');
  return {
    outcome: r.outcome,
    ...(r.session_id ? { sessionId: r.session_id } : {}),
    ...(r.user_account_id ? { userAccountId: r.user_account_id } : {}),
    ...(r.membership_id ? { membershipId: r.membership_id } : {}),
    ...(r.business_entity_id ? { businessEntityId: r.business_entity_id } : {}),
    ...(r.assurance ? { assurance: r.assurance } : {}),
    ...(r.mfa_required === null ? {} : { mfaRequired: r.mfa_required }),
    ...(r.mfa_enrollment_required === null ? {} : { mfaEnrollmentRequired: r.mfa_enrollment_required }),
    ...(r.rotation_due === null ? {} : { rotationDue: r.rotation_due }),
    ...(r.expires_at ? { expiresAt: r.expires_at } : {}),
  };
}

export interface SecretRow {
  readonly outcome: string;
  readonly secret?: Buffer;
  readonly expiresAt?: Date;
}

const secretRow = (
  r: { outcome: string; secret: Buffer | null; expires_at: Date | null } | undefined,
): SecretRow => {
  if (!r) throw new Error('function returned nothing');
  return {
    outcome: r.outcome,
    ...(r.secret ? { secret: r.secret } : {}),
    ...(r.expires_at ? { expiresAt: r.expires_at } : {}),
  };
};
type SecretDbRow = { outcome: string; secret: Buffer | null; expires_at: Date | null };

export async function rotateSession(db: ClientBase, proof: SessionProof, m: CallMeta): Promise<SecretRow> {
  const { rows } = await db.query<SecretDbRow>(
    'SELECT * FROM iam.auth_session_rotate($1,$2,$3,$4,$5,$6)',
    proofArgs(proof, m),
  );
  return secretRow(rows[0]);
}

export async function logoutSession(db: ClientBase, proof: SessionProof, m: CallMeta): Promise<boolean> {
  const { rows } = await db.query<{ ok: boolean }>(
    'SELECT iam.auth_session_logout($1,$2,$3,$4,$5,$6) AS ok',
    proofArgs(proof, m),
  );
  return rows[0]?.ok === true;
}

export async function revokeSessionById(
  db: ClientBase,
  proof: SessionProof,
  m: CallMeta,
  targetSessionId: string,
  entityId: string | undefined,
): Promise<string> {
  const { rows } = await db.query<{ r: string }>(
    'SELECT iam.auth_session_revoke($1,$2,$3,$4,$5,$6,$7,$8) AS r',
    [...proofArgs(proof, m), targetSessionId, entityId ?? null],
  );
  return rows[0]?.r ?? 'DENIED';
}

export async function revokeUserSessions(
  db: ClientBase,
  proof: SessionProof,
  m: CallMeta,
  targetUserId: string,
  entityId: string | undefined,
): Promise<number> {
  const { rows } = await db.query<{ n: number }>(
    'SELECT iam.auth_sessions_revoke_user($1,$2,$3,$4,$5,$6,$7,$8) AS n',
    [...proofArgs(proof, m), targetUserId, entityId ?? null],
  );
  return rows[0]?.n ?? -1;
}

// ---------------------------------------------------------------------------------------------- credentials

export async function getCredential(
  db: ClientBase,
  proof: SessionProof,
  m: CallMeta,
): Promise<{ passwordHash: string; locked: boolean } | undefined> {
  const { rows } = await db.query<{ password_hash: string; locked: boolean }>(
    'SELECT * FROM iam.auth_credential_get($1,$2,$3,$4,$5,$6)',
    proofArgs(proof, m),
  );
  const r = rows[0];
  return r && { passwordHash: r.password_hash, locked: r.locked };
}

export async function changePassword(
  db: ClientBase,
  proof: SessionProof,
  m: CallMeta,
  oldHash: string,
  newHash: string,
): Promise<string> {
  const { rows } = await db.query<{ r: string }>(
    'SELECT iam.auth_password_change($1,$2,$3,$4,$5,$6,$7,$8) AS r',
    [...proofArgs(proof, m), oldHash, newHash],
  );
  return rows[0]?.r ?? 'DENIED';
}

export async function passwordFailure(
  db: ClientBase,
  proof: SessionProof,
  m: CallMeta,
  max: number,
  lockSeconds: number,
): Promise<void> {
  await db.query('SELECT iam.auth_password_failure($1,$2,$3,$4,$5,$6,$7,$8)', [
    ...proofArgs(proof, m),
    max,
    lockSeconds,
  ]);
}

export async function adminSetPassword(
  db: ClientBase,
  proof: SessionProof,
  m: CallMeta,
  targetUserId: string,
  entityId: string | undefined,
  hash: string,
): Promise<string> {
  const { rows } = await db.query<{ r: string }>(
    'SELECT iam.auth_admin_set_password($1,$2,$3,$4,$5,$6,$7,$8,$9) AS r',
    [...proofArgs(proof, m), targetUserId, entityId ?? null, hash],
  );
  return rows[0]?.r ?? 'DENIED';
}

export async function adminResetMfa(
  db: ClientBase,
  proof: SessionProof,
  m: CallMeta,
  targetUserId: string,
  entityId: string | undefined,
): Promise<string> {
  const { rows } = await db.query<{ r: string }>(
    'SELECT iam.auth_admin_reset_mfa($1,$2,$3,$4,$5,$6,$7,$8) AS r',
    [...proofArgs(proof, m), targetUserId, entityId ?? null],
  );
  return rows[0]?.r ?? 'DENIED';
}

// -------------------------------------------------------------------------------------------------- TOTP

export interface StoredFactor {
  readonly factorId: string;
  readonly ciphertext: Buffer;
  readonly keyId: string;
  readonly locked: boolean;
}

export async function totpFactorGet(
  db: ClientBase,
  proof: SessionProof,
  m: CallMeta,
  status: 'PENDING' | 'ACTIVE',
): Promise<StoredFactor | undefined> {
  const { rows } = await db.query<{
    factor_id: string;
    secret_ciphertext: Buffer;
    key_id: string;
    locked: boolean;
  }>('SELECT * FROM iam.auth_totp_factor_get($1,$2,$3,$4,$5,$6,$7)', [...proofArgs(proof, m), status]);
  const r = rows[0];
  return r && { factorId: r.factor_id, ciphertext: r.secret_ciphertext, keyId: r.key_id, locked: r.locked };
}

export async function totpBegin(
  db: ClientBase,
  proof: SessionProof,
  m: CallMeta,
  factorId: string,
  ciphertext: Buffer,
  keyId: string,
): Promise<string> {
  const { rows } = await db.query<{ r: string }>(
    'SELECT iam.auth_totp_begin($1,$2,$3,$4,$5,$6,$7,$8,$9) AS r',
    [...proofArgs(proof, m), factorId, ciphertext, keyId],
  );
  return rows[0]?.r ?? 'DENIED';
}

export async function mfaFailure(
  db: ClientBase,
  proof: SessionProof,
  m: CallMeta,
  method: 'totp' | 'recovery_code',
  enrollment: boolean,
  max: number,
  lockSeconds: number,
): Promise<void> {
  await db.query('SELECT iam.auth_mfa_failure($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)', [
    ...proofArgs(proof, m),
    method,
    enrollment,
    max,
    lockSeconds,
  ]);
}

export async function totpConfirm(
  db: ClientBase,
  proof: SessionProof,
  m: CallMeta,
  factorId: string,
  step: number,
  recoveryHashes: readonly Buffer[],
  idle: number,
  absolute: number,
): Promise<SecretRow> {
  const { rows } = await db.query<SecretDbRow>(
    'SELECT * FROM iam.auth_totp_confirm($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',
    [...proofArgs(proof, m), factorId, step, recoveryHashes, idle, absolute],
  );
  return secretRow(rows[0]);
}

export async function mfaCompleteTotp(
  db: ClientBase,
  proof: SessionProof,
  m: CallMeta,
  factorId: string,
  step: number,
  idle: number,
  absolute: number,
): Promise<SecretRow> {
  const { rows } = await db.query<SecretDbRow>(
    'SELECT * FROM iam.auth_mfa_complete_totp($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
    [...proofArgs(proof, m), factorId, step, idle, absolute],
  );
  return secretRow(rows[0]);
}

export async function mfaCompleteRecovery(
  db: ClientBase,
  proof: SessionProof,
  m: CallMeta,
  codeHash: Buffer,
  idle: number,
  absolute: number,
): Promise<SecretRow> {
  const { rows } = await db.query<SecretDbRow>(
    'SELECT * FROM iam.auth_mfa_complete_recovery($1,$2,$3,$4,$5,$6,$7,$8,$9)',
    [...proofArgs(proof, m), codeHash, idle, absolute],
  );
  return secretRow(rows[0]);
}

export async function recoveryRegenerate(
  db: ClientBase,
  proof: SessionProof,
  m: CallMeta,
  factorId: string,
  step: number,
  hashes: readonly Buffer[],
): Promise<string> {
  const { rows } = await db.query<{ r: string }>(
    'SELECT iam.auth_recovery_regenerate($1,$2,$3,$4,$5,$6,$7,$8,$9) AS r',
    [...proofArgs(proof, m), factorId, step, hashes],
  );
  return rows[0]?.r ?? 'DENIED';
}

export async function totpRevokeSelf(
  db: ClientBase,
  proof: SessionProof,
  m: CallMeta,
  factorId: string,
  step: number,
): Promise<string> {
  const { rows } = await db.query<{ r: string }>(
    'SELECT iam.auth_totp_revoke_self($1,$2,$3,$4,$5,$6,$7,$8) AS r',
    [...proofArgs(proof, m), factorId, step],
  );
  return rows[0]?.r ?? 'DENIED';
}
