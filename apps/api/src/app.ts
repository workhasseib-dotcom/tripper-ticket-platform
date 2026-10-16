import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { MoneyError, UnsafeJsonError, newId, parseJsonStrictMoney } from '@travel-os/domain-kernel';
import type { Logger } from '@travel-os/observability';
import pg from 'pg';
import { AppModule } from './app.module.js';
import type { AuthPort, AuthorizationPort } from './auth/index.js';
import type { ApiConfig } from './config.js';
import { ProblemFilter } from './problem.filter.js';
import { ProblemError } from './problem.js';

// 1 MiB request bodies (the CONVENTIONS §13 webhook default, applied to every surface); files go to object storage
// through upload URLs, never through JSON bodies.
export const BODY_LIMIT = 1024 * 1024;

/** Headers on every API response: the API serves JSON only, is never framed, never cached by intermediaries. */
const SECURITY_HEADERS: Record<string, string> = {
  'strict-transport-security': 'max-age=63072000; includeSubDomains',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
  'cross-origin-resource-policy': 'same-origin',
  'cache-control': 'no-store',
};

export function createPool(config: ApiConfig): pg.Pool {
  return new pg.Pool({
    connectionString: config.DATABASE_URL,
    max: config.DATABASE_POOL_MAX,
    connectionTimeoutMillis: 2000,
    query_timeout: 5000,
    statement_timeout: 5000,
    application_name: 'travel-os-api',
  });
}

export async function createApp(
  config: ApiConfig,
  logger: Logger,
  pool: pg.Pool,
  auth?: { readonly service: AuthPort; readonly authorization: AuthorizationPort },
): Promise<NestFastifyApplication> {
  // Request logs carry the method and path only: query strings can hold provider verify tokens or link tokens.
  const requestLogger = logger.child(
    {},
    {
      serializers: {
        req: (req: { method?: string; url?: string; id?: unknown }) => ({
          method: req.method,
          path: (req.url ?? '').split('?')[0],
          request_id: req.id,
        }),
      },
    },
  );
  const adapter = new FastifyAdapter({
    loggerInstance: requestLogger,
    bodyLimit: BODY_LIMIT,
    // Request ids are always generated here (UUIDv7); a client-supplied id is never trusted for correlation.
    genReqId: () => newId(),
    requestIdHeader: false,
    trustProxy: false,
    return503OnClosing: true,
  });
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule.register(config, pool, auth),
    adapter,
    {
      logger: ['error', 'warn'],
      bodyParser: false,
    },
  );

  const fastify = app.getHttpAdapter().getInstance();
  fastify.removeAllContentTypeParsers();
  fastify.addContentTypeParser(
    'application/json',
    { parseAs: 'string', bodyLimit: BODY_LIMIT },
    (_req, body, done) => {
      if (body === '') return done(null, undefined);
      try {
        done(null, parseJsonStrictMoney(body as string));
      } catch (error) {
        if (error instanceof MoneyError)
          return done(new ProblemError('non_integer_minor_units', error.message), undefined);
        if (error instanceof UnsafeJsonError) return done(new ProblemError('malformed_request'), undefined);
        return done(new ProblemError('malformed_request', 'body is not valid JSON'), undefined);
      }
    },
  );
  fastify.addHook('onSend', async (request, reply, payload) => {
    reply.header('x-request-id', request.id);
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      if (!reply.hasHeader(name)) reply.header(name, value);
    }
    return payload;
  });

  app.useGlobalFilters(new ProblemFilter(logger));
  app.enableShutdownHooks();
  return app;
}
