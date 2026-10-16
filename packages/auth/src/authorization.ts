import type { ClientBase, Pool } from 'pg';
import { permissions as PERMISSION_CATALOGUE } from '@travel-os/contracts';
import { isUuid } from '@travel-os/domain-kernel';
import { writeTenantAudit } from './audit.js';
import { inTenant, isCompleteContext, tenantScope, type AuthContext } from './context.js';
import { ForbiddenError, StepUpRequiredError } from './errors.js';

/**
 * IAM enforcement over the M1-A model: user_account → entity_membership → membership_role → role →
 * role_permission → permission. Deny by default: every branch that is not an explicit grant ends in DENY.
 */

const PERMISSION_KEY = /^[a-z][a-z0-9_.-]{1,127}$/;

/**
 * What the caller asks about. It deliberately carries NO ownership or assignment data: OWN and ASSIGNED grants are
 * decided from attributes the server reads itself, through a registered `ResourceAttributeResolver`, inside the same
 * tenant transaction (RLS-scoped database state). A record is named by (type, id); an unknown type or a record that is
 * not visible in the tenant is a denial. Until a module registers a resolver, OWN and ASSIGNED never grant.
 */
export interface ResourceRef {
  /** Entity-level check. For a named record the entity comes from the resolver; a different value here is a denial. */
  readonly businessEntityId?: string;
  readonly resource?: { readonly type: string; readonly id: string };
  /** Scope a caller claims to need; BRANCH and TEAM are unsupported and always denied. */
  readonly requestedScope?: string;
}

/** Authoritative attributes of one record, read from tenant database state by a module-owned resolver. */
export interface ResolvedResource {
  readonly businessEntityId: string;
  readonly ownerMembershipId?: string;
  readonly assignedMembershipIds?: readonly string[];
}

export interface ResourceAttributeResolver {
  /** Must read through `db` (the caller's tenant transaction) so RLS applies; undefined = not visible/not found. */
  resolve(db: ClientBase, tenantId: string, resourceId: string): Promise<ResolvedResource | undefined>;
}

export class ResourceResolvers {
  readonly #byType = new Map<string, ResourceAttributeResolver>();
  register(type: string, resolver: ResourceAttributeResolver): this {
    if (!PERMISSION_KEY.test(type)) throw new Error('resource type must be a canonical key');
    if (this.#byType.has(type)) throw new Error(`resource type ${type} already has a resolver`);
    this.#byType.set(type, resolver);
    return this;
  }
  get(type: string): ResourceAttributeResolver | undefined {
    return this.#byType.get(type);
  }
}

/** Attributes the policy may use. Only this module constructs them, from a resolver or from nothing. */
export interface TrustedAttributes {
  readonly ownerMembershipId?: string;
  readonly assignedMembershipIds?: readonly string[];
  readonly requestedScope?: string;
}

export type DenyReason =
  | 'unknown_permission'
  | 'missing_context'
  | 'tenant_context_mismatch'
  | 'mfa_enrollment_required'
  | 'mfa_required'
  | 'missing_entity'
  | 'wrong_entity_scope'
  | 'unsupported_scope'
  | 'no_grant'
  | 'scope_not_satisfied'
  | 'unknown_resource_type'
  | 'resource_not_found';

export type Decision =
  | { readonly allowed: true; readonly membershipId: string; readonly businessEntityId: string }
  | { readonly allowed: false; readonly reason: DenyReason };

export interface GrantRow {
  readonly membershipId: string;
  readonly businessEntityId: string;
  readonly scope: string;
  readonly roleRequiresMfa: boolean;
  readonly permissionRequiresMfa: boolean;
}

const NO_RESOLVERS = new ResourceResolvers();

const deny = (reason: DenyReason): Decision => ({ allowed: false, reason });

/**
 * Pure evaluation of grant rows against a resource (unit-testable without a database). Rows with BRANCH/TEAM or any
 * unknown scope never grant. Returns the first row whose scope is satisfied.
 */
export function evaluateGrants(
  rows: readonly GrantRow[],
  resource: TrustedAttributes,
  assuranceIsMfa: boolean,
): Decision {
  if (resource.requestedScope === 'BRANCH' || resource.requestedScope === 'TEAM')
    return deny('unsupported_scope');
  if (rows.length === 0) return deny('no_grant');
  let sawUnsupported = false;
  let sawUnsatisfied = false;
  let sawMfaGap = false;
  for (const row of rows) {
    let satisfied: boolean;
    switch (row.scope) {
      case 'GLOBAL':
        satisfied = true;
        break;
      case 'OWN':
        satisfied =
          resource.ownerMembershipId !== undefined && resource.ownerMembershipId === row.membershipId;
        break;
      case 'ASSIGNED':
        satisfied = resource.assignedMembershipIds?.includes(row.membershipId) === true;
        break;
      default:
        sawUnsupported = true; // BRANCH, TEAM and anything unknown
        continue;
    }
    if (!satisfied) {
      sawUnsatisfied = true;
      continue;
    }
    if ((row.roleRequiresMfa || row.permissionRequiresMfa) && !assuranceIsMfa) {
      sawMfaGap = true;
      continue;
    }
    return { allowed: true, membershipId: row.membershipId, businessEntityId: row.businessEntityId };
  }
  if (sawMfaGap) return deny('mfa_required');
  if (sawUnsatisfied) return deny('scope_not_satisfied');
  return sawUnsupported ? deny('unsupported_scope') : deny('no_grant');
}

/** True when the identity holds any active role assignment that demands MFA (role flag or a permission's flag). */
export async function isPrivilegedUser(
  db: ClientBase,
  tenantId: string,
  userAccountId: string,
): Promise<boolean> {
  const { rows } = await db.query<{ privileged: boolean }>(
    `SELECT EXISTS (
       SELECT 1
       FROM iam.entity_membership m
       JOIN iam.membership_role mr
         ON mr.tenant_id = m.tenant_id AND mr.membership_id = m.id AND mr.business_entity_id = m.business_entity_id
       JOIN iam.role r ON r.tenant_id = mr.tenant_id AND r.id = mr.role_id
       WHERE m.tenant_id = $1 AND m.user_account_id = $2 AND m.status = 'ACTIVE' AND r.status = 'ACTIVE'
         AND (r.requires_mfa OR EXISTS (
               SELECT 1 FROM iam.role_permission rp
               JOIN iam.permission p ON p.key = rp.permission_key
               WHERE rp.tenant_id = r.tenant_id AND rp.role_id = r.id AND p.requires_mfa))
     ) AS privileged`,
    [tenantId, userAccountId],
  );
  return rows[0]?.privileged === true;
}

/**
 * Decides one permission for one authenticated context inside the caller's open tenant transaction. Never throws for
 * a policy outcome; callers (or `requireWithin`) turn a denial into `ForbiddenError`.
 */
export async function decideWithin(
  db: ClientBase,
  ctx: Partial<AuthContext> | undefined,
  permission: string,
  resource: ResourceRef = {},
  resolvers: ResourceResolvers = NO_RESOLVERS,
): Promise<Decision> {
  if (
    typeof permission !== 'string' ||
    !PERMISSION_KEY.test(permission) ||
    !Object.hasOwn(PERMISSION_CATALOGUE, permission)
  )
    return deny('unknown_permission');
  if (!isCompleteContext(ctx)) return deny('missing_context');

  // The transaction's tenant context must be the authenticated tenant; anything else is a wiring error → deny.
  const current = await db.query<{ tenant: string | null }>('SELECT sys.current_tenant_id() AS tenant');
  const tenantInTx = current.rows[0]?.tenant ?? null;
  if (tenantInTx === null) return deny('missing_context');
  if (tenantInTx !== ctx.tenantId) return deny('tenant_context_mismatch');

  if (ctx.mfaEnrollmentRequired) return deny('mfa_enrollment_required');
  const assuranceIsMfa = ctx.assurance === 'MFA';
  // Live check: roles granted after login still force MFA for this session.
  if (!assuranceIsMfa && (ctx.mfaRequired || (await isPrivilegedUser(db, ctx.tenantId, ctx.userAccountId))))
    return deny('mfa_required');

  let attrs: TrustedAttributes =
    resource.requestedScope === undefined ? {} : { requestedScope: resource.requestedScope };
  let entity = resource.businessEntityId ?? ctx.businessEntityId;
  if (resource.resource !== undefined) {
    const resolver = resolvers.get(resource.resource.type);
    if (!resolver) return deny('unknown_resource_type');
    if (!isUuid(resource.resource.id)) return deny('resource_not_found');
    const resolved = await resolver.resolve(db, ctx.tenantId, resource.resource.id);
    if (!resolved || !isUuid(resolved.businessEntityId)) return deny('resource_not_found');
    if (resource.businessEntityId !== undefined && resource.businessEntityId !== resolved.businessEntityId)
      return deny('wrong_entity_scope');
    entity = resolved.businessEntityId;
    attrs = {
      ...attrs,
      ...(resolved.ownerMembershipId === undefined ? {} : { ownerMembershipId: resolved.ownerMembershipId }),
      ...(resolved.assignedMembershipIds === undefined
        ? {}
        : { assignedMembershipIds: resolved.assignedMembershipIds }),
    };
  }
  if (entity === undefined || !isUuid(entity)) return deny('missing_entity');
  if (ctx.businessEntityId !== undefined && entity !== ctx.businessEntityId)
    return deny('wrong_entity_scope');

  const { rows } = await db.query<{
    membership_id: string;
    business_entity_id: string;
    scope: string;
    role_mfa: boolean;
    permission_mfa: boolean;
  }>(
    `SELECT mr.membership_id, mr.business_entity_id, mr.scope, r.requires_mfa AS role_mfa,
            p.requires_mfa AS permission_mfa
     FROM iam.entity_membership m
     JOIN iam.membership_role mr
       ON mr.tenant_id = m.tenant_id AND mr.membership_id = m.id AND mr.business_entity_id = m.business_entity_id
     JOIN iam.role r ON r.tenant_id = mr.tenant_id AND r.id = mr.role_id
     JOIN iam.role_permission rp ON rp.tenant_id = r.tenant_id AND rp.role_id = r.id
     JOIN iam.permission p ON p.key = rp.permission_key
     JOIN tenancy.business_entity be ON be.tenant_id = m.tenant_id AND be.id = m.business_entity_id
     WHERE m.tenant_id = $1 AND m.user_account_id = $2 AND m.business_entity_id = $3
       AND m.status = 'ACTIVE' AND r.status = 'ACTIVE' AND be.status = 'ACTIVE'
       AND rp.permission_key = $4
       AND ($5::uuid IS NULL OR m.id = $5::uuid)
     ORDER BY mr.id`,
    [ctx.tenantId, ctx.userAccountId, entity, permission, ctx.membershipId ?? null],
  );
  const decision = evaluateGrants(
    rows.map((r) => ({
      membershipId: r.membership_id,
      businessEntityId: r.business_entity_id,
      scope: r.scope,
      roleRequiresMfa: r.role_mfa,
      permissionRequiresMfa: r.permission_mfa,
    })),
    attrs,
    assuranceIsMfa,
  );
  return decision;
}

/** Records the denial in the tenant audit trail (permission key only when it is a well-formed key). */
export async function auditDenial(
  db: ClientBase,
  ctx: AuthContext,
  permission: string,
  reason: DenyReason,
  resource: ResourceRef,
): Promise<void> {
  await writeTenantAudit(
    db,
    {
      tenantId: ctx.tenantId,
      userAccountId: ctx.userAccountId,
      ...(ctx.membershipId === undefined ? {} : { membershipId: ctx.membershipId }),
      requestId: ctx.requestId,
      correlationId: ctx.correlationId,
    },
    'auth.authorization.denied',
    { type: 'iam.auth_session', id: ctx.sessionId },
    {
      reason,
      permission: PERMISSION_KEY.test(permission) ? permission : 'invalid',
      ...(resource.businessEntityId !== undefined && isUuid(resource.businessEntityId)
        ? { business_entity_id: resource.businessEntityId }
        : {}),
    },
  );
}

/**
 * Decide + audit a denial, inside the caller's tenant transaction. The caller must COMMIT after a denial (do not
 * throw before commit) or the audit row is lost; `AuthorizationService.require` does this correctly.
 */
export async function authorizeWithin(
  db: ClientBase,
  ctx: Partial<AuthContext> | undefined,
  permission: string,
  resource: ResourceRef = {},
  resolvers: ResourceResolvers = NO_RESOLVERS,
): Promise<Decision> {
  const decision = await decideWithin(db, ctx, permission, resource, resolvers);
  // No audit without a verified tenant context: a row could not be written (RLS) or would be attributable to nobody.
  if (
    !decision.allowed &&
    decision.reason !== 'missing_context' &&
    decision.reason !== 'tenant_context_mismatch' &&
    isCompleteContext(ctx)
  )
    await auditDenial(db, ctx, permission, decision.reason, resource);
  return decision;
}

/** Pool-level convenience: opens its own tenant transaction (denial audit commits even though the caller throws). */
export class AuthorizationService {
  constructor(
    private readonly pool: Pool,
    private readonly resolvers: ResourceResolvers = NO_RESOLVERS,
  ) {}

  async authorize(ctx: AuthContext, permission: string, resource: ResourceRef = {}): Promise<Decision> {
    if (!isCompleteContext(ctx)) return deny('missing_context');
    return inTenant(this.pool, tenantScope(ctx), (client) =>
      authorizeWithin(client, ctx, permission, resource, this.resolvers),
    );
  }

  async require(
    ctx: AuthContext,
    permission: string,
    resource: ResourceRef = {},
  ): Promise<{ membershipId: string; businessEntityId: string }> {
    const decision = await this.authorize(ctx, permission, resource);
    if (decision.allowed) return decision;
    if (decision.reason === 'mfa_required' || decision.reason === 'mfa_enrollment_required')
      throw new StepUpRequiredError();
    throw new ForbiddenError(decision.reason);
  }
}
