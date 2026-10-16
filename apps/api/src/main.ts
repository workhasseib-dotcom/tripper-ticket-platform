import {
  AuthService,
  AuthorizationService,
  PRODUCTION_AUTH_POLICY,
  loadSecretKeyRing,
} from '@travel-os/auth';
import { assertRuntimeRole } from '@travel-os/database';
import { createLogger } from '@travel-os/observability';
import pg from 'pg';
import { createApp, createPool } from './app.js';
import { loadConfig } from './config.js';

const config = loadConfig();
const logger = createLogger({ service: 'api', level: config.LOG_LEVEL });
const pool = createPool(config);
pool.on('error', (err) => logger.error({ err }, 'idle database client error'));

// Never serve with an administrator or a role that bypasses row-level security.
try {
  await assertRuntimeRole(pool, 'app_api');
} catch (err) {
  logger.fatal({ err }, 'refusing to start');
  await pool.end();
  process.exit(1);
}

// Authentication fails closed: no TOTP encryption keys, no auth role connection or no allowed origin means no server.
// Sessions and credentials are reached only through the separate `app_auth` DATABASE role, never the business pool
// above. This process holds BOTH pools, so the separation covers SQL compromise of app_api, not code execution here:
// a dedicated auth process is mandatory pre-production hardening (OQ-M1B-10).
const allowedOrigins = (config.AUTH_ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((o) => o.trim())
  .filter((o) => /^https:\/\/[^/\s]+$/.test(o));
if (!config.AUTH_DATABASE_URL || allowedOrigins.length === 0) {
  logger.fatal('refusing to start: AUTH_DATABASE_URL and AUTH_ALLOWED_ORIGINS (https origins) are required');
  await pool.end();
  process.exit(1);
}
const authPool = new pg.Pool({
  connectionString: config.AUTH_DATABASE_URL,
  max: 5,
  connectionTimeoutMillis: 2000,
  query_timeout: 5000,
  statement_timeout: 5000,
  application_name: 'travel-os-api-auth',
});
authPool.on('error', (err) => logger.error({ err }, 'idle auth database client error'));
try {
  await assertRuntimeRole(authPool, 'app_auth');
} catch (err) {
  logger.fatal({ err }, 'refusing to start');
  await pool.end();
  await authPool.end();
  process.exit(1);
}
const authService = new AuthService({
  pool: authPool,
  policy: PRODUCTION_AUTH_POLICY,
  keyRing: loadSecretKeyRing(),
});
const app = await createApp(config, logger, pool, {
  service: authService,
  authorization: new AuthorizationService(pool),
  allowedOrigins,
});
app
  .getHttpAdapter()
  .getInstance()
  .addHook('onClose', async () => {
    await pool.end();
    await authPool.end();
  });
await app.listen({ host: config.API_HOST, port: config.API_PORT });
logger.info({ port: config.API_PORT }, 'api listening');
