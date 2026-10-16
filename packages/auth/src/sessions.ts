import type { ClientBase } from 'pg';
import { newId } from '@travel-os/domain-kernel';
import { writeTenantAudit, type AuditActor } from './audit.js';
import type { AuthPolicy } from './config.js';
import type { Assurance, AuthContext, RequestMeta } from './context.js';
import { userState } from './identity-store.js';
import {
  formatSessionToken,
  hashSessionSecret,
  newSessionSecret,
  type ParsedSessionToken,
} from './session-token.js';

export type RevokeReason =
  | 'LOGOUT'
  | 'USER_REVOKED'
  | 'ADMIN_REVOKED'
  | 'REUSE_DETECTED'
  | 'PASSWORD_CHANGED'
  | 'MFA_CHANGED'
  | 'USER_DISABLED'
  | 'TENANT_INACTIVE'
  | 'MEMBERSHIP_INACTIVE'
  | 'SUPERSEDED';

export interface IssuedSession {
  readonly token: string;
  readonly sessionId: string;
  readonly expiresAt: Date;
}

interface SessionRow {
  id: string;
  tenant_id: string;
  user_account_id: string;
  membership_id: string | null;
  business_entity_id: string | null;
  status: 'ACTIVE' | 'REVOKED';
  assurance: Assurance;
  mfa_required: boolean;
  mfa_enrollment_required: boolean;
  created_at: Date;
  last_seen_at: Date;
  rotated_at: Date;
  idle_expires_at: Date;
  absolute_expires_at: Date;
  secret_id: string;
  secret_status: 'CURRENT' | 'RETIRED';
  secret_retired_at: Date | null;
  now: Date;
}

export const auditActor = (ctx: AuthContext): AuditActor => ({
  tenantId: ctx.tenantId,
  userAccountId: ctx.userAccountId,
  ...(ctx.membershipId === undefined ? {} : { membershipId: ctx.membershipId }),
  requestId: ctx.requestId,
  correlationId: ctx.correlationId,
});

export interface NewSession {
  readonly tenantId: string;
  readonly userAccountId: string;
  readonly membershipId?: string;
  readonly businessEntityId?: string;
  readonly assurance: Assurance;
  readonly mfaRequired: boolean;
  readonly mfaEnrollmentRequired: boolean;
  readonly requestId: string;
}

/** Issues a session and its first secret in the caller's tenant transaction. */
export async function insertSession(
  client: ClientBase,
  policy: AuthPolicy,
  s: NewSession,
): Promise<IssuedSession> {
  const id = newId();
  const secret = newSessionSecret();
  const pending = s.assurance === 'PASSWORD' && (s.mfaRequired || s.mfaEnrollmentRequired);
  const idleTtl = pending ? policy.mfaPendingTtlSeconds : policy.sessionIdleTtlSeconds;
  const absoluteTtl = pending ? policy.mfaPendingTtlSeconds : policy.sessionAbsoluteTtlSeconds;
  const { rows } = await client.query<{ idle_expires_at: Date }>(
    `WITH t AS (SELECT clock_timestamp() AS n)
     INSERT INTO iam.auth_session
       (tenant_id, id, user_account_id, membership_id, business_entity_id, status, assurance, mfa_required,
        mfa_enrollment_required, mfa_verified_at, created_at, last_seen_at, rotated_at, idle_expires_at,
        absolute_expires_at, created_request_id)
     SELECT $1, $2, $3, $4, $5, 'ACTIVE', $6, $7, $8,
            CASE WHEN $6 = 'MFA' THEN t.n END, t.n, t.n, t.n,
            t.n + make_interval(secs => $9::int), t.n + make_interval(secs => $10::int), $11
     FROM t
     RETURNING idle_expires_at`,
    [
      s.tenantId,
      id,
      s.userAccountId,
      s.membershipId ?? null,
      s.businessEntityId ?? null,
      s.assurance,
      s.mfaRequired,
      s.mfaEnrollmentRequired,
      idleTtl,
      absoluteTtl,
      s.requestId,
    ],
  );
  await client.query(
    `INSERT INTO iam.auth_session_secret (tenant_id, session_id, secret_hash, status) VALUES ($1, $2, $3, 'CURRENT')`,
    [s.tenantId, id, hashSessionSecret(secret)],
  );
  const expiresAt = rows[0]?.idle_expires_at;
  if (!expiresAt) throw new Error('session was not created');
  return { token: formatSessionToken(s.tenantId, id, secret), sessionId: id, expiresAt };
}

export type Validation =
  | {
      readonly ok: true;
      readonly ctx: AuthContext;
      readonly rotationDue: boolean;
      readonly expiresAt: Date;
      /** The presented secret is the current one (false inside the reuse leeway: it cannot rotate). */
      readonly secretIsCurrent: boolean;
      readonly secretId: string;
    }
  | { readonly ok: false; readonly error: 'unauthenticated' | 'session_expired'; readonly reason: string };

const fail = (
  reason: string,
  error: 'unauthenticated' | 'session_expired' = 'unauthenticated',
): Validation => ({
  ok: false,
  error,
  reason,
});

/**
 * Looks the token up under the tenant named in it (RLS: another tenant's session is invisible) and applies every
 * rule. Side effects that must survive a failed authentication (revocations and their audit rows) are written here;
 * the caller commits and only then reports the failure.
 */
export async function validateSession(
  client: ClientBase,
  policy: AuthPolicy,
  token: ParsedSessionToken,
  meta: RequestMeta,
  opts: { forUpdate: boolean },
): Promise<Validation> {
  const { rows } = await client.query<SessionRow>(
    `SELECT s.id, s.tenant_id, s.user_account_id, s.membership_id, s.business_entity_id, s.status, s.assurance,
            s.mfa_required, s.mfa_enrollment_required, s.created_at, s.last_seen_at, s.rotated_at,
            s.idle_expires_at, s.absolute_expires_at,
            sec.id AS secret_id, sec.status AS secret_status, sec.retired_at AS secret_retired_at,
            clock_timestamp() AS now
     FROM iam.auth_session s
     JOIN iam.auth_session_secret sec ON sec.tenant_id = s.tenant_id AND sec.session_id = s.id
     WHERE s.tenant_id = $1 AND s.id = $2 AND sec.secret_hash = $3
     ${opts.forUpdate ? 'FOR UPDATE OF s' : ''}`,
    [token.tenantId, token.sessionId, token.secretHash],
  );
  const row = rows[0];
  if (!row) return fail('unknown_session_or_secret');

  const ctx: AuthContext = {
    userAccountId: row.user_account_id,
    tenantId: row.tenant_id,
    sessionId: row.id,
    ...(row.membership_id === null || row.business_entity_id === null
      ? {}
      : { membershipId: row.membership_id, businessEntityId: row.business_entity_id }),
    requestId: meta.requestId,
    correlationId: meta.correlationId,
    assurance: row.assurance,
    mfaRequired: row.mfa_required,
    mfaEnrollmentRequired: row.mfa_enrollment_required,
  };

  // A retired secret: benign race inside the leeway, theft signal after it.
  let secretIsCurrent = true;
  if (row.secret_status === 'RETIRED') {
    const retiredAt = row.secret_retired_at ?? row.now;
    const age = (row.now.getTime() - retiredAt.getTime()) / 1000;
    if (row.status === 'ACTIVE' && age > policy.rotationReuseLeewaySeconds) {
      await revokeSession(client, ctx, row.id, 'REUSE_DETECTED', 'auth.session.reuse_detected');
      return fail('secret_reuse');
    }
    if (row.status !== 'ACTIVE' || age > policy.rotationReuseLeewaySeconds) return fail('revoked');
    secretIsCurrent = false;
  }

  if (row.status !== 'ACTIVE') return fail('revoked');
  if (row.now >= row.absolute_expires_at || row.now >= row.idle_expires_at)
    return fail('expired', 'session_expired');

  const state = await userState(client, row.user_account_id);
  if (!state) {
    await revokeSession(client, ctx, row.id, 'MEMBERSHIP_INACTIVE');
    return fail('membership_removed');
  }
  if (state.userStatus !== 'ACTIVE') {
    await revokeSession(client, ctx, row.id, 'USER_DISABLED');
    return fail('user_disabled');
  }
  if (state.tenantStatus !== 'ACTIVE') {
    await revokeSession(client, ctx, row.id, 'TENANT_INACTIVE');
    return fail('tenant_inactive');
  }
  if (row.created_at < state.sessionsValidAfter) {
    await revokeSession(client, ctx, row.id, 'SUPERSEDED');
    return fail('sessions_invalidated');
  }
  if (row.membership_id !== null) {
    const m = await client.query<{ ok: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM iam.entity_membership m
         JOIN tenancy.business_entity be ON be.tenant_id = m.tenant_id AND be.id = m.business_entity_id
         WHERE m.tenant_id = $1 AND m.id = $2 AND m.user_account_id = $3 AND m.status = 'ACTIVE'
           AND be.status = 'ACTIVE') AS ok`,
      [row.tenant_id, row.membership_id, row.user_account_id],
    );
    if (m.rows[0]?.ok !== true) {
      await revokeSession(client, ctx, row.id, 'MEMBERSHIP_INACTIVE');
      return fail('membership_inactive');
    }
  }

  const pending = row.assurance === 'PASSWORD' && (row.mfa_required || row.mfa_enrollment_required);
  let expiresAt = row.idle_expires_at;
  if (!pending && secretIsCurrent && (row.now.getTime() - row.last_seen_at.getTime()) / 1000 > 60) {
    const upd = await client.query<{ idle_expires_at: Date }>(
      `UPDATE iam.auth_session
       SET last_seen_at = clock_timestamp(),
           idle_expires_at = least(clock_timestamp() + make_interval(secs => $3::int), absolute_expires_at)
       WHERE tenant_id = $1 AND id = $2 AND status = 'ACTIVE'
       RETURNING idle_expires_at`,
      [row.tenant_id, row.id, policy.sessionIdleTtlSeconds],
    );
    expiresAt = upd.rows[0]?.idle_expires_at ?? expiresAt;
  }
  const rotationDue =
    !pending &&
    secretIsCurrent &&
    (row.now.getTime() - row.rotated_at.getTime()) / 1000 > policy.sessionRotationIntervalSeconds;
  return { ok: true, ctx, rotationDue, expiresAt, secretIsCurrent, secretId: row.secret_id };
}

/** Retires the current secret and issues a new one. Caller holds the session row lock (validate with forUpdate). */
export async function rotateSecret(
  client: ClientBase,
  tenantId: string,
  sessionId: string,
): Promise<{ token: string }> {
  const retired = await client.query(
    `UPDATE iam.auth_session_secret SET status = 'RETIRED', retired_at = clock_timestamp()
     WHERE tenant_id = $1 AND session_id = $2 AND status = 'CURRENT'`,
    [tenantId, sessionId],
  );
  if (retired.rowCount !== 1) throw new Error('session has no current secret to rotate');
  const secret = newSessionSecret();
  await client.query(
    `INSERT INTO iam.auth_session_secret (tenant_id, session_id, secret_hash, status) VALUES ($1, $2, $3, 'CURRENT')`,
    [tenantId, sessionId, hashSessionSecret(secret)],
  );
  await client.query(
    `UPDATE iam.auth_session SET rotated_at = clock_timestamp() WHERE tenant_id = $1 AND id = $2`,
    [tenantId, sessionId],
  );
  return { token: formatSessionToken(tenantId, sessionId, secret) };
}

/** Revokes one ACTIVE session of the context's tenant and audits it. Returns false when nothing was active. */
export async function revokeSession(
  client: ClientBase,
  ctx: AuthContext,
  sessionId: string,
  reason: RevokeReason,
  action = 'auth.session.revoked',
  targetUserAccountId?: string,
): Promise<boolean> {
  const { rowCount } = await client.query(
    `UPDATE iam.auth_session
     SET status = 'REVOKED', revoked_at = clock_timestamp(), revoked_reason = $3
     WHERE tenant_id = $1 AND id = $2 AND status = 'ACTIVE'`,
    [ctx.tenantId, sessionId, reason],
  );
  if (rowCount !== 1) return false;
  await writeTenantAudit(
    client,
    auditActor(ctx),
    action,
    { type: 'iam.auth_session', id: sessionId },
    {
      reason,
      target_session_id: sessionId,
      ...(targetUserAccountId === undefined ? {} : { target_user_account_id: targetUserAccountId }),
    },
  );
  return true;
}

/** Revokes every ACTIVE session of a user in the context's tenant (RLS-bound); returns how many. */
export async function revokeUserSessions(
  client: ClientBase,
  ctx: AuthContext,
  targetUserId: string,
  reason: RevokeReason,
  exceptSessionId?: string,
): Promise<number> {
  const { rows } = await client.query<{ id: string }>(
    `UPDATE iam.auth_session
     SET status = 'REVOKED', revoked_at = clock_timestamp(), revoked_reason = $3
     WHERE tenant_id = $1 AND user_account_id = $2 AND status = 'ACTIVE' AND ($4::uuid IS NULL OR id <> $4::uuid)
     RETURNING id`,
    [ctx.tenantId, targetUserId, reason, exceptSessionId ?? null],
  );
  if (rows.length > 0)
    await writeTenantAudit(
      client,
      auditActor(ctx),
      'auth.session.revoked',
      { type: 'iam.entity_membership' },
      { reason, target_user_account_id: targetUserId, revoked_sessions: rows.length },
    );
  return rows.length;
}
