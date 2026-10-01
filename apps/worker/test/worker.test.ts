import { EventEmitter } from 'node:events';
import { createLogger } from '@travel-os/observability';
import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';
import { run, type Service } from '../src/lifecycle.js';

const logger = createLogger({ service: 'worker-test', level: 'silent' });

describe('lifecycle', () => {
  it('starts in order and stops in reverse on SIGTERM, once', async () => {
    const log: string[] = [];
    const svc = (name: string): Service => ({
      name,
      start: async () => void log.push(`start ${name}`),
      stop: async () => void log.push(`stop ${name}`),
    });
    const signals = new EventEmitter();
    const { shutdown, stopped } = await run([svc('a'), svc('b')], logger, 1000, signals);
    signals.emit('SIGTERM');
    await stopped;
    await shutdown();
    expect(log).toEqual(['start a', 'start b', 'stop b', 'stop a']);
  });

  it('does not wait past the grace period', async () => {
    const hang: Service = {
      name: 'hang',
      start: async () => undefined,
      stop: () => new Promise(() => undefined),
    };
    const { shutdown } = await run([hang], logger, 1000, new EventEmitter());
    const t = Date.now();
    await shutdown();
    expect(Date.now() - t).toBeLessThan(3000);
  });
});

describe('configuration', () => {
  it('requires the worker database and redis URLs', () => {
    expect(() => loadConfig({})).toThrow(/WORKER_DATABASE_URL.*REDIS_URL/);
    expect(
      loadConfig({ WORKER_DATABASE_URL: 'postgres://x@h/db', REDIS_URL: 'redis://h:6380' }).SHUTDOWN_GRACE_MS,
    ).toBe(25_000);
  });
});
