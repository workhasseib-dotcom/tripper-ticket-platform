import type { Logger } from '@travel-os/observability';

export interface Service {
  readonly name: string;
  start(): Promise<void>;
  /** Stop taking new work and finish in-flight work; jobs are idempotent, so an interrupted job is retried. */
  stop(): Promise<void>;
}

/**
 * Starts services in order and stops them in reverse on SIGTERM/SIGINT, bounded by a grace period
 * (the orchestrator kills the process after it). Returns `shutdown` (the same path as a signal) and `stopped`,
 * which resolves once shutdown has finished.
 */
export async function run(
  services: readonly Service[],
  logger: Logger,
  graceMs: number,
  signals: NodeJS.EventEmitter = process,
): Promise<{ shutdown: () => Promise<void>; stopped: Promise<void> }> {
  const started: Service[] = [];
  for (const s of services) {
    await s.start();
    started.push(s);
    logger.info({ service: s.name }, 'started');
  }
  let stopping: Promise<void> | undefined;
  let markStopped: () => void = () => undefined;
  const stopped = new Promise<void>((resolve) => {
    markStopped = resolve;
  });
  const shutdown = () => {
    stopping ??= (async () => {
      logger.info('shutting down');
      const timer = new Promise<'timeout'>((resolve) =>
        setTimeout(() => resolve('timeout'), graceMs).unref(),
      );
      const all = (async () => {
        for (const s of [...started].reverse()) {
          try {
            await s.stop();
          } catch (err) {
            logger.error({ err, service: s.name }, 'stop failed');
          }
        }
        return 'done' as const;
      })();
      if ((await Promise.race([all, timer])) === 'timeout') logger.warn('grace period elapsed');
      markStopped();
    })();
    return stopping;
  };
  signals.once('SIGTERM', () => void shutdown());
  signals.once('SIGINT', () => void shutdown());
  return { shutdown, stopped };
}
