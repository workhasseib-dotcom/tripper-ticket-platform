import { inspect } from 'node:util';
import type { Pool, PoolClient } from 'pg';
import { withTenant } from '@travel-os/database';
import { isUuid } from '@travel-os/domain-kernel';

/** Server-generated identifiers of one request; never taken from client input. */
export interface RequestMeta {
  readonly requestId: string;
  readonly correlationId: string;
}

export type Assurance = 'PASSWORD' | 'MFA';

/**
 * The authenticated principal of one request, produced only by `AuthService.authenticate` from a verified session.
 * Request-supplied tenant identifiers (headers, body, query) never feed this object: tenancy comes from the session
 * row found under that tenant's RLS.
 */
export interface AuthContext {
  readonly userAccountId: string;
  readonly tenantId: string;
  readonly sessionId: string;
  /** Present when the session is bound to exactly one membership. */
  readonly membershipId?: string;
  /** Present with `membershipId`. Otherwise authorization needs an explicit resource entity. */
  readonly businessEntityId?: string;
  readonly requestId: string;
  readonly correlationId: string;
  readonly assurance: Assurance;
  /** Session owes MFA (privileged user or enrolled factor). Everything is denied until assurance is MFA. */
  readonly mfaRequired: boolean;
  /** Privileged user without an active factor: only enrollment is possible. */
  readonly mfaEnrollmentRequired: boolean;
}

export function isCompleteContext(ctx: Partial<AuthContext> | undefined): ctx is AuthContext {
  return (
    ctx !== undefined &&
    typeof ctx.userAccountId === 'string' &&
    isUuid(ctx.userAccountId) &&
    typeof ctx.tenantId === 'string' &&
    isUuid(ctx.tenantId) &&
    typeof ctx.sessionId === 'string' &&
    isUuid(ctx.sessionId) &&
    typeof ctx.requestId === 'string' &&
    isUuid(ctx.requestId) &&
    typeof ctx.correlationId === 'string' &&
    isUuid(ctx.correlationId) &&
    (ctx.assurance === 'PASSWORD' || ctx.assurance === 'MFA') &&
    (ctx.membershipId === undefined || isUuid(ctx.membershipId)) &&
    (ctx.businessEntityId === undefined || isUuid(ctx.businessEntityId)) &&
    (ctx.membershipId === undefined) === (ctx.businessEntityId === undefined)
  );
}

/** Runs `fn` in one transaction with the canonical transaction-local tenant context (`withTenant`). */
export async function inTenant<T>(
  pool: Pool,
  scope: { tenantId: string; membershipId?: string; requestId: string },
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    return await withTenant(
      client,
      {
        tenantId: scope.tenantId,
        ...(scope.membershipId === undefined ? {} : { membershipId: scope.membershipId }),
        actorType: 'user',
        requestId: scope.requestId,
      },
      () => fn(client),
    );
  } finally {
    client.release();
  }
}

export const tenantScope = (ctx: AuthContext) => ({
  tenantId: ctx.tenantId,
  ...(ctx.membershipId === undefined ? {} : { membershipId: ctx.membershipId }),
  requestId: ctx.requestId,
});

/**
 * The session secret, held only in memory for the duration of a request and presented to the database as proof on every
 * state-changing call. Opaque: it never serializes, logs or inspects as its value.
 */
export class SessionProof {
  readonly #secret: Buffer;
  constructor(
    readonly tenantId: string,
    readonly sessionId: string,
    secret: Buffer,
  ) {
    this.#secret = Buffer.from(secret);
  }
  /** For the identity-store wrappers only. */
  reveal(): Buffer {
    return this.#secret;
  }
  toJSON(): string {
    return '[session proof redacted]';
  }
  toString(): string {
    return '[session proof redacted]';
  }
  [inspect.custom](): string {
    return '[session proof redacted]';
  }
}

/** What `AuthService.authenticate` returns and every account operation takes: the context plus its proof. */
export interface AuthenticatedSession {
  readonly ctx: AuthContext;
  readonly proof: SessionProof;
}
