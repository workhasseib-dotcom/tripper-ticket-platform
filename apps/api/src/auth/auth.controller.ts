import { Body, Controller, Get, HttpCode, Inject, Post, Req, Res, UseGuards } from '@nestjs/common';
import { newId } from '@travel-os/domain-kernel';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { ProblemError } from '../problem.js';
import type { AuthPort } from './auth.port.js';
import { AuthGuard, AuthenticatedOnly, toProblem } from './auth.guard.js';
import { OriginGuard } from './origin.js';
import { clearSessionCookie, serializeSessionCookie } from './cookie.js';
import { AUTH_SERVICE } from './tokens.js';

const loginBody = z.strictObject({
  email: z.string().max(320),
  password: z.string().max(1024),
  tenant: z.string().max(63),
  business_entity_id: z.uuid().optional(),
});
const mfaBody = z.union([
  z.strictObject({ totp: z.string().max(16) }),
  z.strictObject({ recovery_code: z.string().max(40) }),
]);
const codeBody = z.strictObject({ code: z.string().max(16) });
const passwordBody = z.strictObject({
  current_password: z.string().max(1024),
  new_password: z.string().max(1024),
});

function parse<T>(schema: z.ZodType<T>, body: unknown): T {
  const r = schema.safeParse(body);
  if (!r.success) throw new ProblemError('validation_failed', 'request body is invalid');
  return r.data;
}

/**
 * /auth surface. Session tokens travel only in the HttpOnly cookie, never in a response body. Responses reveal the
 * login state (authenticated / MFA needed) and nothing about why a login failed.
 */
@Controller('auth')
@UseGuards(OriginGuard)
export class AuthController {
  constructor(@Inject(AUTH_SERVICE) private readonly auth: AuthPort) {}

  private meta(request: FastifyRequest) {
    return { requestId: String(request.id), correlationId: newId() };
  }

  @Post('login')
  @HttpCode(200)
  async login(
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
    @Body() body: unknown,
  ): Promise<{ status: string; expires_at: string }> {
    const input = parse(loginBody, body);
    try {
      const r = await this.auth.login(
        {
          email: input.email,
          password: input.password,
          tenantSlug: input.tenant,
          ...(input.business_entity_id ? { businessEntityId: input.business_entity_id } : {}),
        },
        this.meta(request),
      );
      void reply.header('set-cookie', serializeSessionCookie(r.token, r.expiresAt));
      return { status: r.status, expires_at: r.expiresAt.toISOString() };
    } catch (error) {
      throw toProblem(error);
    }
  }

  /** Completes a password-only session that owes MFA (the guard accepts pending sessions; the database decides). */
  @Post('mfa/verify')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  @AuthenticatedOnly()
  async verifyMfa(
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
    @Body() body: unknown,
  ): Promise<{ status: 'AUTHENTICATED'; expires_at: string }> {
    const input = parse(mfaBody, body);
    if (!request.authSession) throw new ProblemError('unauthenticated');
    try {
      const issued = await this.auth.verifyMfa(
        request.authSession,
        'totp' in input ? { totp: input.totp } : { recoveryCode: input.recovery_code },
      );
      void reply.header('set-cookie', serializeSessionCookie(issued.token, issued.expiresAt));
      return { status: 'AUTHENTICATED', expires_at: issued.expiresAt.toISOString() };
    } catch (error) {
      throw toProblem(error);
    }
  }

  @Get('session')
  @UseGuards(AuthGuard)
  @AuthenticatedOnly()
  session(@Req() request: FastifyRequest): Record<string, unknown> {
    const a = request.auth;
    if (!a) throw new ProblemError('unauthenticated');
    return {
      user_account_id: a.userAccountId,
      tenant_id: a.tenantId,
      session_id: a.sessionId,
      membership_id: a.membershipId ?? null,
      business_entity_id: a.businessEntityId ?? null,
      assurance: a.assurance,
      mfa_required: a.mfaRequired,
      mfa_enrollment_required: a.mfaEnrollmentRequired,
      request_id: a.requestId,
      correlation_id: a.correlationId,
    };
  }

  @Post('logout')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  @AuthenticatedOnly()
  async logout(
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<void> {
    if (!request.authSession) throw new ProblemError('unauthenticated');
    try {
      await this.auth.logout(request.authSession);
    } catch (error) {
      throw toProblem(error);
    }
    void reply.header('set-cookie', clearSessionCookie());
  }

  @Post('mfa/totp/enroll')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  @AuthenticatedOnly()
  async enroll(
    @Req() request: FastifyRequest,
  ): Promise<{ factor_id: string; secret: string; otpauth_uri: string }> {
    if (!request.authSession) throw new ProblemError('unauthenticated');
    try {
      const e = await this.auth.beginTotpEnrollment(request.authSession);
      return { factor_id: e.factorId, secret: e.secretBase32, otpauth_uri: e.otpauthUri };
    } catch (error) {
      throw toProblem(error);
    }
  }

  @Post('mfa/totp/confirm')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  @AuthenticatedOnly()
  async confirm(
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
    @Body() body: unknown,
  ): Promise<{ recovery_codes: string[]; expires_at: string }> {
    const { code } = parse(codeBody, body);
    if (!request.authSession) throw new ProblemError('unauthenticated');
    try {
      const r = await this.auth.confirmTotpEnrollment(request.authSession, code);
      void reply.header('set-cookie', serializeSessionCookie(r.token, r.expiresAt));
      return { recovery_codes: r.recoveryCodes, expires_at: r.expiresAt.toISOString() };
    } catch (error) {
      throw toProblem(error);
    }
  }

  /** Ends every session of the user (all tenants) and clears the cookie: the user logs in again with the new password. */
  @Post('password/change')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  @AuthenticatedOnly()
  async changePassword(
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
    @Body() body: unknown,
  ): Promise<void> {
    const input = parse(passwordBody, body);
    if (!request.authSession) throw new ProblemError('unauthenticated');
    try {
      await this.auth.changePassword(request.authSession, input.current_password, input.new_password);
    } catch (error) {
      throw toProblem(error);
    }
    void reply.header('set-cookie', clearSessionCookie());
  }
}
