import { randomBytes } from 'node:crypto';
import type { ClientBase, Pool } from 'pg';
import { newId } from '@travel-os/domain-kernel';
import { assertAuthPolicy, assertKeyRing, type AuthPolicy, type SecretKeyRing } from './config.js';
import {
  SessionProof,
  inTenant,
  isCompleteContext,
  type AuthContext,
  type AuthenticatedSession,
  type RequestMeta,
} from './context.js';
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
import { formatSessionToken, parseSessionToken } from './session-token.js';
import { base32Encode, otpauthUri, verifyTotp } from './totp.js';

export type LoginStatus = 'AUTHENTICATED' | 'MFA_REQUIRED' | 'MFA_ENROLLMENT_REQUIRED';

export interface LoginInput {
  readonly email: string;
  readonly password: string;
  readonly tenantSlug: string;
  /** Optional: pick one entity when the identity holds several active STAFF memberships in the tenant. */
  readonly businessEntityId?: string;
}

export interface IssuedSession {
  readonly token: string;
  readonly sessionId: string;
  readonly expiresAt: Date;
}

export interface LoginResult extends IssuedSession {
  readonly status: LoginStatus;
}

export interface AuthenticationResult extends AuthenticatedSession {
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
  /**
   * Pool connected as the `app_auth` runtime role (EXECUTE on iam.auth_* only, no table grants). It must not be the
   * business-surface pool. The role separation protects against SQL compromise of the `app_api` connection (injection, a
   * compromised query path); it does NOT protect against arbitrary code execution in a process that holds this pool.
   * Today one API process holds both pools; see OQ-M1B-10 (dedicated auth process is required pre-production hardening).
   */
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

/**
 * Authentication orchestration. The security boundary is the database (migration 0006): sessions, credentials and MFA
 * state change only through proof-bound functions that re-validate the session and derive the acting user from it.
 * This class holds what the database cannot do: Argon2 and TOTP verification, secret encryption, token formatting.
 * Negative outcomes are returned out of the transaction and thrown after COMMIT, because the database audits
 * denials, lockouts and revocations inside the same transaction.
 */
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

    const candidate = wellFormed
      ? await this.withClient((c) => store.resolveLogin(c, email, slug))
      : undefined;
    const passwordOk = await this.hasher.verify(candidate?.passwordHash, wellFormed ? input.password : '');

    if (!candidate || !wellFormed) {
      await this.withClient((c) => store.recordPlatformFailure(c, meta));
      throw new InvalidCredentialsError();
    }
    if (!passwordOk) {
      await inTenant(this.pool, { tenantId: candidate.tenantId, requestId: meta.requestId }, (c) =>
        store.recordLoginFailure(
          c,
          {
            userId: candidate.userAccountId,
            tenantId: candidate.tenantId,
            reason: 'invalid_credentials',
            count: true,
            max: this.policy.loginMaxFailures,
            lockSeconds: this.policy.loginLockSeconds,
          },
          meta,
        ),
      );
      throw new InvalidCredentialsError();
    }

    const upgraded = this.hasher.needsRehash(candidate.passwordHash)
      ? await this.hasher.hash(input.password)
      : undefined;
    // The database compares the credential with the verified hash (compare-and-set) and decides eligibility (active user and tenant, lockout, STAFF membership), privilege and factor state.
    const row = await inTenant(this.pool, { tenantId: candidate.tenantId, requestId: meta.requestId }, (c) =>
      store.issueSession(
        c,
        {
          userId: candidate.userAccountId,
          ...(input.businessEntityId ? { entityId: input.businessEntityId } : {}),
          idle: this.policy.sessionIdleTtlSeconds,
          absolute: this.policy.sessionAbsoluteTtlSeconds,
          pending: this.policy.mfaPendingTtlSeconds,
          verifiedHash: candidate.passwordHash,
          ...(upgraded === undefined ? {} : { newHash: upgraded }),
        },
        meta,
      ),
    );
    if (row.outcome === 'DENIED' || !row.sessionId || !row.secret || !row.expiresAt)
      throw new InvalidCredentialsError();
    return {
      status: row.outcome,
      token: formatSessionToken(candidate.tenantId, row.sessionId, row.secret),
      sessionId: row.sessionId,
      expiresAt: row.expiresAt,
    };
  }

  // ----------------------------------------------------------------------------------------- authentication

  /** Verifies a presented session token and returns the authenticated request context (never from client tenancy). */
  async authenticate(token: unknown, meta: RequestMeta): Promise<AuthenticationResult> {
    const parsed = parseSessionToken(token);
    if (!parsed) throw new UnauthenticatedError();
    const r = await inTenant(this.pool, { tenantId: parsed.tenantId, requestId: meta.requestId }, (c) =>
      store.authenticateSession(
        c,
        parsed,
        {
          leewaySeconds: this.policy.rotationReuseLeewaySeconds,
          idleSeconds: this.policy.sessionIdleTtlSeconds,
          rotationSeconds: this.policy.sessionRotationIntervalSeconds,
        },
        meta,
      ),
    );
    if (r.outcome === 'EXPIRED') throw new SessionExpiredError();
    if (
      r.outcome !== 'OK' ||
      !r.sessionId ||
      !r.userAccountId ||
      !r.assurance ||
      r.mfaRequired === undefined ||
      r.mfaEnrollmentRequired === undefined ||
      !r.expiresAt
    )
      throw new UnauthenticatedError();
    const ctx: AuthContext = {
      userAccountId: r.userAccountId,
      tenantId: parsed.tenantId,
      sessionId: r.sessionId,
      ...(r.membershipId && r.businessEntityId
        ? { membershipId: r.membershipId, businessEntityId: r.businessEntityId }
        : {}),
      requestId: meta.requestId,
      correlationId: meta.correlationId,
      assurance: r.assurance,
      mfaRequired: r.mfaRequired,
      mfaEnrollmentRequired: r.mfaEnrollmentRequired,
    };
    return {
      ctx,
      proof: new SessionProof(parsed.tenantId, r.sessionId, parsed.secret),
      rotationDue: r.rotationDue === true,
      expiresAt: r.expiresAt,
    };
  }

  /** Rotates the session secret. The presented proof must be the current secret; the old one is retired (reuse detection). */
  async rotate(session: AuthenticatedSession): Promise<IssuedSession & { proof: SessionProof }> {
    const r = await this.run(session, (c, m) => store.rotateSession(c, session.proof, m));
    if (r.outcome !== 'OK' || !r.secret || !r.expiresAt) throw new UnauthenticatedError();
    return {
      token: formatSessionToken(session.proof.tenantId, session.proof.sessionId, r.secret),
      sessionId: session.proof.sessionId,
      expiresAt: r.expiresAt,
      proof: new SessionProof(session.proof.tenantId, session.proof.sessionId, r.secret),
    };
  }

  // ------------------------------------------------------------------------------------------- revocation

  async logout(session: AuthenticatedSession): Promise<void> {
    await this.run(session, (c, m) => store.logoutSession(c, session.proof, m));
  }

  /** Own sessions freely; another user's session needs `iam.sessions.manage` (checked by the database). */
  async revokeSessionById(
    session: AuthenticatedSession,
    sessionId: string,
    entityId?: string,
  ): Promise<boolean> {
    this.assertFullyAuthenticated(session.ctx);
    this.assertUuid(sessionId, 'session id');
    const r = await this.run(session, (c, m) =>
      store.revokeSessionById(c, session.proof, m, sessionId, entityId),
    );
    return this.mapOutcome(r, { OK: true, NONE: false });
  }

  /** Revokes every session of a user in this tenant (self, or others with `iam.sessions.manage`). */
  async revokeAllSessionsOf(
    session: AuthenticatedSession,
    targetUserId: string,
    entityId?: string,
  ): Promise<number> {
    this.assertFullyAuthenticated(session.ctx);
    this.assertUuid(targetUserId, 'user id');
    const n = await this.run(session, (c, m) =>
      store.revokeUserSessions(c, session.proof, m, targetUserId, entityId),
    );
    if (n < 0) throw new ForbiddenError('denied');
    return n;
  }

  // ------------------------------------------------------------------------------------------- password

  /**
   * Verifies the current password, sets the new one and ends every session of the user (all tenants): the user logs in
   * again with the new password. The database re-validates the session; the proof is the session's own secret.
   */
  async changePassword(
    session: AuthenticatedSession,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    this.assertFullyAuthenticated(session.ctx);
    if (!isPlausiblePasswordInput(currentPassword) || typeof newPassword !== 'string')
      throw new InvalidRequestError('invalid password input');
    assertAcceptablePassword(newPassword, this.policy);

    const cred = await this.run(session, (c, m) => store.getCredential(c, session.proof, m));
    const verified = await this.hasher.verify(cred?.passwordHash, currentPassword);
    if (!cred) throw new StepUpRequiredError(); // the database refuses an MFA-owing or stale session
    if (cred.locked || !verified) {
      await this.run(session, (c, m) =>
        store.passwordFailure(
          c,
          session.proof,
          m,
          this.policy.loginMaxFailures,
          this.policy.loginLockSeconds,
        ),
      );
      throw new InvalidCredentialsError();
    }
    const newHash = await this.hasher.hash(newPassword);
    const r = await this.run(session, (c, m) =>
      store.changePassword(c, session.proof, m, cred.passwordHash, newHash),
    );
    if (r === 'STALE') throw new UnauthenticatedError();
    if (r !== 'OK') throw new InvalidCredentialsError();
  }

  /**
   * Administrative password set/reset of another member. The database checks, from the actor's session alone, that the
   * actor holds `iam.members.manage` for the entity with MFA assurance, that the target is a member of this tenant and
   * of no other, then sets the credential and ends the target's sessions.
   */
  async adminResetPassword(
    session: AuthenticatedSession,
    targetUserId: string,
    newPassword: string,
    entityId?: string,
  ): Promise<void> {
    this.assertFullyAuthenticated(session.ctx);
    this.assertUuid(targetUserId, 'user id');
    if (typeof newPassword !== 'string') throw new InvalidRequestError('invalid reset request');
    assertAcceptablePassword(newPassword, this.policy);
    const newHash = await this.hasher.hash(newPassword);
    const r = await this.run(session, (c, m) =>
      store.adminSetPassword(c, session.proof, m, targetUserId, entityId, newHash),
    );
    this.mapOutcome(r, { OK: true });
  }

  // ------------------------------------------------------------------------------------------------- MFA

  /** Starts TOTP enrollment: stores the encrypted pending secret and returns it once for the authenticator. */
  async beginTotpEnrollment(session: AuthenticatedSession, accountLabel?: string): Promise<TotpEnrollment> {
    const ctx = session.ctx;
    const secret = randomBytes(20);
    const factorId = newId();
    const { ciphertext, keyId } = sealTotpSecret(this.keyRing, ctx.userAccountId, factorId, secret);
    const r = await this.run(session, (c, m) =>
      store.totpBegin(c, session.proof, m, factorId, ciphertext, keyId),
    );
    if (r === 'STALE') throw new UnauthenticatedError();
    if (r === 'DENIED') throw new StepUpRequiredError();
    if (r === 'ACTIVE_EXISTS') throw new InvalidRequestError('a TOTP factor is already active');
    return {
      factorId,
      secretBase32: base32Encode(secret),
      otpauthUri: otpauthUri(secret, this.policy.totpIssuer, accountLabel ?? ctx.userAccountId),
    };
  }

  /**
   * Confirms enrollment with a valid code: activates the factor, issues recovery codes (returned once) and upgrades
   * the session to MFA assurance with a rotated secret, all atomically in the database.
   */
  async confirmTotpEnrollment(
    session: AuthenticatedSession,
    code: string,
  ): Promise<IssuedSession & { recoveryCodes: string[]; proof: SessionProof }> {
    const outcome = await this.run(session, async (c, m) => {
      const pending = await store.totpFactorGet(c, session.proof, m, 'PENDING');
      if (!pending) return failWith(new InvalidRequestError('no enrollment in progress'));
      if (pending.locked) return failWith(new InvalidCredentialsError());
      const secret = openTotpSecret(
        this.keyRing,
        session.ctx.userAccountId,
        pending.factorId,
        pending.keyId,
        pending.ciphertext,
      );
      const step = verifyTotp(secret, code, this.nowMs(), this.policy.totpWindowSteps);
      if (step === undefined) {
        await this.recordMfaFailure(c, session, m, 'totp', true);
        return failWith(new InvalidCredentialsError());
      }
      const recoveryCodes = generateRecoveryCodes(this.policy.recoveryCodeCount);
      const r = await store.totpConfirm(
        c,
        session.proof,
        m,
        pending.factorId,
        step,
        recoveryCodes.map((x) => hashRecoveryCode(normalizeRecoveryCode(x) ?? '')),
        this.policy.sessionIdleTtlSeconds,
        this.policy.sessionAbsoluteTtlSeconds,
      );
      if (r.outcome === 'LOCKED') return failWith(new InvalidCredentialsError());
      if (r.outcome !== 'OK' || !r.secret || !r.expiresAt)
        return failWith(new InvalidRequestError('no enrollment in progress'));
      return ok({ r, recoveryCodes });
    });
    const { r, recoveryCodes } = unwrap(outcome);
    return this.reissued(session, r.secret as Buffer, r.expiresAt as Date, { recoveryCodes });
  }

  /**
   * Completes a password-only session that owes MFA: a TOTP code (strictly later time step than any accepted before,
   * inside the explicit clock window) or a single-use recovery code. Success upgrades and rotates the session.
   */
  async verifyMfa(
    session: AuthenticatedSession,
    proof: MfaProof,
  ): Promise<IssuedSession & { proof: SessionProof }> {
    const ctx = session.ctx;
    if (ctx.assurance === 'MFA') throw new InvalidRequestError('session is already verified');
    if (!ctx.mfaRequired && !ctx.mfaEnrollmentRequired)
      throw new InvalidRequestError('multi-factor authentication is not required');
    const outcome = await this.run(session, async (c, m) => {
      let r: store.SecretRow;
      let method: 'totp' | 'recovery_code';
      if ('totp' in proof) {
        method = 'totp';
        const factor = await store.totpFactorGet(c, session.proof, m, 'ACTIVE');
        if (!factor) return failWith(new InvalidRequestError('multi-factor enrollment required'));
        if (factor.locked) return failWith(new InvalidCredentialsError());
        const secret = openTotpSecret(
          this.keyRing,
          ctx.userAccountId,
          factor.factorId,
          factor.keyId,
          factor.ciphertext,
        );
        const step = verifyTotp(secret, proof.totp, this.nowMs(), this.policy.totpWindowSteps);
        if (step === undefined) {
          await this.recordMfaFailure(c, session, m, method, false);
          return failWith(new InvalidCredentialsError());
        }
        r = await store.mfaCompleteTotp(
          c,
          session.proof,
          m,
          factor.factorId,
          step,
          this.policy.sessionIdleTtlSeconds,
          this.policy.sessionAbsoluteTtlSeconds,
        );
      } else {
        method = 'recovery_code';
        const normalized = normalizeRecoveryCode(proof.recoveryCode);
        if (normalized === undefined) {
          await this.recordMfaFailure(c, session, m, method, false);
          return failWith(new InvalidCredentialsError());
        }
        r = await store.mfaCompleteRecovery(
          c,
          session.proof,
          m,
          hashRecoveryCode(normalized),
          this.policy.sessionIdleTtlSeconds,
          this.policy.sessionAbsoluteTtlSeconds,
        );
      }
      if (r.outcome === 'REPLAY') {
        await this.recordMfaFailure(c, session, m, method, false);
        return failWith(new InvalidCredentialsError());
      }
      if (r.outcome === 'LOCKED') return failWith(new InvalidCredentialsError());
      if (r.outcome !== 'OK' || !r.secret || !r.expiresAt)
        return failWith(new InvalidRequestError('multi-factor verification not possible'));
      return ok(r);
    });
    const r = unwrap(outcome);
    return this.reissued(session, r.secret as Buffer, r.expiresAt as Date, {});
  }

  /** New recovery codes (the old unused ones stop working). Needs an MFA-verified session and a fresh TOTP code. */
  async regenerateRecoveryCodes(session: AuthenticatedSession, code: string): Promise<string[]> {
    if (session.ctx.assurance !== 'MFA') throw new StepUpRequiredError();
    const outcome = await this.run(session, async (c, m) => {
      const step = await this.freshTotpStep(c, session, m, code);
      if (step === undefined) return failWith(new InvalidCredentialsError());
      const codes = generateRecoveryCodes(this.policy.recoveryCodeCount);
      const r = await store.recoveryRegenerate(
        c,
        session.proof,
        m,
        step.factorId,
        step.step,
        codes.map((x) => hashRecoveryCode(normalizeRecoveryCode(x) ?? '')),
      );
      if (r === 'REPLAY') {
        await this.recordMfaFailure(c, session, m, 'totp', false);
        return failWith(new InvalidCredentialsError());
      }
      if (r !== 'OK') return failWith(new StepUpRequiredError());
      return ok(codes);
    });
    return unwrap(outcome);
  }

  /**
   * Self-service removal of the TOTP factor (MFA-verified session and a fresh code). Ends every session of the
   * identity; a privileged user must enroll again after the next login.
   */
  async revokeTotp(session: AuthenticatedSession, code: string): Promise<void> {
    if (session.ctx.assurance !== 'MFA') throw new StepUpRequiredError();
    const outcome = await this.run(session, async (c, m) => {
      const step = await this.freshTotpStep(c, session, m, code);
      if (step === undefined) return failWith(new InvalidCredentialsError());
      const r = await store.totpRevokeSelf(c, session.proof, m, step.factorId, step.step);
      if (r === 'REPLAY') {
        await this.recordMfaFailure(c, session, m, 'totp', false);
        return failWith(new InvalidCredentialsError());
      }
      if (r !== 'OK') return failWith(new StepUpRequiredError());
      return ok(undefined);
    });
    unwrap(outcome);
  }

  /** Administrative MFA reset of another member (`iam.members.manage`, exclusive members only; all checked by the database). */
  async adminResetMfa(
    session: AuthenticatedSession,
    targetUserId: string,
    entityId?: string,
  ): Promise<boolean> {
    this.assertFullyAuthenticated(session.ctx);
    this.assertUuid(targetUserId, 'user id');
    const r = await this.run(session, (c, m) =>
      store.adminResetMfa(c, session.proof, m, targetUserId, entityId),
    );
    return this.mapOutcome(r, { OK: true, NONE: false });
  }

  // ------------------------------------------------------------------------------------------- internals

  private async withClient<T>(fn: (c: ClientBase) => Promise<T>): Promise<T> {
    const c = await this.pool.connect();
    try {
      return await fn(c);
    } finally {
      c.release();
    }
  }

  /** One tenant transaction for a session-bound operation, with the proof/meta the store wrappers need. */
  private run<T>(
    session: AuthenticatedSession,
    fn: (c: ClientBase, m: store.CallMeta) => Promise<T>,
  ): Promise<T> {
    if (
      !isCompleteContext(session.ctx) ||
      session.ctx.tenantId !== session.proof.tenantId ||
      session.ctx.sessionId !== session.proof.sessionId
    )
      return Promise.reject(new UnauthenticatedError());
    const m: store.CallMeta = {
      requestId: session.ctx.requestId,
      correlationId: session.ctx.correlationId,
      leewaySeconds: this.policy.rotationReuseLeewaySeconds,
    };
    return inTenant(this.pool, { tenantId: session.ctx.tenantId, requestId: session.ctx.requestId }, (c) =>
      fn(c, m),
    );
  }

  private async freshTotpStep(
    c: ClientBase,
    session: AuthenticatedSession,
    m: store.CallMeta,
    code: string,
  ): Promise<{ factorId: string; step: number } | undefined> {
    const factor = await store.totpFactorGet(c, session.proof, m, 'ACTIVE');
    if (!factor || factor.locked) return undefined;
    const secret = openTotpSecret(
      this.keyRing,
      session.ctx.userAccountId,
      factor.factorId,
      factor.keyId,
      factor.ciphertext,
    );
    const step = verifyTotp(secret, code, this.nowMs(), this.policy.totpWindowSteps);
    if (step === undefined) {
      await this.recordMfaFailure(c, session, m, 'totp', false);
      return undefined;
    }
    return { factorId: factor.factorId, step };
  }

  private recordMfaFailure(
    c: ClientBase,
    session: AuthenticatedSession,
    m: store.CallMeta,
    method: 'totp' | 'recovery_code',
    enrollment: boolean,
  ): Promise<void> {
    return store.mfaFailure(
      c,
      session.proof,
      m,
      method,
      enrollment,
      this.policy.mfaMaxFailures,
      this.policy.mfaLockSeconds,
    );
  }

  private reissued<T extends object>(
    session: AuthenticatedSession,
    secret: Buffer,
    expiresAt: Date,
    extra: T,
  ): IssuedSession & { proof: SessionProof } & T {
    return {
      token: formatSessionToken(session.proof.tenantId, session.proof.sessionId, secret),
      sessionId: session.proof.sessionId,
      expiresAt,
      proof: new SessionProof(session.proof.tenantId, session.proof.sessionId, secret),
      ...extra,
    };
  }

  /** Maps the database's outcome words onto results/errors; STALE = the session no longer proves anything. */
  private mapOutcome<T>(outcome: string, results: Record<string, T>): T {
    if (outcome === 'STALE') throw new UnauthenticatedError();
    if (outcome in results) return results[outcome] as T;
    throw new ForbiddenError('denied');
  }

  private assertUuid(value: string, label: string): void {
    if (typeof value !== 'string' || !UUID_RE.test(value)) throw new InvalidRequestError(`invalid ${label}`);
  }

  /** Password-only sessions that owe MFA may not run account operations (only verify/enroll/logout). */
  private assertFullyAuthenticated(ctx: AuthContext): void {
    if (ctx.mfaEnrollmentRequired || (ctx.mfaRequired && ctx.assurance !== 'MFA'))
      throw new StepUpRequiredError();
  }
}
