import {
  Inject,
  Injectable,
  Logger,
  SetMetadata,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthError, ForbiddenError, StepUpRequiredError } from '@travel-os/auth';
import { newId } from '@travel-os/domain-kernel';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { ProblemError } from '../problem.js';
import type { AuthPort, AuthorizationPort } from './auth.port.js';
import { clearSessionCookie, readSessionCookie, serializeSessionCookie } from './cookie.js';
import { assertSameOrigin } from './origin.js';
import { ALLOWED_ORIGINS, AUTHORIZATION, AUTH_SERVICE } from './tokens.js';

export const PERMISSION_METADATA = 'travel-os:permission';
export const AUTHENTICATED_ONLY_METADATA = 'travel-os:authenticated-only';

/** Handler requires the named permission (deny by default: unknown keys are denied by the auth package). */
export const RequirePermission = (permission: string) => SetMetadata(PERMISSION_METADATA, permission);

/**
 * Explicit marker for self-service routes that need a session but no permission (the /auth surface). Every guarded
 * route must carry exactly one of the two markers: a route with neither is a configuration error and is refused.
 */
export const AuthenticatedOnly = () => SetMetadata(AUTHENTICATED_ONLY_METADATA, true);

/** Maps the auth package's failures to the closed problem list; reasons are never exposed. */
export function toProblem(error: unknown): unknown {
  if (error instanceof ProblemError) return error;
  if (error instanceof StepUpRequiredError) return new ProblemError('step_up_required');
  if (error instanceof ForbiddenError) return new ProblemError('forbidden');
  if (error instanceof AuthError) {
    if (error.code === 'invalid_request') return new ProblemError('validation_failed', error.message);
    return new ProblemError(error.code);
  }
  return error;
}

/**
 * Authenticates every request that reaches a guarded handler: session cookie → verified session → `request.auth`.
 * Deny by default: a handler must declare `@RequirePermission(key)` or `@AuthenticatedOnly()`; with neither (or both) the
 * request is refused before any authentication happens. Tenancy comes only from the session: a client-supplied tenant
 * header, query or body field is never consulted. Correlation ids are server-generated.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  private readonly reflector = new Reflector();
  private readonly log = new Logger(AuthGuard.name);

  constructor(
    @Inject(AUTH_SERVICE) private readonly auth: AuthPort,
    @Inject(AUTHORIZATION) private readonly authorization: AuthorizationPort,
    @Inject(ALLOWED_ORIGINS) private readonly allowedOrigins: readonly string[],
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<FastifyRequest>();
    const reply = context.switchToHttp().getResponse<FastifyReply>();

    const targets = [context.getHandler(), context.getClass()];
    const permission = this.reflector.getAllAndOverride<string | undefined>(PERMISSION_METADATA, targets);
    const authenticatedOnly =
      this.reflector.getAllAndOverride<boolean | undefined>(AUTHENTICATED_ONLY_METADATA, targets) === true;
    if ((permission === undefined) === !authenticatedOnly) {
      // neither marker (fail closed) or both (ambiguous): a wiring mistake, never a user error
      this.log.error(
        `guarded route ${request.method} ${request.url.split('?')[0]} lacks exactly one of @RequirePermission / @AuthenticatedOnly`,
      );
      throw new ProblemError('internal_error');
    }

    assertSameOrigin(request.method, request.headers, this.allowedOrigins);

    const token = readSessionCookie(request.headers.cookie);
    const meta = { requestId: String(request.id), correlationId: newId() };
    try {
      const result = await this.auth.authenticate(token, meta);
      let session = { ctx: result.ctx, proof: result.proof };
      if (result.rotationDue) {
        try {
          const next = await this.auth.rotate(session);
          session = { ctx: session.ctx, proof: next.proof };
          void reply.header('set-cookie', serializeSessionCookie(next.token, next.expiresAt));
        } catch {
          // a lost rotation race is harmless: the request is already authenticated and the next one rotates
        }
      }
      request.auth = session.ctx;
      request.authSession = session;
      if (permission !== undefined) await this.authorization.require(session.ctx, permission);
    } catch (error) {
      if (
        token !== undefined &&
        error instanceof AuthError &&
        (error.code === 'unauthenticated' || error.code === 'session_expired')
      )
        void reply.header('set-cookie', clearSessionCookie());
      throw toProblem(error);
    }
    return true;
  }
}
