import { createLogger } from '@travel-os/observability';
import { loadConfig } from './config.js';
import { run } from './lifecycle.js';

const config = loadConfig();
const logger = createLogger({ service: 'worker', level: config.LOG_LEVEL });

// P0: no consumers yet. P1 adds the outbox relay (role app_relay) and the per-tenant scheduler dispatcher.
const { stopped } = await run([], logger, config.SHUTDOWN_GRACE_MS);
logger.info('worker ready (no consumers in P0)');

// Stay up until a signal stops the services (an orchestrator would otherwise restart a process that exits).
const keepAlive = setInterval(() => undefined, 1 << 30);
await stopped;
clearInterval(keepAlive);
logger.info('worker stopped');
