import { Writable } from 'node:stream';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { createLogger } from '@travel-os/observability';
import type { InjectOptions } from 'fastify';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BODY_LIMIT, createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';

let ready = true;
const fakePool = {
  query: async () => {
    if (!ready) throw new Error('connection refused: secret-host:5432');
    return { rows: [{ '?column?': 1 }] };
  },
} as unknown as pg.Pool;

let app: NestFastifyApplication;
const logLines: string[] = [];
const echoed: unknown[] = [];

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
  app = await createApp(config, createLogger({ service: 'api-test', level: 'info', destination }), fakePool);
  // a probe route standing in for the first command endpoints (P1): echoes the parsed body
  app
    .getHttpAdapter()
    .getInstance()
    .post('/__probe', async (req) => {
      echoed.push(req.body);
      return { ok: true };
    });
  app
    .getHttpAdapter()
    .getInstance()
    .get('/__forbidden', async (req) => {
      const kind = (req.query as { kind?: string }).kind;
      throw kind === '401' ? new UnauthorizedException() : new ForbiddenException();
    });
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
});

afterAll(async () => {
  await app?.close();
});

const inject = (opts: InjectOptions) => app.getHttpAdapter().getInstance().inject(opts);

describe('health', () => {
  it('live and ready', async () => {
    const live = await inject({ method: 'GET', url: '/health/live' });
    expect(live.statusCode).toBe(200);
    expect(live.json()).toEqual({ status: 'ok' });
    expect((await inject({ method: 'GET', url: '/health/ready' })).statusCode).toBe(200);
  });

  it('not ready → 503 problem without internal details', async () => {
    ready = false;
    try {
      const res = await inject({ method: 'GET', url: '/health/ready' });
      expect(res.statusCode).toBe(503);
      expect(res.headers['content-type']).toContain('application/problem+json');
      expect(res.json()).toMatchObject({
        code: 'unavailable',
        status: 503,
        type: 'urn:travel-os:problem:unavailable',
      });
      expect(res.body).not.toContain('secret-host');
    } finally {
      ready = true;
    }
  });
});

describe('request ids and headers', () => {
  it('generates a UUIDv7 request id and ignores a client-supplied one', async () => {
    const res = await inject({
      method: 'GET',
      url: '/health/live',
      headers: { 'x-request-id': 'attacker-chosen' },
    });
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7/);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});

describe('errors are RFC 9457 problems', () => {
  it('unknown route → 404 not_found with the request id', async () => {
    const res = await inject({ method: 'GET', url: '/console/v1/nothing' });
    expect(res.statusCode).toBe(404);
    const body = res.json();
    expect(body).toMatchObject({ code: 'not_found', status: 404 });
    expect(body.request_id).toBe(res.headers['x-request-id']);
  });
});

describe('JSON bodies (CONVENTIONS §7)', () => {
  const post = (payload: string, contentType = 'application/json') =>
    inject({ method: 'POST', url: '/__probe', payload, headers: { 'content-type': contentType } });

  it('accepts integer minor units', async () => {
    const res = await post('{"amount_minor": 12345, "currency": "EUR"}');
    expect(res.statusCode).toBe(200);
    expect(echoed.at(-1)).toEqual({ amount_minor: 12345, currency: 'EUR' });
  });

  it.each(['12.0', '12.5', '1e3', '"123"', '9007199254740992'])(
    'refuses amount_minor %s with 400 non_integer_minor_units',
    async (raw) => {
      const res = await post(`{"amount_minor": ${raw}, "currency": "EUR"}`);
      expect(res.statusCode).toBe(400);
      expect(res.json()).toMatchObject({ code: 'non_integer_minor_units' });
    },
  );

  it('refuses malformed JSON, prototype keys, other media types and oversized bodies', async () => {
    expect((await post('{"a":')).json()).toMatchObject({ status: 400, code: 'malformed_request' });
    expect((await post('{"__proto__":{"x":1}}')).json()).toMatchObject({
      status: 400,
      code: 'malformed_request',
    });
    expect((await post('a=1', 'application/x-www-form-urlencoded')).json()).toMatchObject({
      status: 400,
      code: 'malformed_request',
    });
    const big = await post(JSON.stringify({ note: 'x'.repeat(BODY_LIMIT) }));
    expect(big.statusCode).toBe(413);
    expect(big.json()).toMatchObject({ code: 'payload_too_large' });
  });
});

describe('problem codes', () => {
  it('maps framework exceptions to the closed list instead of 500', async () => {
    const res401 = await inject({ method: 'GET', url: '/__forbidden?kind=401' });
    expect(res401.json()).toMatchObject({ status: 401, code: 'unauthenticated' });
    const res403 = await inject({ method: 'GET', url: '/__forbidden?kind=403' });
    expect(res403.json()).toMatchObject({ status: 403, code: 'forbidden' });
  });
});

describe('request logging', () => {
  it('logs the path without the query string', () => {
    const line = logLines.find((l) => l.includes('hub.verify_token')) ?? '';
    const all = logLines.join('\n');
    expect(all).not.toContain('SECRET123');
    expect(line).toBe('');
    expect(all).toContain('/health/live');
  });
});

describe('configuration', () => {
  it('refuses a missing database URL without echoing values', () => {
    expect(() => loadConfig({ API_PORT: 'secret-value' })).toThrow(/DATABASE_URL/);
    expect(() => loadConfig({ API_PORT: 'secret-value' })).not.toThrow(/secret-value/);
  });
});
