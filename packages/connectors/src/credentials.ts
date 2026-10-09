/**
 * Credential binding and scope (P14-J J.4). A credential is bound to one tenant, one partner and one environment;
 * its scope lists the capabilities it may be used for. Separate credentials per purpose are preferred
 * (MIGRATION_READONLY / LIVE_SUPPLIER / RESELLER) where the partner issues them; one credential may serve several
 * connections ONLY when the partner's documented behaviour allows it, the scopes are compatible, and the sharing
 * is recorded in the audit.
 */
import type { Capability } from './capabilities.js';

export type CredentialEnvironment = 'SANDBOX' | 'PRODUCTION';
export type CredentialStatus = 'ACTIVE' | 'ROTATING' | 'SUSPENDED' | 'REVOKED';
export type CredentialPurpose = 'MIGRATION_READONLY' | 'LIVE_SUPPLIER' | 'RESELLER' | 'MULTI_PURPOSE';

export interface CredentialBinding {
  readonly credentialId: string;
  readonly tenantId: string;
  readonly partnerId: string;
  readonly environment: CredentialEnvironment;
  /** The partner-side account the credential belongs to (e.g. a carrier account id); never a secret. */
  readonly accountScope: string;
  readonly allowedCapabilities: readonly Capability[];
  /** Resolved by the secrets manager; a reference, never a value. */
  readonly secretReference: string;
  readonly rotationVersion: number;
  readonly status: CredentialStatus;
  readonly purpose: CredentialPurpose;
  /**
   * Present only when the partner allows one credential to serve several connections. `evidence` names the
   * evidence-register row that shows the partner's behaviour; `approvedBy` is the owner's recorded approval.
   */
  readonly sharing?: { readonly evidence: string; readonly approvedBy: string };
}

export const isUsable = (c: CredentialBinding) => c.status === 'ACTIVE' || c.status === 'ROTATING';
