import { describe, expect, it } from 'vitest';
import {
  assertAuditEnvelope,
  assertOutboxEnvelope,
  assertSupportedMembershipRoleScope,
  businessEntityId,
  canTransitionPolicyVersion,
  membershipId,
  tenantId,
} from '../src/index.js';

const A = '01900000-0000-7000-8000-00000000000a';
const B = '01900000-0000-7000-8000-00000000000b';

describe('canonical tenancy identifiers', () => {
  it('brands UUID tenant, business entity and membership identifiers', () => {
    expect(tenantId(A)).toBe(A);
    expect(businessEntityId(B)).toBe(B);
    expect(membershipId(A)).toBe(A);
    expect(() => tenantId('tenant-a')).toThrow(/UUID/);
  });
});

describe('policy version lifecycle', () => {
  it('allows only forward historical transitions', () => {
    expect(canTransitionPolicyVersion('DRAFT', 'APPROVED')).toBe(true);
    expect(canTransitionPolicyVersion('APPROVED', 'ACTIVE')).toBe(true);
    expect(canTransitionPolicyVersion('ACTIVE', 'SUPERSEDED')).toBe(true);
    expect(canTransitionPolicyVersion('ACTIVE', 'DRAFT')).toBe(false);
    expect(canTransitionPolicyVersion('SUPERSEDED', 'ACTIVE')).toBe(false);
  });
});

describe('membership role scopes', () => {
  it('accepts only scopes with a currently provable target model', () => {
    expect(() => assertSupportedMembershipRoleScope('GLOBAL')).not.toThrow();
    expect(() => assertSupportedMembershipRoleScope('ASSIGNED')).not.toThrow();
    expect(() => assertSupportedMembershipRoleScope('OWN')).not.toThrow();
    expect(() => assertSupportedMembershipRoleScope('BRANCH')).toThrow(/reserved/);
    expect(() => assertSupportedMembershipRoleScope('TEAM')).toThrow(/reserved/);
  });
});

describe('canonical event envelopes', () => {
  it('validates audit provenance', () => {
    expect(() =>
      assertAuditEnvelope({
        tenantId: tenantId(A),
        actorType: 'USER',
        action: 'iam.membership.created',
        subjectType: 'iam.entity_membership',
        subjectId: B,
        requestId: A,
        correlationId: B,
        occurredAt: '2026-10-17T00:00:00.000Z',
        metadata: {},
      }),
    ).not.toThrow();
    expect(() =>
      assertAuditEnvelope({
        tenantId: tenantId(A),
        actorType: 'SYSTEM',
        action: 'Invalid Action',
        subjectType: 'tenant',
        requestId: A,
        correlationId: B,
        occurredAt: 'invalid',
        metadata: {},
      }),
    ).toThrow();
  });

  it('validates outbox identity and idempotency fields', () => {
    expect(() =>
      assertOutboxEnvelope({
        tenantId: tenantId(A),
        eventId: B,
        eventType: 'iam.membership.created',
        aggregateType: 'iam.entity_membership',
        aggregateId: A,
        payload: {},
        createdAt: '2026-10-17T00:00:00.000Z',
        idempotencyKey: 'membership-created:a',
      }),
    ).not.toThrow();
    expect(() =>
      assertOutboxEnvelope({
        tenantId: tenantId(A),
        eventId: B,
        eventType: 'iam.membership.created',
        aggregateType: 'iam.entity_membership',
        aggregateId: A,
        payload: {},
        createdAt: '2026-10-17T00:00:00.000Z',
        idempotencyKey: '',
      }),
    ).toThrow(/idempotencyKey/);
  });
});
