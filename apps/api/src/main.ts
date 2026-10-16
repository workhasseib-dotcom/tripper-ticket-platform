import {
  AuthService,
  AuthorizationService,
  PRODUCTION_AUTH_POLICY,
  loadSecretKeyRing,
} from '@travel-os/auth';
import { assertRuntimeRole } from '@travel-os/database';
import { createLogger } from '@travel-os/observability';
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

// Authentication fails closed: no TOTP encryption keys, no server (there is no development fallback key).
const authService = new AuthService({ pool, policy: PRODUCTION_AUTH_POLICY, keyRing: loadSecretKeyRing() });
const app = await createApp(config, logger, pool, {
  service: authService,
  authorization: new AuthorizationService(pool),
});
app
  .getHttpAdapter()
  .getInstance()
  .addHook('onClose', async () => pool.end());
await app.listen({ host: config.API_HOST, port: config.API_PORT });
logger.info({ port: config.API_PORT }, 'api listening');
