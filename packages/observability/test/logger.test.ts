import { Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { createLogger } from '../src/index.js';

function capture() {
  const lines: Record<string, unknown>[] = [];
  const destination = new Writable({
    write(chunk: Buffer, _enc, done) {
      lines.push(JSON.parse(chunk.toString()) as Record<string, unknown>);
      done();
    },
  });
  return { lines, destination };
}

describe('logger redaction', () => {
  it('redacts secrets at any depth and in headers', () => {
    const { lines, destination } = capture();
    const log = createLogger({ service: 'test', destination });
    log.info(
      {
        password: 'p1',
        user: { email: 'a@example.test', token: 't1', profile: { passport_number: 'X123' } },
        req: {
          headers: {
            authorization: 'Bearer abc',
            cookie: 'sid=1',
            'set-cookie': 'sid=2',
            'x-request-id': 'r1',
          },
        },
        config: { db: { api_key: 'k1' } },
      },
      'hello',
    );
    const line = JSON.stringify(lines[0]);
    for (const leaked of ['p1', 't1', 'X123', 'Bearer abc', 'sid=1', 'sid=2', 'k1'])
      expect(line).not.toContain(leaked);
    expect(lines[0]).toMatchObject({
      service: 'test',
      level: 'info',
      msg: 'hello',
      req: { headers: { 'x-request-id': 'r1' } },
    });
  });

  it('logs errors without their attached objects', () => {
    const { lines, destination } = capture();
    const log = createLogger({ service: 'test', destination });
    const err = Object.assign(new Error('connection refused'), {
      code: 'ECONNREFUSED',
      client: { connectionParameters: { host: 'db.internal', user: 'app_api' } },
    });
    log.error({ err }, 'failed');
    const line = JSON.stringify(lines[0]);
    expect(lines[0]).toMatchObject({
      err: { type: 'Error', message: 'connection refused', code: 'ECONNREFUSED' },
    });
    expect(line).not.toContain('db.internal');
    expect(line).not.toContain('connectionParameters');
  });
});
