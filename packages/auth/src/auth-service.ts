import { randomBytes } from 'node:crypto';
import type { ClientBase, Pool } from 'pg';
import { newId } from '@travel-os/domain-kernel';
import { writePlatformAudit, writeTenantAudit } from './audit.js';
import { assertAuthPolicy, assertKeyRing, type AuthPolicy, type SecretKeyRing } from './config.js';
import { inTenant, isCompleteContext, tenantScope, type AuthContext, type RequestMeta } from './context.js';
import { authorizeWithin, isPrivilegedUser, type Decision, type ResourceRef } from './authorization.js';
import {
  ForbiddenError,
  InvalidCredentialsError,
  InvalidRequestError,
  SessionExpiredError,
  StepUpRequiredError,
  UnauthenticatedError,
} from './errors.js';
import * as store from './identity-store.js';
import {
  assertAcceptablePassword,
  createPasswordHasher,
  isPlausiblePasswordInput,
  type PasswordHasher,
} from './password.js';
import { generateRecoveryCodes, hashRecoveryCode, normalizeRecoveryCode } from './recovery-codes.js';
import { openTotpSecret, sealTotpSecret } from './secret-box.js';
import { parseSessionToken } from './session-token.js';
import {
  auditActor,
  insertSession,
  revokeSession,
  revokeUserSessions,
  rotateSecret,
  validateSession,
  type IssuedSession,
} from './sessions.js';
import { base32Encode, otpauthUri, verifyTotp } from './totp.js';

export type LoginStatus = 'AUTHENTICATED' | 'MFA_REQUIRED' | 'MFA_ENROLLMENT_REQUIRED';

export interface LoginInput {
  readonly email: string;
  readonly password: string;
  readonly tenantSlug: string;
  /** Optional: pick one entity when the identity holds several active STAFF memberships in the tenant. */
  readonly businessEntityId?: string;
}

export interface LoginResult extends IssuedSession {
  readonly status: LoginStatus;
}

export interface AuthenticationResult {
  readonly ctx: AuthContext;
  readonly rotationDue: boolean;
  readonly expiresAt: Date;
}

export interface TotpEnrollment {
  readonly factorId: string;
  /** Shown once to the user; never logged or audited. */
  readonly secretBase32: string;
  readonly otpauthUri: string;
}

export type MfaProof = { readonly totp: string } | { readonly recoveryCode: string };

export interface AuthServiceDeps {
  readonly pool: Pool;
  readonly policy: AuthPolicy;
  readonly keyRing: SecretKeyRing;
  readonly hasher?: PasswordHasher;
  /** Injectable clock for the TOTP window (database timestamps always come from the database). */
  readonly nowMs?: () => number;
}

const SLUG = /^[a-z0-9][a-z0-9-]{1,62}$/;
const EMAIL_MAX = 320;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

type Outcome<T> = { kind: 'ok'; value: T } | { kind: 'fail'; error: Error };
const ok = <T>(value: T): Outcome<T> => ({ kind: 'ok', value });
const failWith = (error: Error): Outcome<never> => ({ kind: 'fail', error });
function unwrap<T>(o: Outcome<T>): T {
  if (o.kind === 'fail') throw o.error;
  return o.value;
}

export class AuthService {
  private readonly pool: Pool;
  private readonly policy: AuthPolicy;
  private readonly keyRing: SecretKeyRing;
  private readonly hasher: PasswordHasher;
  private readonly nowMs: () => number;

  constructor(deps: AuthServiceDeps) {
    assertAuthPolicy(deps.policy);
    assertKeyRing(deps.keyRing);
    this.pool = deps.pool;
    this.policy = deps.policy;
    this.keyRing = deps.keyRing;
    this.hasher = deps.hasher ?? createPasswordHasher(deps.policy.argon2);
    this.nowMs = deps.nowMs ?? Date.now;
  }

  // ------------------------------------------------------------------------------------------------ login

  /**
   * Password login. Every failure — unknown account, unknown tenant, non-member, wrong password, disabled user,
   * suspended tenant, locked account, no active membership — raises the same `InvalidCredentialsError` after the same
   * password-hash work, so the response does not reveal which of them applied.
   */
  async login(input: LoginInput, meta: RequestMeta): Promise<LoginResult> {
    const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
    const slug = typeof input.tenantSlug === 'string' ? input.tenantSlug : '';
    const wellFormed =
      email.length > 0 &&
      email.length <= EMAIL_MAX &&
      SLUG.test(slug) &&
      isPlausiblePasswordInput(input.password) &&
      (input.businessEntityId === undefined || UUID_RE.test(input.businessEntityId));

    const candidate = wellFormed ? await this.resolve(email, slug) : undefined;
    const passwordOk = await this.hasher.verify(candidate?.passwordHash, wellFormed ? input.password : '');

    if (!candidate || !wellFormed) {
      await this.platformFailure(meta, 'unknown_principal');
      throw new InvalidCredentialsError();
    }
    if (!passwordOk) {
      await this.pool.connect().then(async (c) => {
        try {
          await store.recordLoginOutcome(
            c,
            candidate.userAccountId,
            false,
            this.policy.loginMaxFailures,
            this.policy.loginLockSeconds,
          );
        } finally {
          c.release();
        }
      });
      await this.tenantFailure(candidate.tenantId, candidate.userAccountId, meta, 'invalid_credentials');
      throw new InvalidCredentialsError();
    }
    if (candidate.locked || candidate.userStatus !== 'ACTIVE' || candidate.tenantStatus !== 'ACTIVE') {
      const reason = candidate.locked
        ? 'account_locked'
        : candidate.userStatus !== 'ACTIVE'
          ? 'user_disabled'
          : 'tenant_inactive';
      await this.tenantFailure(candidate.tenantId, candidate.userAccountId, meta, reason);
      throw new InvalidCredentialsError();
    }

    const upgraded = this.hasher.needsRehash(candidate.passwordHash)
      ? await this.hasher.hash(input.password)
      : undefined;

    const outcome = await inTenant(
      this.pool,
      { tenantId: candidate.tenantId, requestId: meta.requestId },
      async (c) => {
        const actor = {
          tenantId: candidate.tenantId,
          userAccountId: candidate.userAccountId,
          requestId: meta.requestId,
          correlationId: meta.correlationId,
        };
        const memberships = await c.query<{ id: string; business_entity_id: string }>(
          `SELECT m.id, m.business_entity_id
         FROM iam.entity_membership m
         JOIN tenancy.business_entity be ON be.tenant_id = m.tenant_id AND be.id = m.business_entity_id
         WHERE m.tenant_id = $1 AND m.user_account_id = $2 AND m.status = 'ACTIVE' AND m.kind = 'STAFF'
           AND be.status = 'ACTIVE' AND ($3::uuid IS NULL OR m.business_entity_id = $3::uuid)
         ORDER BY m.id`,
          [candidate.tenantId, candidate.userAccountId, input.businessEntityId ?? null],
        );
        if (memberships.rows.length === 0) {
          await writeTenantAudit(
            c,
            actor,
            'auth.login.failed',
            { type: 'iam.user_account', id: candidate.userAccountId },
            {
              reason: 'no_active_membership',
            },
          );
          return failWith(new InvalidCredentialsError());
        }
        await store.recordLoginOutcome(
          c,
          candidate.userAccountId,
          true,
          this.policy.loginMaxFailures,
          this.policy.loginLockSeconds,
        );
        if (upgraded !== undefined)
          await store.upgradePasswordHash(c, candidate.userAccountId, candidate.passwordHash, upgraded);

        const bound = memberships.rows.length === 1 ? memberships.rows[0] : undefined;
        const privileged = await isPrivilegedUser(c, candidate.tenantId, candidate.userAccountId);
        const mfa = await store.mfaState(c, candidate.userAccountId);
        const mfaRequired = privileged || mfa.activeFactorId !== undefined;
        const enrollmentRequired = mfaRequired && mfa.activeFactorId === undefined;
        const issued = await insertSession(c, this.policy, {
          tenantId: candidate.tenantId,
          userAccountId: candidate.userAccountId,
          ...(bound ? { membershipId: bound.id, businessEntityId: bound.business_entity_id } : {}),
          assurance: 'PASSWORD',
          mfaRequired,
          mfaEnrollmentRequired: enrollmentRequired,
          requestId: meta.requestId,
        });
        const status: LoginStatus = enrollmentRequired
          ? 'MFA_ENROLLMENT_REQUIRED'
          : mfaRequired
            ? 'MFA_REQUIRED'
            : 'AUTHENTICATED';
        await writeTenantAudit(
          c,
          { ...actor, ...(bound ? { membershipId: bound.id } : {}) },
          status === 'AUTHENTICATED'
            ? 'auth.login.succeeded'
            : status === 'MFA_REQUIRED'
              ? 'auth.login.mfa_required'
              : 'auth.login.mfa_enrollment_required',
          { type: 'iam.auth_session', id: issued.sessionId },
          { method: 'password', session_id: issued.sessionId, privileged },
        );
        return ok<LoginResult>({ ...issued, status });
      },
    );
    return unwrap(outcome);
  }

  private async resolve(email: string, slug: string): Promise<store.LoginCandidate | undefined> {
    const c = await this.pool.connect();
    try {
      return await store.resolveLogin(c, email, slug);
    } finally {
      c.release();
    }
  }

  private async platformFailure(meta: RequestMeta, reason: string): Promise<void> {
    const c = await this.pool.connect();
    try {
      await writePlatformAudit(c, meta, 'auth.login.failed', { type: 'auth.login' }, { reason });
    } finally {
      c.release();
    }
  }

  private async tenantFailure(
    tenantId: string,
    userId: string,
    meta: RequestMeta,
    reason: string,
  ): Promise<void> {
    await inTenant(this.pool, { tenantId, requestId: meta.requestId }, (c) =>
      writeTenantAudit(
        c,
        { tenantId, userAccountId: userId, requestId: meta.requestId, correlationId: meta.correlationId },
        'auth.login.failed',
        { type: 'iam.user_account', id: userId },
        { reason },
      ),
    );
  }

  // ----------------------------------------------------------------------------------------- authentication

  /** Verifies a presented session token and returns the authenticated request context (never from client tenancy). */
  async authenticate(token: unknown, meta: RequestMeta): Promise<AuthenticationResult> {
    const parsed = parseSessionToken(token);
    if (!parsed) throw new UnauthenticatedError();
    const v = await inTenant(this.pool, { tenantId: parsed.tenantId, requestId: meta.requestId }, (c) =>
      validateSession(c, this.policy, parsed, meta, { forUpdate: false }),
    );
    if (!v.ok) throw v.error === 'session_expired' ? new SessionExpiredError() : new UnauthenticatedError();
    return { ctx: v.ctx, rotationDue: v.rotationDue, expiresAt: v.expiresAt };
  }

  /** Rotates the session secret. The presented token must be the current one; the old one is retired (reuse detection). */
  async rotate(token: unknown, meta: RequestMeta): Promise<IssuedSession> {
    const parsed = parseSessionToken(token);
    if (!parsed) throw new UnauthenticatedError();
    const outcome = await inTenant(
      this.pool,
      { tenantId: parsed.tenantId, requestId: meta.requestId },
      async (c) => {
        const v = await validateSession(c, this.policy, parsed, meta, { forUpdate: true });
        if (!v.ok)
          return failWith(
            v.error === 'session_expired' ? new SessionExpiredError() : new UnauthenticatedError(),
          );
        if (!v.secretIsCurrent) return failWith(new UnauthenticatedError());
        const next = await rotateSecret(c, v.ctx.tenantId, v.ctx.sessionId);
        await writeTenantAudit(
          c,
          auditActor(v.ctx),
          'auth.session.rotated',
          { type: 'iam.auth_session', id: v.ctx.sessionId },
          {
            session_id: v.ctx.sessionId,
          },
        );
        return ok<IssuedSession>({ token: next.token, sessionId: v.ctx.sessionId, expiresAt: v.expiresAt });
      },
    );
    return unwrap(outcome);
  }

  // ------------------------------------------------------------------------------------------- revocation

  async logout(ctx: AuthContext): Promise<void> {
    this.requireContext(ctx);
    await inTenant(this.pool, tenantScope(ctx), (c) =>
      revokeSession(c, ctx, ctx.sessionId, 'LOGOUT', 'auth.logout'),
    );
  }

  /** Own sessions freely; another user's session needs `iam.sessions.manage` in this tenant. */
  async revokeSessionById(ctx: AuthContext, sessionId: string, resource: ResourceRef = {}): Promise<boolean> {
    this.requireContext(ctx);
    this.assertFullyAuthenticated(ctx);
    if (!UUID_RE.test(sessionId)) throw new InvalidRequestError('invalid session id');
    const outcome = await inTenant(this.pool, tenantScope(ctx), async (c) => {
      const row = await c.query<{ user_account_id: string }>(
        `SELECT user_account_id FROM iam.auth_session WHERE tenant_id = $1 AND id = $2`,
        [ctx.tenantId, sessionId],
      );
      const owner = row.rows[0]?.user_account_id;
      if (owner === undefined) return ok(false);
      let reason: 'USER_REVOKED' | 'ADMIN_REVOKED' = 'USER_REVOKED';
      if (owner !== ctx.userAccountId) {
        const d = await authorizeWithin(c, ctx, 'iam.sessions.manage', resource);
        if (!d.allowed) return failWith(this.denialError(d));
        reason = 'ADMIN_REVOKED';
      }
      return ok(await revokeSession(c, ctx, sessionId, reason, 'auth.session.revoked', owner));
    });
    return unwrap(outcome);
  }

  /** Revokes every session of a user in this tenant (self, or others with `iam.sessions.manage`). */
  async revokeAllSessionsOf(
    ctx: AuthContext,
    targetUserId: string,
    resource: ResourceRef = {},
  ): Promise<number> {
    this.requireContext(ctx);
    this.assertFullyAuthenticated(ctx);
    if (!UUID_RE.test(targetUserId)) throw new InvalidRequestError('invalid user id');
    const outcome = await inTenant(this.pool, tenantScope(ctx), async (c) => {
      let reason: 'USER_REVOKED' | 'ADMIN_REVOKED' = 'USER_REVOKED';
      if (targetUserId !== ctx.userAccountId) {
        const d = await authorizeWithin(c, ctx, 'iam.sessions.manage', resource);
        if (!d.allowed) return failWith(this.denialError(d));
        reason = 'ADMIN_REVOKED';
      }
      return ok(await revokeUserSessions(c, ctx, targetUserId, reason));
    });
    return unwrap(outcome);
  }

  // ------------------------------------------------------------------------------------------- password

  /** Verifies the current password, sets the new one, voids every other session and issues a fresh session. */
  async changePassword(
    ctx: AuthContext,
    currentPassword: string,
    newPassword: string,
  ): Promise<IssuedSession> {
    this.requireContext(ctx);
    this.assertFullyAuthenticated(ctx);
    if (!isPlausiblePasswordInput(currentPassword) || typeof newPassword !== 'string')
      throw new InvalidRequestError('invalid password input');
    assertAcceptablePassword(newPassword, this.policy);

    const cred = await inTenant(this.pool, tenantScope(ctx), (c) =>
      store.getCredential(c, ctx.userAccountId),
    );
    const verified = await this.hasher.verify(cred?.passwordHash, currentPassword);
    if (!cred || cred.locked || !verified) {
      await this.recordPasswordFailure(ctx);
      throw new InvalidCredentialsError();
    }
    const newHash = await this.hasher.hash(newPassword);
    return inTenant(this.pool, tenantScope(ctx), async (c) => {
      await store.setOwnPassword(c, ctx.userAccountId, newHash);
      await revokeSession(c, ctx, ctx.sessionId, 'PASSWORD_CHANGED');
      const issued = await insertSession(c, this.policy, {
        tenantId: ctx.tenantId,
        userAccountId: ctx.userAccountId,
        ...(ctx.membershipId && ctx.businessEntityId
          ? { membershipId: ctx.membershipId, businessEntityId: ctx.businessEntityId }
          : {}),
        assurance: ctx.assurance,
        mfaRequired: ctx.mfaRequired,
        mfaEnrollmentRequired: false,
        requestId: ctx.requestId,
      });
      await writeTenantAudit(
        c,
        auditActor(ctx),
        'auth.password.changed',
        { type: 'iam.user_account', id: ctx.userAccountId },
        {
          session_id: issued.sessionId,
        },
      );
      return issued;
    });
  }

  /**
   * Administrative password reset of another member. Needs `iam.members.manage`, refuses identities that also belong to
   * another tenant (their credentials are not this tenant's to reset), voids the target's sessions.
   */
  async adminResetPassword(
    ctx: AuthContext,
    targetUserId: string,
    newPassword: string,
    resource: ResourceRef = {},
  ): Promise<void> {
    this.requireContext(ctx);
    this.assertFullyAuthenticated(ctx);
    if (!UUID_RE.test(targetUserId) || targetUserId === ctx.userAccountId || typeof newPassword !== 'string')
      throw new InvalidRequestError('invalid reset request');
    assertAcceptablePassword(newPassword, this.policy);
    const newHash = await this.hasher.hash(newPassword);
    const outcome = await inTenant(this.pool, tenantScope(ctx), async (c) => {
      const d = await authorizeWithin(c, ctx, 'iam.members.manage', resource);
      if (!d.allowed) return failWith(this.denialError(d));
      await store.adminSetPassword(c, targetUserId, newHash);
      await revokeUserSessions(c, ctx, targetUserId, 'PASSWORD_CHANGED');
      await writeTenantAudit(
        c,
        auditActor(ctx),
        'auth.password.reset',
        { type: 'iam.user_account', id: targetUserId },
        {
          target_user_account_id: targetUserId,
        },
      );
      return ok(undefined);
    }).catch(mapDefinerError);
    unwrap(outcome);
  }

  private async recordPasswordFailure(ctx: AuthContext): Promise<void> {
    // pre-tenant counter function; the audit row is tenant-bound
    const c = await this.pool.connect();
    try {
      await store.recordLoginOutcome(
        c,
        ctx.userAccountId,
        false,
        this.policy.loginMaxFailures,
        this.policy.loginLockSeconds,
      );
    } finally {
      c.release();
    }
    await inTenant(this.pool, tenantScope(ctx), (t) =>
      writeTenantAudit(
        t,
        auditActor(ctx),
        'auth.password.change_failed',
        { type: 'iam.user_account', id: ctx.userAccountId },
        {
          reason: 'invalid_credentials',
        },
      ),
    );
  }

  // ------------------------------------------------------------------------------------------------- MFA

  /** Starts TOTP enrollment: stores the encrypted pending secret and returns it once for the authenticator. */
  async beginTotpEnrollment(ctx: AuthContext, accountLabel?: string): Promise<TotpEnrollment> {
    this.requireContext(ctx);
    // A session that owes MFA for an existing factor must verify it first; enrollment is for users without one.
    if (ctx.mfaRequired && !ctx.mfaEnrollmentRequired && ctx.assurance !== 'MFA')
      throw new StepUpRequiredError();
    const secret = randomBytes(20);
    const factorId = newId();
    const { ciphertext, keyId } = sealTotpSecret(this.keyRing, ctx.userAccountId, factorId, secret);
    try {
      await inTenant(this.pool, tenantScope(ctx), async (c) => {
        await store.totpBegin(c, ctx.userAccountId, factorId, ciphertext, keyId);
        await writeTenantAudit(
          c,
          auditActor(ctx),
          'auth.mfa.enrollment_started',
          { type: 'iam.mfa_totp_factor', id: factorId },
          {
            factor_id: factorId,
            method: 'totp',
          },
        );
      });
    } catch (error) {
      if ((error as { code?: string }).code === '55000')
        throw new InvalidRequestError('a TOTP factor is already active');
      throw error;
    }
    return {
      factorId,
      secretBase32: base32Encode(secret),
      otpauthUri: otpauthUri(secret, this.policy.totpIssuer, accountLabel ?? ctx.userAccountId),
    };
  }

  /**
   * Confirms enrollment with a valid code: activates the factor, issues recovery codes (returned once) and upgrades
   * the session to MFA assurance with a rotated secret.
   */
  async confirmTotpEnrollment(
    ctx: AuthContext,
    code: string,
  ): Promise<IssuedSession & { recoveryCodes: string[] }> {
    this.requireContext(ctx);
    const outcome = await inTenant(this.pool, tenantScope(ctx), async (c) => {
      const mfa = await store.mfaState(c, ctx.userAccountId);
      if (mfa.locked) return failWith(new InvalidCredentialsError());
      const pending = await store.totpGet(c, ctx.userAccountId, 'PENDING');
      if (!pending) return failWith(new InvalidRequestError('no enrollment in progress'));
      const secret = openTotpSecret(
        this.keyRing,
        ctx.userAccountId,
        pending.factorId,
        pending.keyId,
        pending.ciphertext,
      );
      const step = verifyTotp(secret, code, this.nowMs(), this.policy.totpWindowSteps);
      if (step === undefined) {
        await store.mfaRecordOutcome(
          c,
          ctx.userAccountId,
          false,
          this.policy.mfaMaxFailures,
          this.policy.mfaLockSeconds,
        );
        await writeTenantAudit(
          c,
          auditActor(ctx),
          'auth.mfa.enrollment_failed',
          { type: 'iam.mfa_totp_factor', id: pending.factorId },
          {
            factor_id: pending.factorId,
            reason: 'invalid_code',
          },
        );
        return failWith(new InvalidCredentialsError());
      }
      const recoveryCodes = generateRecoveryCodes(this.policy.recoveryCodeCount);
      const activated = await store.totpActivate(
        c,
        ctx.userAccountId,
        pending.factorId,
        step,
        recoveryCodes.map((r) => hashRecoveryCode(normalizeRecoveryCode(r) ?? '')),
      );
      if (!activated) return failWith(new InvalidRequestError('no enrollment in progress'));
      const issued = await this.upgradeToMfa(c, ctx);
      await writeTenantAudit(
        c,
        auditActor(ctx),
        'auth.mfa.activated',
        { type: 'iam.mfa_totp_factor', id: pending.factorId },
        {
          factor_id: pending.factorId,
          method: 'totp',
          recovery_codes_remaining: recoveryCodes.length,
        },
      );
      return ok({ ...issued, recoveryCodes });
    });
    return unwrap(outcome);
  }

  /**
   * Completes a password-only session that owes MFA: a TOTP code (strictly later time step than any accepted before,
   * inside the explicit clock window) or a single-use recovery code. Success rotates the session secret.
   */
  async verifyMfa(token: unknown, proof: MfaProof, meta: RequestMeta): Promise<IssuedSession> {
    const parsed = parseSessionToken(token);
    if (!parsed) throw new UnauthenticatedError();
    const outcome = await inTenant(
      this.pool,
      { tenantId: parsed.tenantId, requestId: meta.requestId },
      async (c) => {
        const v = await validateSession(c, this.policy, parsed, meta, { forUpdate: true });
        if (!v.ok)
          return failWith(
            v.error === 'session_expired' ? new SessionExpiredError() : new UnauthenticatedError(),
          );
        if (!v.secretIsCurrent) return failWith(new UnauthenticatedError());
        const ctx = v.ctx;
        if (ctx.assurance === 'MFA') return failWith(new InvalidRequestError('session is already verified'));
        if (!ctx.mfaRequired && !ctx.mfaEnrollmentRequired)
          return failWith(new InvalidRequestError('multi-factor authentication is not required'));

        const mfa = await store.mfaState(c, ctx.userAccountId);
        if (mfa.activeFactorId === undefined)
          return failWith(new InvalidRequestError('multi-factor enrollment required'));
        if (mfa.locked) return failWith(new InvalidCredentialsError());

        let method: 'totp' | 'recovery_code' = 'totp';
        let good: boolean;
        if ('totp' in proof) {
          good = await this.checkTotp(c, ctx.userAccountId, proof.totp);
        } else {
          method = 'recovery_code';
          const normalized = normalizeRecoveryCode(proof.recoveryCode);
          good =
            normalized !== undefined &&
            (await store.recoveryConsume(c, ctx.userAccountId, hashRecoveryCode(normalized)));
        }
        if (!good) {
          await store.mfaRecordOutcome(
            c,
            ctx.userAccountId,
            false,
            this.policy.mfaMaxFailures,
            this.policy.mfaLockSeconds,
          );
          await writeTenantAudit(
            c,
            auditActor(ctx),
            'auth.mfa.failed',
            { type: 'iam.auth_session', id: ctx.sessionId },
            {
              method,
              reason: 'invalid_code',
              session_id: ctx.sessionId,
            },
          );
          return failWith(new InvalidCredentialsError());
        }
        await store.mfaRecordOutcome(
          c,
          ctx.userAccountId,
          true,
          this.policy.mfaMaxFailures,
          this.policy.mfaLockSeconds,
        );
        const issued = await this.upgradeToMfa(c, ctx);
        await writeTenantAudit(
          c,
          auditActor(ctx),
          'auth.mfa.verified',
          { type: 'iam.auth_session', id: ctx.sessionId },
          {
            method,
            session_id: ctx.sessionId,
          },
        );
        if (method === 'recovery_code') {
          const left = await store.mfaState(c, ctx.userAccountId);
          await writeTenantAudit(
            c,
            auditActor(ctx),
            'auth.recovery_code.used',
            { type: 'iam.user_account', id: ctx.userAccountId },
            {
              recovery_codes_remaining: left.recoveryCodesRemaining,
            },
          );
        }
        if (await isPrivilegedUser(c, ctx.tenantId, ctx.userAccountId))
          await writeTenantAudit(
            c,
            auditActor(ctx),
            'auth.privileged.authenticated',
            { type: 'iam.auth_session', id: ctx.sessionId },
            {
              method,
              session_id: ctx.sessionId,
              assurance: 'MFA',
            },
          );
        return ok(issued);
      },
    );
    return unwrap(outcome);
  }

  /** New recovery codes (the old unused ones stop working). Needs an MFA-verified session and a fresh TOTP code. */
  async regenerateRecoveryCodes(ctx: AuthContext, code: string): Promise<string[]> {
    this.requireContext(ctx);
    if (ctx.assurance !== 'MFA') throw new StepUpRequiredError();
    const outcome = await inTenant(this.pool, tenantScope(ctx), async (c) => {
      if (!(await this.checkTotpWithLock(c, ctx, code))) return failWith(new InvalidCredentialsError());
      const codes = generateRecoveryCodes(this.policy.recoveryCodeCount);
      const replaced = await store.recoveryReplace(
        c,
        ctx.userAccountId,
        codes.map((r) => hashRecoveryCode(normalizeRecoveryCode(r) ?? '')),
      );
      if (!replaced) return failWith(new InvalidRequestError('no active factor'));
      await writeTenantAudit(
        c,
        auditActor(ctx),
        'auth.recovery_codes.regenerated',
        { type: 'iam.user_account', id: ctx.userAccountId },
        {
          recovery_codes_remaining: codes.length,
        },
      );
      return ok(codes);
    });
    return unwrap(outcome);
  }

  /**
   * Self-service removal of the TOTP factor (requires an MFA-verified session and a fresh code). Voids every session of
   * the identity and returns a new password-assurance session; a privileged user must enroll again.
   */
  async revokeTotp(ctx: AuthContext, code: string): Promise<LoginResult> {
    this.requireContext(ctx);
    if (ctx.assurance !== 'MFA') throw new StepUpRequiredError();
    const outcome = await inTenant(this.pool, tenantScope(ctx), async (c) => {
      if (!(await this.checkTotpWithLock(c, ctx, code))) return failWith(new InvalidCredentialsError());
      const revoked = await store.totpRevoke(c, ctx.userAccountId, false);
      if (!revoked) return failWith(new InvalidRequestError('no active factor'));
      await revokeSession(c, ctx, ctx.sessionId, 'MFA_CHANGED');
      await writeTenantAudit(
        c,
        auditActor(ctx),
        'auth.mfa.revoked',
        { type: 'iam.user_account', id: ctx.userAccountId },
        {
          method: 'totp',
        },
      );
      const privileged = await isPrivilegedUser(c, ctx.tenantId, ctx.userAccountId);
      const issued = await insertSession(c, this.policy, {
        tenantId: ctx.tenantId,
        userAccountId: ctx.userAccountId,
        ...(ctx.membershipId && ctx.businessEntityId
          ? { membershipId: ctx.membershipId, businessEntityId: ctx.businessEntityId }
          : {}),
        assurance: 'PASSWORD',
        mfaRequired: privileged,
        mfaEnrollmentRequired: privileged,
        requestId: ctx.requestId,
      });
      const status: LoginStatus = privileged ? 'MFA_ENROLLMENT_REQUIRED' : 'AUTHENTICATED';
      return ok<LoginResult>({ ...issued, status });
    });
    return unwrap(outcome);
  }

  /** Administrative MFA reset of another member (`iam.members.manage`, exclusive members only). */
  async adminResetMfa(ctx: AuthContext, targetUserId: string, resource: ResourceRef = {}): Promise<boolean> {
    this.requireContext(ctx);
    this.assertFullyAuthenticated(ctx);
    if (!UUID_RE.test(targetUserId) || targetUserId === ctx.userAccountId)
      throw new InvalidRequestError('invalid reset request');
    const outcome = await inTenant(this.pool, tenantScope(ctx), async (c) => {
      const d = await authorizeWithin(c, ctx, 'iam.members.manage', resource);
      if (!d.allowed) return failWith(this.denialError(d));
      const revoked = await store.totpRevoke(c, targetUserId, true);
      await revokeUserSessions(c, ctx, targetUserId, 'MFA_CHANGED');
      await writeTenantAudit(
        c,
        auditActor(ctx),
        'auth.mfa.reset',
        { type: 'iam.user_account', id: targetUserId },
        {
          target_user_account_id: targetUserId,
          method: 'totp',
        },
      );
      return ok(revoked);
    }).catch(mapDefinerError);
    return unwrap(outcome);
  }

  // ------------------------------------------------------------------------------------------- internals

  private async checkTotp(c: ClientBase, userId: string, code: string): Promise<boolean> {
    const factor = await store.totpGet(c, userId, 'ACTIVE');
    if (!factor) return false;
    const secret = openTotpSecret(this.keyRing, userId, factor.factorId, factor.keyId, factor.ciphertext);
    const step = verifyTotp(secret, code, this.nowMs(), this.policy.totpWindowSteps);
    return step !== undefined && (await store.totpConsumeStep(c, userId, factor.factorId, step));
  }

  /** TOTP check with the MFA lockout counter, inside the caller's transaction (which must commit a failure). */
  private async checkTotpWithLock(c: ClientBase, ctx: AuthContext, code: string): Promise<boolean> {
    const state = await store.mfaState(c, ctx.userAccountId);
    if (state.locked) return false;
    const good = await this.checkTotp(c, ctx.userAccountId, code);
    await store.mfaRecordOutcome(
      c,
      ctx.userAccountId,
      good,
      this.policy.mfaMaxFailures,
      this.policy.mfaLockSeconds,
    );
    if (!good)
      await writeTenantAudit(
        c,
        auditActor(ctx),
        'auth.mfa.failed',
        { type: 'iam.user_account', id: ctx.userAccountId },
        {
          method: 'totp',
          reason: 'invalid_code',
        },
      );
    return good;
  }

  /** Marks the session MFA-verified, extends it to its full lifetime and rotates its secret. */
  private async upgradeToMfa(c: ClientBase, ctx: AuthContext): Promise<IssuedSession> {
    const { rows } = await c.query<{ idle_expires_at: Date }>(
      `UPDATE iam.auth_session
       SET assurance = 'MFA', mfa_verified_at = clock_timestamp(), mfa_required = true, mfa_enrollment_required = false,
           absolute_expires_at = created_at + make_interval(secs => $3::int),
           idle_expires_at = least(clock_timestamp() + make_interval(secs => $4::int),
                                   created_at + make_interval(secs => $3::int)),
           last_seen_at = clock_timestamp()
       WHERE tenant_id = $1 AND id = $2 AND status = 'ACTIVE'
       RETURNING idle_expires_at`,
      [ctx.tenantId, ctx.sessionId, this.policy.sessionAbsoluteTtlSeconds, this.policy.sessionIdleTtlSeconds],
    );
    const expiresAt = rows[0]?.idle_expires_at;
    if (!expiresAt) throw new UnauthenticatedError();
    const next = await rotateSecret(c, ctx.tenantId, ctx.sessionId);
    return { token: next.token, sessionId: ctx.sessionId, expiresAt };
  }

  private requireContext(ctx: AuthContext): void {
    if (!isCompleteContext(ctx)) throw new UnauthenticatedError();
  }

  /** Password-only sessions that owe MFA may not run account operations (only verify/enroll/logout). */
  private assertFullyAuthenticated(ctx: AuthContext): void {
    if (ctx.mfaEnrollmentRequired || (ctx.mfaRequired && ctx.assurance !== 'MFA'))
      throw new StepUpRequiredError();
  }

  private denialError(d: Decision): Error {
    if (d.allowed) return new Error('not a denial');
    return d.reason === 'mfa_required' || d.reason === 'mfa_enrollment_required'
      ? new StepUpRequiredError()
      : new ForbiddenError(d.reason);
  }
}

/** Definer functions refuse non-members and non-exclusive members with SQLSTATE 42501 → forbidden. */
function mapDefinerError(error: unknown): never {
  if ((error as { code?: string }).code === '42501') throw new ForbiddenError('not_permitted_for_target');
  throw error;
}
