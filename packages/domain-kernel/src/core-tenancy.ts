import { isUuid } from './ids.js';

declare const tenantIdBrand: unique symbol;
declare const businessEntityIdBrand: unique symbol;
declare const membershipIdBrand: unique symbol;

export type TenantId = string & { readonly [tenantIdBrand]: true };
export type BusinessEntityId = string & { readonly [businessEntityIdBrand]: true };
export type MembershipId = string & { readonly [membershipIdBrand]: true };

function brandedId<T extends string>(label: string, value: string): T {
  if (!isUuid(value)) throw new TypeError(`${label} must be a UUID`);
  return value as T;
}

export const tenantId = (value: string): TenantId => brandedId<TenantId>('tenant_id', value);
export const businessEntityId = (value: string): BusinessEntityId =>
  brandedId<BusinessEntityId>('business_entity_id', value);
export const membershipId = (value: string): MembershipId => brandedId<MembershipId>('membership_id', value);

export const POLICY_VERSION_STATES = ['DRAFT', 'APPROVED', 'ACTIVE', 'SUPERSEDED'] as const;
export type PolicyVersionState = (typeof POLICY_VERSION_STATES)[number];

export const MEMBERSHIP_ROLE_SCOPES = ['GLOBAL', 'BRANCH', 'TEAM', 'ASSIGNED', 'OWN'] as const;
export type MembershipRoleScope = (typeof MEMBERSHIP_ROLE_SCOPES)[number];
export const SUPPORTED_MEMBERSHIP_ROLE_SCOPES = ['GLOBAL', 'ASSIGNED', 'OWN'] as const;
export type SupportedMembershipRoleScope = (typeof SUPPORTED_MEMBERSHIP_ROLE_SCOPES)[number];

export function assertSupportedMembershipRoleScope(
  value: MembershipRoleScope,
): asserts value is SupportedMembershipRoleScope {
  if (!(SUPPORTED_MEMBERSHIP_ROLE_SCOPES as readonly string[]).includes(value))
    throw new TypeError(`${value} membership role scope is reserved until its target model exists`);
}

const POLICY_TRANSITIONS: Readonly<Record<PolicyVersionState, readonly PolicyVersionState[]>> = {
  DRAFT: ['APPROVED'],
  APPROVED: ['ACTIVE'],
  ACTIVE: ['SUPERSEDED'],
  SUPERSEDED: [],
};

export function canTransitionPolicyVersion(from: PolicyVersionState, to: PolicyVersionState): boolean {
  return POLICY_TRANSITIONS[from].includes(to);
}

export interface AuditEnvelope {
  readonly tenantId: TenantId;
  readonly actorType: 'USER' | 'SYSTEM' | 'INTEGRATION' | 'AI';
  readonly action: string;
  readonly subjectType: string;
  readonly subjectId?: string;
  readonly requestId: string;
  readonly correlationId: string;
  readonly occurredAt: string;
  readonly metadata: Readonly<Record<string, unknown>>;
}

export interface OutboxEnvelope {
  readonly tenantId: TenantId;
  readonly eventId: string;
  readonly eventType: string;
  readonly aggregateType: string;
  readonly aggregateId: string;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly createdAt: string;
  readonly idempotencyKey?: string;
}

const KEY = /^[a-z][a-z0-9_.-]{1,127}$/;

function assertKey(label: string, value: string): void {
  if (!KEY.test(value)) throw new TypeError(`${label} is not a canonical key`);
}

function assertTimestamp(label: string, value: string): void {
  if (!Number.isFinite(Date.parse(value))) throw new TypeError(`${label} must be an ISO timestamp`);
}

export function assertAuditEnvelope(value: AuditEnvelope): void {
  tenantId(value.tenantId);
  assertKey('action', value.action);
  assertKey('subjectType', value.subjectType);
  if (value.subjectId !== undefined && !isUuid(value.subjectId))
    throw new TypeError('subjectId must be a UUID');
  if (!isUuid(value.requestId)) throw new TypeError('requestId must be a UUID');
  if (!isUuid(value.correlationId)) throw new TypeError('correlationId must be a UUID');
  assertTimestamp('occurredAt', value.occurredAt);
}

export function assertOutboxEnvelope(value: OutboxEnvelope): void {
  tenantId(value.tenantId);
  if (!isUuid(value.eventId)) throw new TypeError('eventId must be a UUID');
  assertKey('eventType', value.eventType);
  assertKey('aggregateType', value.aggregateType);
  if (!isUuid(value.aggregateId)) throw new TypeError('aggregateId must be a UUID');
  if (value.idempotencyKey !== undefined && value.idempotencyKey.length === 0)
    throw new TypeError('idempotencyKey must not be empty');
  assertTimestamp('createdAt', value.createdAt);
}
