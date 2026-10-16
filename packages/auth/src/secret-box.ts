import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import type { SecretKeyRing } from './config.js';

/**
 * AES-256-GCM envelope for TOTP secrets at rest: `0x01 | iv(12) | tag(16) | ciphertext`, with the owning identity
 * and factor bound as additional authenticated data, so a ciphertext copied to another row does not decrypt.
 */
const VERSION = 1;

const aad = (userAccountId: string, factorId: string) =>
  Buffer.from(`totp-secret:v1:${userAccountId}:${factorId}`, 'utf8');

export function sealTotpSecret(
  ring: SecretKeyRing,
  userAccountId: string,
  factorId: string,
  plaintext: Buffer,
): { ciphertext: Buffer; keyId: string } {
  const key = ring.keys.get(ring.activeKeyId);
  if (!key) throw new Error('active encryption key is not available');
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(aad(userAccountId, factorId));
  const body = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return {
    ciphertext: Buffer.concat([Buffer.from([VERSION]), iv, cipher.getAuthTag(), body]),
    keyId: ring.activeKeyId,
  };
}

export function openTotpSecret(
  ring: SecretKeyRing,
  userAccountId: string,
  factorId: string,
  keyId: string,
  envelope: Buffer,
): Buffer {
  const key = ring.keys.get(keyId);
  if (!key) throw new Error('encryption key for this secret is not available');
  if (envelope.length < 30 || envelope[0] !== VERSION) throw new Error('unsupported secret envelope');
  const decipher = createDecipheriv('aes-256-gcm', key, envelope.subarray(1, 13));
  decipher.setAAD(aad(userAccountId, factorId));
  decipher.setAuthTag(envelope.subarray(13, 29));
  return Buffer.concat([decipher.update(envelope.subarray(29)), decipher.final()]);
}
