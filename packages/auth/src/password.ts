import { hash, verify } from '@node-rs/argon2';
import { InvalidRequestError } from './errors.js';
import type { AuthPolicy } from './config.js';

// @node-rs/argon2 declares Algorithm as an ambient const enum, which isolated module builds cannot import.
const ARGON2ID = 2;
const MAX_PASSWORD_BYTES = 1024;

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  /** Constant work: always runs a verification, against a dummy hash when `encoded` is undefined. */
  verify(encoded: string | undefined, password: string): Promise<boolean>;
  needsRehash(encoded: string): boolean;
}

/** Argon2id (PHC string, per-hash random salt) — the library generates salt and encodes parameters. */
export function createPasswordHasher(params: AuthPolicy['argon2']): PasswordHasher {
  const options = {
    algorithm: ARGON2ID,
    memoryCost: params.memoryKib,
    timeCost: params.timeCost,
    parallelism: params.parallelism,
  } as const;
  // Verified when the account does not exist so that unknown and known accounts cost the same.
  let dummy: Promise<string> | undefined;
  const dummyHash = () => (dummy ??= hash(`unused-${Math.random()}-${Date.now()}`, options));
  return {
    hash: (password) => hash(password, options),
    async verify(encoded, password) {
      const target = encoded ?? (await dummyHash());
      const ok = await verify(target, password).catch(() => false); // malformed stored hash: fail closed
      return encoded !== undefined && ok;
    },
    needsRehash(encoded) {
      const m = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$/.exec(encoded);
      if (!m) return true;
      return (
        Number(m[1]) !== params.memoryKib ||
        Number(m[2]) !== params.timeCost ||
        Number(m[3]) !== params.parallelism
      );
    },
  };
}

/**
 * New-password policy (NIST SP 800-63B style: length over composition). A breached-password corpus check is not
 * included in M1-B (recorded as an open question), so only length, byte cap and trivial-value checks apply.
 */
export function assertAcceptablePassword(
  password: string,
  policy: AuthPolicy,
  context: { email?: string } = {},
): void {
  if ([...password].length < policy.passwordMinLength)
    throw new InvalidRequestError(`password must be at least ${policy.passwordMinLength} characters`);
  if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES)
    throw new InvalidRequestError('password is too long');
  if (password.trim() === '') throw new InvalidRequestError('password must not be blank');
  if (new Set(password).size < 4) throw new InvalidRequestError('password is too repetitive');
  if (context.email !== undefined && password.toLowerCase() === context.email.toLowerCase())
    throw new InvalidRequestError('password must differ from the e-mail address');
}

export function isPlausiblePasswordInput(password: unknown): password is string {
  return (
    typeof password === 'string' &&
    password.length > 0 &&
    Buffer.byteLength(password, 'utf8') <= MAX_PASSWORD_BYTES
  );
}
