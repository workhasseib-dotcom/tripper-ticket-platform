import { Inject, Injectable, SetMetadata, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthError, ForbiddenError, StepUpRequiredError } from '@travel-os/auth';
import { newId } from '@travel-os/domain-kernel';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { ProblemError } from '../problem.js';
import type { AuthPort, AuthorizationPort } from './auth.port.js';
import { clearSessionCookie, readSessionCookie, serializeSessionCookie } from './cookie.js';
import { AUTHORIZATION, AUTH_SERVICE } from './tokens.js';

export const PERMISSION_METADATA = 'travel-os:permission';
/** Handler requires the named permission (deny by default: unknown keys are denied by the auth package). */
export const RequirePermission = (permission: string) => SetMetadata(PERMISSION_METADATA, permission);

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
 * Tenancy comes only from the session. A client-supplied tenant header, query or body field is never consulted, so it
 * cannot override the authenticated tenant. Correlation ids are server-generated.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  private readonly reflector = new Reflector();

  constructor(
    @Inject(AUTH_SERVICE) private readonly auth: AuthPort,
    @Inject(AUTHORIZATION) private readonly authorization: AuthorizationPort,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<FastifyRequest>();
    const reply = context.switchToHttp().getResponse<FastifyReply>();

    // Cookie-authenticated, state-changing requests must not originate cross-site (defence in depth with SameSite).
    const site = request.headers['sec-fetch-site'];
    if (request.method !== 'GET' && request.method !== 'HEAD' && site === 'cross-site')
      throw new ProblemError('forbidden');

    const token = readSessionCookie(request.headers.cookie);
    const meta = { requestId: String(request.id), correlationId: newId() };
    try {
      const { ctx, rotationDue } = await this.auth.authenticate(token, meta);
      request.auth = ctx;
      if (rotationDue && token !== undefined) {
        try {
          const next = await this.auth.rotate(token, meta);
          void reply.header('set-cookie', serializeSessionCookie(next.token, next.expiresAt));
        } catch {
          // a lost rotation race is harmless: the request is already authenticated and the next one rotates
        }
      }
      const permission = this.reflector.get<string | undefined>(PERMISSION_METADATA, context.getHandler());
      if (permission !== undefined) await this.authorization.require(ctx, permission);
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
