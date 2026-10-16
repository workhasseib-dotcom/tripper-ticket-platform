/** Every tunable of the authentication subsystem. There are no hidden defaults: callers pass a full policy. */
export interface AuthPolicy {
  /** Session is dropped after this much inactivity. */
  readonly sessionIdleTtlSeconds: number;
  /** Hard cap from login, never extended (the database also caps it at 7 days). */
  readonly sessionAbsoluteTtlSeconds: number;
  /** A session secret older than this is due for rotation (`rotationDue`). */
  readonly sessionRotationIntervalSeconds: number;
  /**
   * A retired session secret presented within this many seconds of its retirement is treated as a benign race
   * between parallel requests (it still authenticates, but cannot rotate). Later presentation = theft signal:
   * the whole session is revoked. 0 disables the leeway (strict reuse detection).
   */
  readonly rotationReuseLeewaySeconds: number;
  /** Lifetime of a password-only session that still owes MFA verification or enrollment. */
  readonly mfaPendingTtlSeconds: number;
  readonly loginMaxFailures: number;
  readonly loginLockSeconds: number;
  readonly mfaMaxFailures: number;
  readonly mfaLockSeconds: number;
  /** Accepted TOTP drift in 30-second steps on each side of the current step (explicit clock window). */
  readonly totpWindowSteps: number;
  readonly totpIssuer: string;
  readonly recoveryCodeCount: number;
  readonly passwordMinLength: number;
  readonly argon2: { readonly memoryKib: number; readonly timeCost: number; readonly parallelism: number };
}

/** OWASP-aligned production baseline (Argon2id m=19 MiB, t=2, p=1 is the documented minimum). */
export const PRODUCTION_AUTH_POLICY: AuthPolicy = {
  sessionIdleTtlSeconds: 30 * 60,
  sessionAbsoluteTtlSeconds: 12 * 60 * 60,
  sessionRotationIntervalSeconds: 15 * 60,
  rotationReuseLeewaySeconds: 10,
  mfaPendingTtlSeconds: 10 * 60,
  loginMaxFailures: 5,
  loginLockSeconds: 15 * 60,
  mfaMaxFailures: 5,
  mfaLockSeconds: 5 * 60,
  totpWindowSteps: 1,
  totpIssuer: 'Travel OS',
  recoveryCodeCount: 10,
  passwordMinLength: 12,
  argon2: { memoryKib: 19456, timeCost: 2, parallelism: 1 },
};

const MAX_SESSION_ABSOLUTE_SECONDS = 7 * 24 * 60 * 60; // mirrors the database cap

export function assertAuthPolicy(p: AuthPolicy): void {
  const positive: [string, number][] = [
    ['sessionIdleTtlSeconds', p.sessionIdleTtlSeconds],
    ['sessionAbsoluteTtlSeconds', p.sessionAbsoluteTtlSeconds],
    ['sessionRotationIntervalSeconds', p.sessionRotationIntervalSeconds],
    ['mfaPendingTtlSeconds', p.mfaPendingTtlSeconds],
    ['loginMaxFailures', p.loginMaxFailures],
    ['loginLockSeconds', p.loginLockSeconds],
    ['mfaMaxFailures', p.mfaMaxFailures],
    ['mfaLockSeconds', p.mfaLockSeconds],
    ['recoveryCodeCount', p.recoveryCodeCount],
    ['argon2.memoryKib', p.argon2.memoryKib],
    ['argon2.timeCost', p.argon2.timeCost],
    ['argon2.parallelism', p.argon2.parallelism],
  ];
  if (!Number.isInteger(p.rotationReuseLeewaySeconds) || p.rotationReuseLeewaySeconds < 0)
    throw new Error('auth policy rotationReuseLeewaySeconds must be a non-negative integer');
  for (const [name, value] of positive)
    if (!Number.isInteger(value) || value < 1)
      throw new Error(`auth policy ${name} must be a positive integer`);
  if (!Number.isInteger(p.totpWindowSteps) || p.totpWindowSteps < 0 || p.totpWindowSteps > 2)
    throw new Error('auth policy totpWindowSteps must be an integer from 0 to 2');
  if (p.sessionAbsoluteTtlSeconds > MAX_SESSION_ABSOLUTE_SECONDS)
    throw new Error('auth policy sessionAbsoluteTtlSeconds exceeds the 7 day database cap');
  if (p.sessionIdleTtlSeconds > p.sessionAbsoluteTtlSeconds)
    throw new Error('auth policy idle TTL cannot exceed the absolute TTL');
  if (p.mfaPendingTtlSeconds > p.sessionAbsoluteTtlSeconds)
    throw new Error('auth policy pending-MFA TTL cannot exceed the absolute TTL');
  if (p.passwordMinLength < 12) throw new Error('auth policy passwordMinLength must be at least 12');
  if (p.recoveryCodeCount < 8 || p.recoveryCodeCount > 20)
    throw new Error('auth policy recoveryCodeCount must be between 8 and 20');
  if (p.totpIssuer.trim() === '' || /[:\n\r]/.test(p.totpIssuer))
    throw new Error('auth policy totpIssuer must be non-empty and contain no colon or newline');
}

/** Encryption keys for TOTP secrets at rest: AES-256-GCM, 32 raw bytes each, addressed by key id. */
export interface SecretKeyRing {
  readonly activeKeyId: string;
  readonly keys: ReadonlyMap<string, Buffer>;
}

const KEY_ID = /^[A-Za-z0-9._-]{1,64}$/;

/**
 * Environment: AUTH_TOTP_KEYS = `id1:<base64 32 bytes>,id2:<base64 32 bytes>` and AUTH_TOTP_ACTIVE_KEY_ID = `id1`.
 * Both are required (no development fallback key, so a missing secret fails closed at startup). Old keys stay in the
 * ring while rows encrypted with them exist (rotation = add a key, switch the active id, re-encrypt, remove).
 */
export function loadSecretKeyRing(env: NodeJS.ProcessEnv = process.env): SecretKeyRing {
  const raw = env['AUTH_TOTP_KEYS'];
  const active = env['AUTH_TOTP_ACTIVE_KEY_ID'];
  if (!raw || !active) throw new Error('invalid configuration: AUTH_TOTP_KEYS, AUTH_TOTP_ACTIVE_KEY_ID');
  const keys = new Map<string, Buffer>();
  for (const entry of raw.split(',')) {
    const idx = entry.indexOf(':');
    const id = entry.slice(0, idx);
    const key = Buffer.from(entry.slice(idx + 1), 'base64');
    if (idx < 1 || !KEY_ID.test(id) || key.length !== 32 || keys.has(id))
      throw new Error('invalid configuration: AUTH_TOTP_KEYS'); // names only, never values
    keys.set(id, key);
  }
  if (!keys.has(active)) throw new Error('invalid configuration: AUTH_TOTP_ACTIVE_KEY_ID');
  return { activeKeyId: active, keys };
}

export function assertKeyRing(ring: SecretKeyRing): void {
  if (!ring.keys.has(ring.activeKeyId)) throw new Error('active key id is not in the key ring');
  for (const [id, key] of ring.keys)
    if (!KEY_ID.test(id) || key.length !== 32) throw new Error('key ring entries must be 32-byte keys');
}
