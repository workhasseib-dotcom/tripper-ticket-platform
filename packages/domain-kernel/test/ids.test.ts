import { describe, expect, it } from 'vitest';
import { isUuid, newId } from '../src/index.js';

describe('UUIDv7', () => {
  it('has version 7, variant 10 and the timestamp in the first 48 bits', () => {
    const now = Date.UTC(2026, 9, 1, 12, 0, 0);
    const id = newId(now);
    expect(isUuid(id)).toBe(true);
    expect(id[14]).toBe('7');
    expect(['8', '9', 'a', 'b']).toContain(id[19]);
    expect(parseInt(id.replace(/-/g, '').slice(0, 12), 16)).toBe(now);
  });

  it('sorts by creation time and is unique', () => {
    const a = newId(1_000);
    const b = newId(2_000);
    expect(a < b).toBe(true);
    const many = new Set(Array.from({ length: 2000 }, () => newId()));
    expect(many.size).toBe(2000);
  });

  it('rejects non-canonical forms', () => {
    expect(isUuid('0190A000-0000-7000-8000-000000000000')).toBe(false);
    expect(isUuid('not-a-uuid')).toBe(false);
  });
});
