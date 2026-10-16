import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  PRODUCTION_AUTH_POLICY,
  assertAcceptablePassword,
  assertAuthPolicy,
  base32Encode,
  createPasswordHasher,
  formatSessionToken,
  generateRecoveryCodes,
  hashRecoveryCode,
  hashSessionSecret,
  hotp,
  loadSecretKeyRing,
  normalizeRecoveryCode,
  normalizeTotpCode,
  openTotpSecret,
  otpauthUri,
  parseSessionToken,
  sealTotpSecret,
  totpStep,
  verifyTotp,
} from '../src/index.js';

const TENANT = '01900000-0000-7000-8000-00000000000a';
const SESSION = '01900000-0000-7000-8000-00000000000b';
const RFC_SECRET = Buffer.from('12345678901234567890', 'ascii');

describe('TOTP (RFC 4226 / RFC 6238)', () => {
  it('matches the RFC 4226 HOTP vectors', () => {
    const expected = [
      '755224',
      '287082',
      '359152',
      '969429',
      '338314',
      '254676',
      '287922',
      '162583',
      '399871',
      '520489',
    ];
    expected.forEach((code, counter) => expect(hotp(RFC_SECRET, counter)).toBe(code));
  });

  it('matches the RFC 6238 SHA-1 vectors (8 digits)', () => {
    const vectors: [number, string][] = [
      [59, '94287082'],
      [1111111109, '07081804'],
      [1111111111, '14050471'],
      [1234567890, '89005924'],
      [2000000000, '69279037'],
    ];
    for (const [seconds, code] of vectors) expect(hotp(RFC_SECRET, totpStep(seconds * 1000), 8)).toBe(code);
  });

  it('applies an explicit clock window and reports the matched step', () => {
    const now = 1_700_000_000_000;
    const step = totpStep(now);
    const at = (s: number) => hotp(RFC_SECRET, s);
    expect(verifyTotp(RFC_SECRET, at(step), now, 1)).toBe(step);
    expect(verifyTotp(RFC_SECRET, at(step - 1), now, 1)).toBe(step - 1);
    expect(verifyTotp(RFC_SECRET, at(step + 1), now, 1)).toBe(step + 1);
    expect(verifyTotp(RFC_SECRET, at(step - 2), now, 1)).toBeUndefined();
    expect(verifyTotp(RFC_SECRET, at(step + 2), now, 1)).toBeUndefined();
    expect(verifyTotp(RFC_SECRET, at(step - 1), now, 0)).toBeUndefined();
    expect(verifyTotp(RFC_SECRET, at(step), now, 0)).toBe(step);
  });

  it('rejects malformed codes without computing anything', () => {
    for (const bad of ['', '12345', '1234567', 'abcdef', 12345, null, undefined, '12 34 5'])
      expect(verifyTotp(RFC_SECRET, bad, 1_700_000_000_000, 1)).toBeUndefined();
    expect(normalizeTotpCode('123 456')).toBe('123456');
    expect(normalizeTotpCode('123-456')).toBe('123456');
  });

  it('encodes base32 (RFC 4648) and builds an otpauth URI without secrets elsewhere', () => {
    expect(base32Encode(Buffer.from('foobar'))).toBe('MZXW6YTBOI');
    const uri = otpauthUri(RFC_SECRET, 'Travel OS', 'user@example.test');
    expect(uri).toContain('secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
    expect(uri).toContain('algorithm=SHA1');
    expect(uri).toContain('digits=6');
    expect(uri).toContain('period=30');
  });
});

describe('TOTP secret box (AES-256-GCM)', () => {
  const ring = {
    activeKeyId: 'k1',
    keys: new Map([
      ['k1', randomBytes(32)],
      ['k0', randomBytes(32)],
    ]),
  };
  const user = '01900000-0000-7000-8000-0000000000a1';
  const factor = '01900000-0000-7000-8000-0000000000f1';

  it('round-trips and never stores the plaintext', () => {
    const secret = randomBytes(20);
    const { ciphertext, keyId } = sealTotpSecret(ring, user, factor, secret);
    expect(keyId).toBe('k1');
    expect(ciphertext.includes(secret)).toBe(false);
    expect(openTotpSecret(ring, user, factor, keyId, ciphertext).equals(secret)).toBe(true);
  });

  it('binds the ciphertext to its identity, factor, key and integrity', () => {
    const { ciphertext } = sealTotpSecret(ring, user, factor, randomBytes(20));
    expect(() =>
      openTotpSecret(ring, '01900000-0000-7000-8000-0000000000a2', factor, 'k1', ciphertext),
    ).toThrow();
    expect(() =>
      openTotpSecret(ring, user, '01900000-0000-7000-8000-0000000000f2', 'k1', ciphertext),
    ).toThrow();
    expect(() => openTotpSecret(ring, user, factor, 'k0', ciphertext)).toThrow();
    expect(() => openTotpSecret(ring, user, factor, 'missing', ciphertext)).toThrow();
    const tampered = Buffer.from(ciphertext);
    tampered[tampered.length - 1] = (tampered[tampered.length - 1] ?? 0) ^ 1;
    expect(() => openTotpSecret(ring, user, factor, 'k1', tampered)).toThrow();
  });

  it('uses a fresh nonce per seal', () => {
    const s = randomBytes(20);
    expect(
      sealTotpSecret(ring, user, factor, s).ciphertext.equals(
        sealTotpSecret(ring, user, factor, s).ciphertext,
      ),
    ).toBe(false);
  });

  it('has no fallback key: configuration fails closed and never echoes values', () => {
    expect(() => loadSecretKeyRing({})).toThrow(/AUTH_TOTP_KEYS/);
    expect(() => loadSecretKeyRing({ AUTH_TOTP_KEYS: 'k1:c2hvcnQ=', AUTH_TOTP_ACTIVE_KEY_ID: 'k1' })).toThrow(
      /AUTH_TOTP_KEYS$/,
    );
    const good = randomBytes(32).toString('base64');
    expect(() => loadSecretKeyRing({ AUTH_TOTP_KEYS: `k1:${good}`, AUTH_TOTP_ACTIVE_KEY_ID: 'k2' })).toThrow(
      /ACTIVE/,
    );
    const ok = loadSecretKeyRing({ AUTH_TOTP_KEYS: `k1:${good}`, AUTH_TOTP_ACTIVE_KEY_ID: 'k1' });
    expect(ok.activeKeyId).toBe('k1');
  });
});

describe('session tokens', () => {
  it('round-trips and carries the secret only as an opaque proof (the database stores its hash)', () => {
    const secret = randomBytes(32);
    const token = formatSessionToken(TENANT, SESSION, secret);
    const parsed = parseSessionToken(token);
    expect(parsed?.tenantId).toBe(TENANT);
    expect(parsed?.sessionId).toBe(SESSION);
    expect(parsed?.secret.equals(secret)).toBe(true);
    expect(hashSessionSecret(secret).includes(secret)).toBe(false);
    expect(hashSessionSecret(secret).length).toBe(32);
  });

  it('rejects malformed, truncated, oversized and non-string tokens', () => {
    const good = formatSessionToken(TENANT, SESSION, randomBytes(32));
    for (const bad of [
      '',
      'garbage',
      good.slice(0, -1),
      `${good}A`,
      good.replace('tt1.', 'tt2.'),
      good.replace(TENANT, 'not-a-uuid-not-a-uuid-not-a-uuid-123456'),
      `${good}${'A'.repeat(300)}`,
      null,
      undefined,
      42,
      {},
    ])
      expect(parseSessionToken(bad)).toBeUndefined();
  });
});

describe('recovery codes', () => {
  it('generates unique 80-bit codes that normalize and hash deterministically', () => {
    const codes = generateRecoveryCodes(10);
    expect(new Set(codes).size).toBe(10);
    for (const c of codes) {
      expect(c).toMatch(/^[A-Z2-7]{4}(-[A-Z2-7]{4}){3}$/);
      const n = normalizeRecoveryCode(c.toLowerCase());
      expect(n).toBeDefined();
      expect(hashRecoveryCode(n ?? '').length).toBe(32);
      expect(hashRecoveryCode(n ?? '').equals(hashRecoveryCode(normalizeRecoveryCode(c) ?? ''))).toBe(true);
    }
    expect(normalizeRecoveryCode('short')).toBeUndefined();
    expect(normalizeRecoveryCode(1)).toBeUndefined();
  });
});

describe('passwords (Argon2id)', () => {
  const hasher = createPasswordHasher({ memoryKib: 1024, timeCost: 1, parallelism: 1 });

  it('hashes with Argon2id, salts every hash and verifies', async () => {
    const a = await hasher.hash('correct horse battery');
    const b = await hasher.hash('correct horse battery');
    expect(a).toMatch(/^\$argon2id\$v=19\$m=1024,t=1,p=1\$/);
    expect(a).not.toBe(b);
    expect(a).not.toContain('correct horse');
    expect(await hasher.verify(a, 'correct horse battery')).toBe(true);
    expect(await hasher.verify(a, 'wrong')).toBe(false);
  });

  it('fails closed on a missing or malformed stored hash, still doing the work for a missing one', async () => {
    expect(await hasher.verify(undefined, 'anything')).toBe(false);
    expect(await hasher.verify('not-a-hash', 'anything')).toBe(false);
  });

  it('flags hashes made with other parameters for transparent upgrade', async () => {
    const weaker = createPasswordHasher({ memoryKib: 512, timeCost: 1, parallelism: 1 });
    expect(hasher.needsRehash(await weaker.hash('x'.repeat(14)))).toBe(true);
    expect(hasher.needsRehash(await hasher.hash('x'.repeat(14)))).toBe(false);
    expect(hasher.needsRehash('$2b$10$abc')).toBe(true);
  });

  it('enforces the new-password policy', () => {
    const p = PRODUCTION_AUTH_POLICY;
    expect(() => assertAcceptablePassword('short', p)).toThrow(/at least 12/);
    expect(() => assertAcceptablePassword('            ', p)).toThrow();
    expect(() => assertAcceptablePassword('aaaaaaaaaaaaaaaa', p)).toThrow(/repetitive/);
    expect(() => assertAcceptablePassword('x'.repeat(2000) + 'abcd', p)).toThrow(/too long/);
    expect(() => assertAcceptablePassword('Correct-Horse-9', p, { email: 'a@b.test' })).not.toThrow();
  });
});

describe('auth policy validation', () => {
  it('accepts the production baseline and refuses unsafe settings', () => {
    expect(() => assertAuthPolicy(PRODUCTION_AUTH_POLICY)).not.toThrow();
    const bad = (patch: Partial<typeof PRODUCTION_AUTH_POLICY>) =>
      assertAuthPolicy({ ...PRODUCTION_AUTH_POLICY, ...patch });
    expect(() => bad({ totpWindowSteps: 5 })).toThrow();
    expect(() => bad({ passwordMinLength: 6 })).toThrow();
    expect(() => bad({ sessionAbsoluteTtlSeconds: 8 * 86400 })).toThrow();
    expect(() => bad({ sessionIdleTtlSeconds: 13 * 3600 })).toThrow();
    expect(() => bad({ loginMaxFailures: 0 })).toThrow();
    expect(() => bad({ rotationReuseLeewaySeconds: -1 })).toThrow();
  });
});
