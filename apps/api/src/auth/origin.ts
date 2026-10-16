import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { ProblemError } from '../problem.js';
import { ALLOWED_ORIGINS } from './tokens.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Browser mutation policy for cookie-authenticated surfaces (login and every session-changing route included).
 * A state-changing request is accepted only when the browser's own headers prove it is same-site:
 *   - `Sec-Fetch-Site`, when sent, must be `same-origin`;
 *   - `Origin`, when sent, must be exactly one of the configured origins (`null` and anything else is refused);
 *   - at least one of the two must be present: browsers always send `Origin` on a cross-origin or POST request, and
 *     non-browser clients use bearer credentials on other surfaces, never this cookie.
 * Together with SameSite=Strict and the JSON-only body parser this closes login CSRF and session-fixation by form post.
 */
export function assertSameOrigin(
  method: string,
  headers: Record<string, string | string[] | undefined>,
  allowedOrigins: readonly string[],
): void {
  if (SAFE_METHODS.has(method)) return;
  const site = headers['sec-fetch-site'];
  const origin = headers['origin'];
  if (Array.isArray(site) || Array.isArray(origin)) throw new ProblemError('forbidden');
  if (site === undefined && origin === undefined) throw new ProblemError('forbidden');
  if (site !== undefined && site !== 'same-origin') throw new ProblemError('forbidden');
  if (origin !== undefined && !allowedOrigins.includes(origin)) throw new ProblemError('forbidden');
}

@Injectable()
export class OriginGuard implements CanActivate {
  constructor(@Inject(ALLOWED_ORIGINS) private readonly allowed: readonly string[]) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<FastifyRequest>();
    assertSameOrigin(request.method, request.headers, this.allowed);
    return true;
  }
}
