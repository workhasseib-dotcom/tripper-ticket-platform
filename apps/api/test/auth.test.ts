import { Writable } from 'node:stream';
import {
  ForbiddenError,
  InvalidCredentialsError,
  InvalidRequestError,
  StepUpRequiredError,
  UnauthenticatedError,
  SessionProof,
  type AuthContext,
} from '@travel-os/auth';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { newId } from '@travel-os/domain-kernel';
import { createLogger } from '@travel-os/observability';
import type { InjectOptions } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import {
  AuthGuard,
  AuthenticatedOnly,
  RequirePermission,
  SESSION_COOKIE,
  clearSessionCookie,
  readSessionCookie,
  serializeSessionCookie,
} from '../src/auth/index.js';
import type { AuthPort, AuthorizationPort } from '../src/auth/index.js';
import { loadConfig } from '../src/config.js';

const TENANT_A = newId();
const TENANT_SPOOF = newId();
const USER = newId();
const TOKEN_GOOD = 'tt1.good';
const ctx: AuthContext = {
  userAccountId: USER,
  tenantId: TENANT_A,
  sessionId: newId(),
  membershipId: newId(),
  businessEntityId: newId(),
  requestId: newId(),
  correlationId: newId(),
  assurance: 'MFA',
  mfaRequired: true,
  mfaEnrollmentRequired: false,
};

const ORIGIN = 'https://console.example.test';
const proofFor = (secret = 'a') => new SessionProof(TENANT_A, ctx.sessionId, Buffer.alloc(32, secret));

const calls: { fn: string; token?: unknown; meta?: { requestId: string; correlationId: string } }[] = [];
let rotationDue = false;
let loginMode: 'ok' | 'bad' | 'mfa' = 'ok';
const required: string[] = [];

const service: AuthPort = {
  async login(input, meta) {
    calls.push({ fn: 'login', meta });
    if (loginMode === 'bad' || input.password === 'bad') throw new InvalidCredentialsError();
    return {
      token: 'tt1.new-session-token',
      sessionId: ctx.sessionId,
      expiresAt: new Date(Date.now() + 600_000),
      status: loginMode === 'mfa' ? 'MFA_REQUIRED' : 'AUTHENTICATED',
    };
  },
  async authenticate(token, meta) {
    calls.push({ fn: 'authenticate', token, meta });
    if (token === TOKEN_GOOD)
      return {
        ctx: { ...ctx, requestId: meta.requestId, correlationId: meta.correlationId },
        proof: proofFor(),
        rotationDue,
        expiresAt: new Date(Date.now() + 600_000),
      };
    throw new UnauthenticatedError();
  },
  async rotate() {
    return {
      token: 'tt1.rotated',
      sessionId: ctx.sessionId,
      expiresAt: new Date(Date.now() + 600_000),
      proof: proofFor('b'),
    };
  },
  async logout() {
    calls.push({ fn: 'logout' });
  },
  async verifyMfa(_session, proof) {
    calls.push({ fn: 'verifyMfa' });
    if ('totp' in proof && proof.totp === '000000') throw new InvalidCredentialsError();
    return {
      token: 'tt1.verified',
      sessionId: ctx.sessionId,
      expiresAt: new Date(Date.now() + 600_000),
      proof: proofFor('c'),
    };
  },
  async beginTotpEnrollment() {
    return { factorId: newId(), secretBase32: 'JBSWY3DPEHPK3PXP', otpauthUri: 'otpauth://totp/x' };
  },
  async confirmTotpEnrollment() {
    return {
      token: 'tt1.up',
      sessionId: ctx.sessionId,
      expiresAt: new Date(Date.now() + 600_000),
      recoveryCodes: ['AAAA-BBBB-CCCC-DDDD'],
      proof: proofFor('d'),
    };
  },
  async changePassword(_session, current) {
    if (current === 'wrong') throw new InvalidCredentialsError();
    if (current === 'stepup') throw new StepUpRequiredError();
    if (current === 'weak') throw new InvalidRequestError('password is too short');
  },
};
const authorization: AuthorizationPort = {
  async require(c, permission) {
    required.push(`${c.tenantId}:${permission}`);
    if (permission !== 'customer.read') throw new ForbiddenError('no_grant');
    return { membershipId: ctx.membershipId ?? '', businessEntityId: ctx.businessEntityId ?? '' };
  },
};

const logLines: string[] = [];
let app: NestFastifyApplication;

beforeAll(async () => {
  const config = loadConfig({
    DATABASE_URL: 'postgres://app_api@127.0.0.1:5544/travel_os',
    NODE_ENV: 'test',
  });
  const destination = new Writable({
    write(chunk: Buffer, _enc, done) {
      logLines.push(chunk.toString());
      done();
    },
  });
  const pool = { query: async () => ({ rows: [] }) } as unknown as pg.Pool;
  app = await createApp(
    config,
    createLogger({ service: 'api-auth-test', level: 'info', destination }),
    pool,
    { service, authorization, allowedOrigins: [ORIGIN] },
  );
  const fastify = app.getHttpAdapter().getInstance();
  await app.init();
  await fastify.ready();
});
afterAll(async () => {
  await app?.close();
});

const inject = (opts: InjectOptions) => {
  const headers = { ...(opts.headers as Record<string, string> | undefined) };
  const unsafe = (opts.method ?? 'GET') !== 'GET';
  if (unsafe && headers['origin'] === undefined && headers['sec-fetch-site'] === undefined)
    headers['origin'] = ORIGIN;
  return app
    .getHttpAdapter()
    .getInstance()
    .inject({ ...opts, headers });
};
const authed = (extra: InjectOptions = {}): InjectOptions => ({
  method: 'GET',
  url: '/auth/session',
  headers: { cookie: `${SESSION_COOKIE}=${TOKEN_GOOD}` },
  ...extra,
});

describe('session cookie', () => {
  it('is Secure, HttpOnly, SameSite=Strict, host-bound and short-lived', () => {
    const c = serializeSessionCookie('tt1.abc', new Date(Date.now() + 120_000));
    expect(c).toMatch(
      /^__Host-tt_session=tt1\.abc; Max-Age=(119|120); Path=\/; Secure; HttpOnly; SameSite=Strict$/,
    );
    expect(c).not.toMatch(/Domain=/i);
    expect(clearSessionCookie()).toContain('Max-Age=0');
  });

  it('reads exactly one cookie value and refuses ambiguity', () => {
    expect(readSessionCookie(`a=1; ${SESSION_COOKIE}=tok; b=2`)).toBe('tok');
    expect(readSessionCookie(`${SESSION_COOKIE}=one; ${SESSION_COOKIE}=two`)).toBeUndefined();
    expect(readSessionCookie('other=1')).toBeUndefined();
    expect(readSessionCookie(undefined)).toBeUndefined();
  });
});

describe('POST /auth/login', () => {
  const login = (body: unknown) =>
    inject({
      method: 'POST',
      url: '/auth/login',
      payload: JSON.stringify(body),
      headers: { 'content-type': 'application/json' },
    });

  it('sets the session only as a cookie, never in the body', async () => {
    loginMode = 'ok';
    const res = await login({ email: 'a@example.test', password: 'pw-pw-pw-pw-1', tenant: 'tenant-a' });
    expect(res.statusCode).toBe(200);
    expect(String(res.headers['set-cookie'])).toContain(`${SESSION_COOKIE}=tt1.new-session-token`);
    expect(res.body).not.toContain('tt1.');
    expect(res.json()).toMatchObject({ status: 'AUTHENTICATED' });
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('answers every credential failure with the same 401 problem and no cookie', async () => {
    const a = await login({ email: 'a@example.test', password: 'bad', tenant: 'tenant-a' });
    loginMode = 'bad';
    const b = await login({ email: 'nobody@example.test', password: 'whatever-1234', tenant: 'nope' });
    loginMode = 'ok';
    for (const r of [a, b]) {
      expect(r.statusCode).toBe(401);
      expect(r.json()).toMatchObject({ code: 'unauthenticated' });
      expect(r.headers['set-cookie']).toBeUndefined();
    }
    expect(Object.keys(a.json()).sort()).toEqual(Object.keys(b.json()).sort());
    expect(a.json().detail).toBeUndefined();
  });

  it('rejects malformed bodies and unknown fields (including a client-supplied tenant id) with 422', async () => {
    for (const body of [
      {},
      { email: 'a', password: 'b' },
      { email: 'a@x.test', password: 'p', tenant: 't', tenant_id: TENANT_SPOOF },
      { email: 1, password: 'p', tenant: 't' },
    ]) {
      const r = await login(body);
      expect(r.statusCode).toBe(422);
      expect(r.json()).toMatchObject({ code: 'validation_failed' });
    }
  });

  it('never logs the password or the session token', () => {
    const all = logLines.join('\n');
    expect(all).not.toContain('pw-pw-pw-pw-1');
    expect(all).not.toContain('tt1.new-session-token');
  });
});

describe('AuthGuard and the authenticated request context', () => {
  it('derives the context from the session only and ignores client-supplied tenant identifiers', async () => {
    const res = await inject(
      authed({
        url: `/auth/session?tenant_id=${TENANT_SPOOF}`,
        headers: {
          cookie: `${SESSION_COOKIE}=${TOKEN_GOOD}`,
          'x-tenant-id': TENANT_SPOOF,
          'x-business-entity-id': newId(),
          'x-request-id': 'attacker',
          'x-correlation-id': 'attacker',
        },
      }),
    );
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body).toMatchObject({
      user_account_id: USER,
      tenant_id: TENANT_A,
      session_id: ctx.sessionId,
      membership_id: ctx.membershipId,
      business_entity_id: ctx.businessEntityId,
      assurance: 'MFA',
    });
    expect(body.tenant_id).not.toBe(TENANT_SPOOF);
    expect(body.request_id).toBe(res.headers['x-request-id']); // server-generated request id
    expect(body.request_id).not.toBe('attacker');
    expect(body.correlation_id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7/);
    const seen = calls.filter((c) => c.fn === 'authenticate').at(-1);
    expect(seen?.meta?.requestId).toBe(body.request_id);
  });

  it('answers 401 without a session, with a forged one, and clears a rejected cookie', async () => {
    const none = await inject({ method: 'GET', url: '/auth/session' });
    expect(none.statusCode).toBe(401);
    expect(none.headers['set-cookie']).toBeUndefined();
    const forged = await inject({
      method: 'GET',
      url: '/auth/session',
      headers: { cookie: `${SESSION_COOKIE}=tt1.forged` },
    });
    expect(forged.statusCode).toBe(401);
    expect(forged.json()).toMatchObject({ code: 'unauthenticated' });
    expect(String(forged.headers['set-cookie'])).toContain('Max-Age=0');
    // the old cookie name without the __Host- prefix is not a session
    const wrongName = await inject({
      method: 'GET',
      url: '/auth/session',
      headers: { cookie: `tt_session=${TOKEN_GOOD}` },
    });
    expect(wrongName.statusCode).toBe(401);
  });

  it('refuses cross-site state-changing requests', async () => {
    const res = await inject({
      method: 'POST',
      url: '/auth/logout',
      headers: { cookie: `${SESSION_COOKIE}=${TOKEN_GOOD}`, 'sec-fetch-site': 'cross-site' },
    });
    expect(res.statusCode).toBe(403);
    expect(calls.some((c) => c.fn === 'logout')).toBe(false);
  });

  it('rotates the cookie when the session is due', async () => {
    rotationDue = true;
    try {
      const res = await inject(authed());
      expect(res.statusCode).toBe(200);
      expect(String(res.headers['set-cookie'])).toContain(`${SESSION_COOKIE}=tt1.rotated`);
    } finally {
      rotationDue = false;
    }
  });

  it('logout clears the cookie', async () => {
    const res = await inject(authed({ method: 'POST', url: '/auth/logout' }));
    expect(res.statusCode).toBe(204);
    expect(String(res.headers['set-cookie'])).toContain('Max-Age=0');
    expect(calls.some((c) => c.fn === 'logout')).toBe(true);
  });
});

describe('MFA and password endpoints', () => {
  const post = (url: string, body: unknown, cookie = `${SESSION_COOKIE}=${TOKEN_GOOD}`) =>
    inject({
      method: 'POST',
      url,
      payload: JSON.stringify(body),
      headers: { 'content-type': 'application/json', cookie },
    });

  it('verifies MFA with the pending cookie and swaps in the rotated one', async () => {
    const ok = await post('/auth/mfa/verify', { totp: '123456' }, `${SESSION_COOKIE}=${TOKEN_GOOD}`);
    expect(ok.statusCode).toBe(200);
    expect(String(ok.headers['set-cookie'])).toContain('tt1.verified');
    const bad = await post('/auth/mfa/verify', { totp: '000000' });
    expect(bad.statusCode).toBe(401);
    expect((await post('/auth/mfa/verify', { totp: '1', recovery_code: 'x' })).statusCode).toBe(422);
    expect((await post('/auth/mfa/verify', {})).statusCode).toBe(422);
  });

  it('returns the TOTP secret and recovery codes only in the one-time enrollment responses', async () => {
    const e = await post('/auth/mfa/totp/enroll', {});
    expect(e.statusCode).toBe(200);
    expect(e.json()).toMatchObject({ secret: 'JBSWY3DPEHPK3PXP' });
    const c = await post('/auth/mfa/totp/confirm', { code: '123456' });
    expect(c.json().recovery_codes).toEqual(['AAAA-BBBB-CCCC-DDDD']);
    expect(String(c.headers['set-cookie'])).toContain('tt1.up');
    const all = logLines.join('\n');
    expect(all).not.toContain('JBSWY3DPEHPK3PXP');
    expect(all).not.toContain('AAAA-BBBB-CCCC-DDDD');
  });

  it('maps change-password outcomes onto the closed problem codes', async () => {
    const ok = await post('/auth/password/change', { current_password: 'a', new_password: 'b' });
    expect(ok.statusCode).toBe(204); // every session ended: the cookie is cleared, the user logs in again
    expect(String(ok.headers['set-cookie'])).toContain('Max-Age=0');
    expect(
      (await post('/auth/password/change', { current_password: 'wrong', new_password: 'b' })).json(),
    ).toMatchObject({ code: 'unauthenticated' });
    expect(
      (await post('/auth/password/change', { current_password: 'stepup', new_password: 'b' })).json(),
    ).toMatchObject({ status: 403, code: 'step_up_required' });
    expect(
      (await post('/auth/password/change', { current_password: 'weak', new_password: 'b' })).json(),
    ).toMatchObject({ status: 422, code: 'validation_failed' });
    expect(
      (await post('/auth/password/change', { current_password: 'a', new_password: 'b' }, 'x=1')).statusCode,
    ).toBe(401);
  });
});

describe('AuthGuard is deny-by-default', () => {
  class Probe {
    @RequirePermission('customer.read')
    allowed(): void {}
    @RequirePermission('booking.cancel')
    denied(): void {}
    @AuthenticatedOnly()
    selfService(): void {}
    plain(): void {}
    @RequirePermission('customer.read')
    @AuthenticatedOnly()
    ambiguous(): void {}
  }
  class Unmarked {
    method(): void {}
  }
  const run = async (
    handler: () => void,
    headers: Record<string, string>,
    opts: { method?: string; cls?: new () => object } = {},
  ) => {
    const reply = { header: () => reply };
    const request = { method: opts.method ?? 'GET', url: '/x', id: newId(), headers };
    const context = {
      switchToHttp: () => ({ getRequest: () => request, getResponse: () => reply }),
      getHandler: () => handler,
      getClass: () => opts.cls ?? Probe,
    } as unknown as Parameters<AuthGuard['canActivate']>[0];
    const result = await new AuthGuard(service, authorization, [ORIGIN]).canActivate(context);
    return { result, request: request as { auth?: AuthContext; authSession?: unknown } };
  };
  const cookie = { cookie: `${SESSION_COOKIE}=${TOKEN_GOOD}` };

  it('enforces @RequirePermission with the AUTHENTICATED tenant, even if the request names another', async () => {
    required.length = 0;
    const r = await run(Probe.prototype.allowed, { ...cookie, 'x-tenant-id': TENANT_SPOOF });
    expect(r.result).toBe(true);
    expect(r.request.auth?.tenantId).toBe(TENANT_A);
    await expect(run(Probe.prototype.denied, cookie)).rejects.toMatchObject({
      code: 'forbidden',
      status: 403,
    });
    expect(required).toEqual([`${TENANT_A}:customer.read`, `${TENANT_A}:booking.cancel`]);
    await expect(run(Probe.prototype.allowed, {})).rejects.toMatchObject({
      code: 'unauthenticated',
      status: 401,
    });
  });

  it('lets an explicit @AuthenticatedOnly route through without consulting the permission engine', async () => {
    required.length = 0;
    expect((await run(Probe.prototype.selfService, cookie)).result).toBe(true);
    expect(required).toEqual([]);
    await expect(run(Probe.prototype.selfService, {})).rejects.toMatchObject({ status: 401 });
  });

  it('fails closed when permission metadata is absent, before any authentication', async () => {
    calls.length = 0;
    await expect(run(Probe.prototype.plain, cookie)).rejects.toMatchObject({
      code: 'internal_error',
      status: 500,
    });
    await expect(run(Unmarked.prototype.method, cookie, { cls: Unmarked })).rejects.toMatchObject({
      code: 'internal_error',
    });
    await expect(run(Probe.prototype.ambiguous, cookie)).rejects.toMatchObject({ code: 'internal_error' });
    expect(calls.filter((c) => c.fn === 'authenticate')).toEqual([]);
  });

  it('an unknown permission key still denies (the authorization port is consulted and refuses)', async () => {
    class Unknown {
      @RequirePermission('made.up.permission')
      m(): void {}
    }
    await expect(run(Unknown.prototype.m, cookie, { cls: Unknown })).rejects.toMatchObject({ status: 403 });
  });

  it('applies the browser mutation policy before authenticating a state-changing request', async () => {
    calls.length = 0;
    await expect(run(Probe.prototype.selfService, cookie, { method: 'POST' })).rejects.toMatchObject({
      status: 403,
    });
    await expect(
      run(Probe.prototype.selfService, { ...cookie, origin: ORIGIN }, { method: 'POST' }),
    ).resolves.toBeDefined();
    expect(calls.filter((c) => c.fn === 'authenticate')).toHaveLength(1);
  });
});

describe('browser mutation origin policy (login and session-changing routes)', () => {
  const body = JSON.stringify({ email: 'a@example.test', password: 'pw-pw-pw-pw-1', tenant: 'tenant-a' });
  const post = (url: string, headers: Record<string, string>, payload = body) =>
    app
      .getHttpAdapter()
      .getInstance()
      .inject({ method: 'POST', url, payload, headers: { 'content-type': 'application/json', ...headers } });

  it('refuses login CSRF: no Origin/Sec-Fetch-Site, foreign, null, or cross-site requests', async () => {
    calls.length = 0;
    for (const headers of [
      {},
      { origin: 'https://evil.example.test' },
      { origin: 'null' },
      { origin: ORIGIN, 'sec-fetch-site': 'cross-site' },
      { 'sec-fetch-site': 'same-site' },
      { 'sec-fetch-site': 'none' },
      { origin: `${ORIGIN}.evil.test` },
    ]) {
      const r = await post('/auth/login', headers);
      expect(r.statusCode, JSON.stringify(headers)).toBe(403);
      expect(r.headers['set-cookie']).toBeUndefined();
    }
    expect(calls.some((c) => c.fn === 'login')).toBe(false);
  });

  it('accepts the configured origin and same-origin fetches', async () => {
    expect((await post('/auth/login', { origin: ORIGIN })).statusCode).toBe(200);
    expect((await post('/auth/login', { origin: ORIGIN, 'sec-fetch-site': 'same-origin' })).statusCode).toBe(
      200,
    );
    expect((await post('/auth/login', { 'sec-fetch-site': 'same-origin' })).statusCode).toBe(200);
  });

  it('protects every session-changing route, not only login', async () => {
    const cookie = `${SESSION_COOKIE}=${TOKEN_GOOD}`;
    for (const url of [
      '/auth/logout',
      '/auth/mfa/verify',
      '/auth/mfa/totp/enroll',
      '/auth/mfa/totp/confirm',
      '/auth/password/change',
    ]) {
      const r = await post(url, { cookie, origin: 'https://evil.example.test' }, '{}');
      expect(r.statusCode, url).toBe(403);
    }
  });

  it('does not restrict safe methods', async () => {
    const r = await inject(authed());
    expect(r.statusCode).toBe(200);
  });
});
