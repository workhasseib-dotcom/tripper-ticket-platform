import { describe, expect, it } from 'vitest';
import { assertSafeAuditMetadata, decideWithin, evaluateGrants, type GrantRow } from '../src/index.js';

const M1 = '01900000-0000-7000-8000-0000000000c1';
const M2 = '01900000-0000-7000-8000-0000000000c2';
const E1 = '01900000-0000-7000-8000-0000000000e1';

const row = (scope: string, extra: Partial<GrantRow> = {}): GrantRow => ({
  membershipId: M1,
  businessEntityId: E1,
  scope,
  roleRequiresMfa: false,
  permissionRequiresMfa: false,
  ...extra,
});

describe('evaluateGrants (pure policy)', () => {
  it('denies by default', () => {
    expect(evaluateGrants([], {}, true)).toEqual({ allowed: false, reason: 'no_grant' });
  });

  it('GLOBAL grants; OWN and ASSIGNED need matching resource attributes', () => {
    expect(evaluateGrants([row('GLOBAL')], {}, false).allowed).toBe(true);
    expect(evaluateGrants([row('OWN')], {}, false)).toEqual({
      allowed: false,
      reason: 'scope_not_satisfied',
    });
    expect(evaluateGrants([row('OWN')], { ownerMembershipId: M2 }, false).allowed).toBe(false);
    expect(evaluateGrants([row('OWN')], { ownerMembershipId: M1 }, false).allowed).toBe(true);
    expect(evaluateGrants([row('ASSIGNED')], { assignedMembershipIds: [M2] }, false).allowed).toBe(false);
    expect(evaluateGrants([row('ASSIGNED')], { assignedMembershipIds: [M2, M1] }, false).allowed).toBe(true);
  });

  it('BRANCH and TEAM never grant, as stored scope or as requested scope', () => {
    expect(evaluateGrants([row('BRANCH')], {}, true)).toEqual({
      allowed: false,
      reason: 'unsupported_scope',
    });
    expect(evaluateGrants([row('TEAM')], {}, true)).toEqual({ allowed: false, reason: 'unsupported_scope' });
    expect(evaluateGrants([row('SOMETHING_NEW')], {}, true).allowed).toBe(false);
    expect(evaluateGrants([row('GLOBAL')], { requestedScope: 'BRANCH' }, true)).toEqual({
      allowed: false,
      reason: 'unsupported_scope',
    });
    expect(evaluateGrants([row('GLOBAL')], { requestedScope: 'TEAM' }, true).allowed).toBe(false);
    // an unsupported row next to a GLOBAL row does not disturb the GLOBAL grant
    expect(evaluateGrants([row('BRANCH'), row('GLOBAL')], {}, true).allowed).toBe(true);
  });

  it('role or permission MFA flags need MFA assurance', () => {
    expect(evaluateGrants([row('GLOBAL', { roleRequiresMfa: true })], {}, false)).toEqual({
      allowed: false,
      reason: 'mfa_required',
    });
    expect(evaluateGrants([row('GLOBAL', { permissionRequiresMfa: true })], {}, false).allowed).toBe(false);
    expect(evaluateGrants([row('GLOBAL', { permissionRequiresMfa: true })], {}, true).allowed).toBe(true);
  });
});

describe('decideWithin without a database round trip', () => {
  const never = {
    query: () => {
      throw new Error('must not query');
    },
  } as never;

  it('denies unknown permissions before touching the database', async () => {
    for (const p of [
      'no.such.permission',
      '',
      'UPPER.CASE',
      "x'; DROP TABLE iam.role;--",
      '__proto__',
      'constructor',
    ])
      expect(await decideWithin(never, undefined, p)).toEqual({
        allowed: false,
        reason: 'unknown_permission',
      });
  });

  it('denies a missing or partial context before touching the database', async () => {
    expect(await decideWithin(never, undefined, 'customer.read')).toEqual({
      allowed: false,
      reason: 'missing_context',
    });
    expect(await decideWithin(never, {}, 'customer.read')).toEqual({
      allowed: false,
      reason: 'missing_context',
    });
    expect(await decideWithin(never, { tenantId: E1, userAccountId: M1 }, 'customer.read')).toEqual({
      allowed: false,
      reason: 'missing_context',
    });
  });
});

describe('audit metadata guard', () => {
  it('accepts allow-listed keys with short primitive values', () => {
    expect(() =>
      assertSafeAuditMetadata({
        reason: 'invalid_credentials',
        method: 'totp',
        privileged: true,
        recovery_codes_remaining: 3,
        session_id: E1,
      }),
    ).not.toThrow();
  });

  it('refuses unknown keys and secret-shaped values', () => {
    for (const bad of [
      { password: 'x' },
      { token: 'x' },
      { secret: 'x' },
      { recovery_code: 'ABCD-EFGH-IJKL-MNOP' },
      { reason: 'tt1.abc.def.ghi' },
      { reason: 'ABCD-EFGH-IJKL-MNOP' },
      { reason: 'ABCDEFGHIJKLMNOP' },
      { reason: '123456' },
      { reason: '$argon2id$v=19$m=1,t=1,p=1$abc$def' },
      { reason: 'A'.repeat(60) },
      { reason: 'x'.repeat(200) },
      { reason: { nested: true } },
    ])
      expect(() => assertSafeAuditMetadata(bad as Record<string, unknown>), JSON.stringify(bad)).toThrow();
  });
});
