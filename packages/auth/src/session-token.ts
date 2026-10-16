import { createHash, timingSafeEqual } from 'node:crypto';
import { isUuid } from '@travel-os/domain-kernel';

/**
 * Opaque bearer token: `tt1.<tenant uuid>.<session uuid>.<256-bit secret, base64url>`.
 * The tenant and session ids are routing hints only (they are not secret and carry no authority): the secret's
 * SHA-256 must match a row found under that tenant's RLS before anything is trusted. Only the hash is stored.
 */
const TOKEN = /^tt1\.([0-9a-f-]{36})\.([0-9a-f-]{36})\.([A-Za-z0-9_-]{43})$/;

export interface ParsedSessionToken {
  readonly tenantId: string;
  readonly sessionId: string;
  /** The raw secret: presented to the database as proof, which hashes it itself. */
  readonly secret: Buffer;
}

/** Same derivation the database uses (`sha256('session-secret:v1:' || secret)`); exposed for tests and tooling. */
export function hashSessionSecret(secret: Buffer): Buffer {
  return createHash('sha256').update('session-secret:v1:').update(secret).digest();
}

export function formatSessionToken(tenantId: string, sessionId: string, secret: Buffer): string {
  return `tt1.${tenantId}.${sessionId}.${secret.toString('base64url')}`;
}

export function parseSessionToken(token: unknown): ParsedSessionToken | undefined {
  if (typeof token !== 'string' || token.length > 200) return undefined;
  const m = TOKEN.exec(token);
  if (!m) return undefined;
  const [, tenantId, sessionId, encoded] = m;
  if (!tenantId || !sessionId || !encoded || !isUuid(tenantId) || !isUuid(sessionId)) return undefined;
  const secret = Buffer.from(encoded, 'base64url');
  if (secret.length !== 32) return undefined;
  return { tenantId, sessionId, secret };
}

export function constantTimeEqual(a: Buffer, b: Buffer): boolean {
  return a.length === b.length && timingSafeEqual(a, b);
}
