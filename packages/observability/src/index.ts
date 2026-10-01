import { pino, type DestinationStream, type Logger, type LoggerOptions } from 'pino';

/**
 * Keys never written to logs (16-SECURITY §6): credentials, tokens, session material and identity documents.
 * Redaction is by key at any depth up to three levels and in request headers; values are replaced, not removed.
 */
export const REDACTED_KEYS = [
  'password',
  'passcode',
  'token',
  'access_token',
  'refresh_token',
  'id_token',
  'secret',
  'client_secret',
  'api_key',
  'apiKey',
  'authorization',
  'cookie',
  'set-cookie',
  'otp',
  'passport',
  'passport_number',
  'card_number',
  'cvv',
  'iban',
  'private_key',
] as const;

function redactPaths(): string[] {
  const paths: string[] = [];
  for (const key of REDACTED_KEYS) {
    const k = /^[A-Za-z_$][\w$]*$/.test(key) ? key : `["${key}"]`;
    const join = (prefix: string) => (k.startsWith('[') ? `${prefix}${k}` : `${prefix}.${k}`);
    paths.push(k.startsWith('[') ? k.slice(2, -2) : k, join('*'), join('*.*'), join('*.*.*'));
    paths.push(join('req.headers'), join('res.headers'));
  }
  return paths.map((p) => (p.startsWith('.') ? p.slice(1) : p));
}

export interface LoggerConfig {
  readonly service: string;
  readonly level?: string;
  readonly destination?: DestinationStream;
}

export const REDACTION_PATHS = redactPaths();

/**
 * Errors are logged as type, message, code and stack only. Library errors often carry live objects (a database
 * client with its connection parameters, a request with headers); their enumerable properties never reach logs.
 */
export function serializeError(err: unknown): Record<string, unknown> {
  if (!(err instanceof Error)) return { type: typeof err, message: 'non-error thrown' };
  const code = (err as { code?: unknown }).code;
  return {
    type: err.name,
    message: err.message,
    ...(typeof code === 'string' || typeof code === 'number' ? { code } : {}),
    ...(err.stack === undefined ? {} : { stack: err.stack }),
    ...(err.cause === undefined ? {} : { cause: serializeError(err.cause) }),
  };
}

export function createLogger(config: LoggerConfig): Logger {
  const options: LoggerOptions = {
    level: config.level ?? 'info',
    base: { service: config.service },
    redact: { paths: REDACTION_PATHS, censor: '[REDACTED]' },
    serializers: { err: serializeError, error: serializeError },
    timestamp: pino.stdTimeFunctions.isoTime,
    formatters: { level: (label) => ({ level: label }) },
  };
  return config.destination ? pino(options, config.destination) : pino(options);
}

export type { Logger } from 'pino';
