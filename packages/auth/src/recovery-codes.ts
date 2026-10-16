import { createHash, randomBytes } from 'node:crypto';
import { base32Encode } from './totp.js';

/** 80-bit random codes (16 base32 characters, shown as XXXX-XXXX-XXXX-XXXX); stored only as domain-separated SHA-256. */
export function generateRecoveryCodes(count: number): string[] {
  return Array.from({ length: count }, () => {
    const raw = base32Encode(randomBytes(10));
    return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}`;
  });
}

export function normalizeRecoveryCode(input: unknown): string | undefined {
  if (typeof input !== 'string') return undefined;
  const code = input.replace(/[\s-]/g, '').toUpperCase();
  return /^[A-Z2-7]{16}$/.test(code) ? code : undefined;
}

export function hashRecoveryCode(normalized: string): Buffer {
  return createHash('sha256').update('recovery-code:v1:').update(normalized).digest();
}
