import type { ClientBase } from 'pg';

/**
 * Typed wrappers over the pinned SECURITY DEFINER functions of migration 0005. The global credential tables have no
 * runtime grants; this is the only way the application reaches them. All but `resolveLogin`,
 * `recordLoginOutcome` and platform audit require the caller's transaction to carry the tenant context and the
 * identity to be a member of that tenant.
 */

export interface LoginCandidate {
  readonly userAccountId: string;
  readonly tenantId: string;
  readonly passwordHash: string;
  readonly userStatus: string;
  readonly tenantStatus: string;
  readonly locked: boolean;
}

export async function resolveLogin(
  db: ClientBase,
  emailNormalized: string,
  tenantSlug: string,
): Promise<LoginCandidate | undefined> {
  const { rows } = await db.query<{
    user_account_id: string;
    tenant_id: string;
    password_hash: string;
    user_status: string;
    tenant_status: string;
    locked: boolean;
  }>('SELECT * FROM iam.auth_resolve_login($1, $2)', [emailNormalized, tenantSlug]);
  const r = rows.length === 1 ? rows[0] : undefined; // ambiguity (never expected) is treated as not found
  return (
    r && {
      userAccountId: r.user_account_id,
      tenantId: r.tenant_id,
      passwordHash: r.password_hash,
      userStatus: r.user_status,
      tenantStatus: r.tenant_status,
      locked: r.locked,
    }
  );
}

export async function recordLoginOutcome(
  db: ClientBase,
  userId: string,
  success: boolean,
  maxFailures: number,
  lockSeconds: number,
): Promise<void> {
  await db.query('SELECT iam.auth_record_login_outcome($1, $2, $3, $4)', [
    userId,
    success,
    maxFailures,
    lockSeconds,
  ]);
}

export interface UserState {
  readonly userStatus: string;
  readonly sessionsValidAfter: Date;
  readonly tenantStatus: string;
}

export async function userState(db: ClientBase, userId: string): Promise<UserState | undefined> {
  const { rows } = await db.query<{ user_status: string; sessions_valid_after: Date; tenant_status: string }>(
    'SELECT * FROM iam.auth_user_state($1)',
    [userId],
  );
  const r = rows[0];
  return (
    r && {
      userStatus: r.user_status,
      sessionsValidAfter: r.sessions_valid_after,
      tenantStatus: r.tenant_status,
    }
  );
}

export async function getCredential(
  db: ClientBase,
  userId: string,
): Promise<{ passwordHash: string; locked: boolean } | undefined> {
  const { rows } = await db.query<{ password_hash: string; locked: boolean }>(
    'SELECT * FROM iam.auth_get_credential($1)',
    [userId],
  );
  const r = rows[0];
  return r && { passwordHash: r.password_hash, locked: r.locked };
}

export async function upgradePasswordHash(
  db: ClientBase,
  userId: string,
  oldHash: string,
  newHash: string,
): Promise<void> {
  await db.query('SELECT iam.auth_upgrade_password_hash($1, $2, $3)', [userId, oldHash, newHash]);
}

export async function setOwnPassword(db: ClientBase, userId: string, hash: string): Promise<void> {
  await db.query('SELECT iam.auth_set_own_password($1, $2)', [userId, hash]);
}

export async function adminSetPassword(db: ClientBase, targetUserId: string, hash: string): Promise<void> {
  await db.query('SELECT iam.auth_admin_set_password($1, $2)', [targetUserId, hash]);
}

export interface MfaState {
  readonly activeFactorId?: string;
  readonly pendingFactorId?: string;
  readonly recoveryCodesRemaining: number;
  readonly locked: boolean;
}

export async function mfaState(db: ClientBase, userId: string): Promise<MfaState> {
  const { rows } = await db.query<{
    active_factor_id: string | null;
    pending_factor_id: string | null;
    recovery_codes_remaining: number;
    mfa_locked: boolean;
  }>('SELECT * FROM iam.auth_mfa_state($1)', [userId]);
  const r = rows[0];
  if (!r) throw new Error('MFA state unavailable');
  return {
    ...(r.active_factor_id === null ? {} : { activeFactorId: r.active_factor_id }),
    ...(r.pending_factor_id === null ? {} : { pendingFactorId: r.pending_factor_id }),
    recoveryCodesRemaining: r.recovery_codes_remaining,
    locked: r.mfa_locked,
  };
}

export async function totpBegin(
  db: ClientBase,
  userId: string,
  factorId: string,
  ciphertext: Buffer,
  keyId: string,
): Promise<void> {
  await db.query('SELECT iam.auth_totp_begin($1, $2, $3, $4)', [userId, factorId, ciphertext, keyId]);
}

export interface StoredFactor {
  readonly factorId: string;
  readonly ciphertext: Buffer;
  readonly keyId: string;
}

export async function totpGet(
  db: ClientBase,
  userId: string,
  status: 'PENDING' | 'ACTIVE',
): Promise<StoredFactor | undefined> {
  const { rows } = await db.query<{ factor_id: string; secret_ciphertext: Buffer; key_id: string }>(
    'SELECT * FROM iam.auth_totp_get($1, $2)',
    [userId, status],
  );
  const r = rows[0];
  return r && { factorId: r.factor_id, ciphertext: r.secret_ciphertext, keyId: r.key_id };
}

export async function totpActivate(
  db: ClientBase,
  userId: string,
  factorId: string,
  step: number,
  recoveryHashes: readonly Buffer[],
): Promise<boolean> {
  const { rows } = await db.query<{ ok: boolean }>('SELECT iam.auth_totp_activate($1, $2, $3, $4) AS ok', [
    userId,
    factorId,
    step,
    recoveryHashes,
  ]);
  return rows[0]?.ok === true;
}

export async function totpConsumeStep(
  db: ClientBase,
  userId: string,
  factorId: string,
  step: number,
): Promise<boolean> {
  const { rows } = await db.query<{ ok: boolean }>('SELECT iam.auth_totp_consume_step($1, $2, $3) AS ok', [
    userId,
    factorId,
    step,
  ]);
  return rows[0]?.ok === true;
}

export async function recoveryConsume(db: ClientBase, userId: string, hash: Buffer): Promise<boolean> {
  const { rows } = await db.query<{ ok: boolean }>('SELECT iam.auth_recovery_consume($1, $2) AS ok', [
    userId,
    hash,
  ]);
  return rows[0]?.ok === true;
}

export async function recoveryReplace(
  db: ClientBase,
  userId: string,
  hashes: readonly Buffer[],
): Promise<boolean> {
  const { rows } = await db.query<{ ok: boolean }>('SELECT iam.auth_recovery_replace($1, $2) AS ok', [
    userId,
    hashes,
  ]);
  return rows[0]?.ok === true;
}

export async function mfaRecordOutcome(
  db: ClientBase,
  userId: string,
  success: boolean,
  maxFailures: number,
  lockSeconds: number,
): Promise<void> {
  await db.query('SELECT iam.auth_mfa_record_outcome($1, $2, $3, $4)', [
    userId,
    success,
    maxFailures,
    lockSeconds,
  ]);
}

export async function totpRevoke(db: ClientBase, userId: string, admin: boolean): Promise<boolean> {
  const { rows } = await db.query<{ ok: boolean }>('SELECT iam.auth_totp_revoke($1, $2) AS ok', [
    userId,
    admin,
  ]);
  return rows[0]?.ok === true;
}
