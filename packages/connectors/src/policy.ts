/**
 * Partner policy / compliance (P14-J J.1/J.3): what Travel Hub MAY or MUST do under the partner's agreement.
 * Policy is data — an agreement change is a new policy version, never connector code. Rules carry their source
 * (document, clause, effective date, verification status). Only operation permissions are enforced at the gateway;
 * deadlines, licences, insurance, quality, settlement, invoicing, payment timing, escalation and performance rules
 * are consumed by operations and finance, never by Booking Core.
 */
import type { OperationKind } from './types.js';

export type PolicyVerificationStatus = 'VERIFIED' | 'OWNER_STATED' | 'UNVERIFIED' | 'SUPERSEDED';

export interface PolicySource {
  readonly partnerId: string;
  readonly sourceDocument: string;
  readonly sourceClause: string;
  /** YYYY-MM-DD; a rule applies from this date. */
  readonly effectiveDate: string;
  readonly verificationStatus: PolicyVerificationStatus;
}

export interface OperationRule extends PolicySource {
  readonly ruleId: string;
  readonly operation: OperationKind;
  readonly permission: 'ALLOWED' | 'NOT_ALLOWED' | 'CONDITIONAL';
  /** Human-readable conditions (e.g. when a decline is allowed); an operator attests them per request. */
  readonly conditions?: string;
}

export interface PartnerPolicy {
  readonly partnerId: string;
  readonly policyVersion: string;
  readonly operationRules: readonly OperationRule[];
}

const STRICTNESS: Readonly<Record<OperationRule['permission'], number>> = {
  ALLOWED: 0,
  CONDITIONAL: 1,
  NOT_ALLOWED: 2,
};

export const isIsoDate = (d: string): boolean => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  if (!m) return false;
  const t = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return t.getUTCMonth() + 1 === Number(m[2]) && t.getUTCDate() === Number(m[3]);
};

export type PolicyDecision =
  | { readonly allowed: true; readonly ruleId: string | null }
  | {
      readonly allowed: false;
      readonly ruleId: string;
      readonly reason: 'policy_not_allowed' | 'policy_conditions_not_attested';
    };

/**
 * The latest rule in effect for the operation on `onDate` decides; SUPERSEDED rules never apply. Without a rule
 * the policy is silent and the owner's per-connection authorization (gate G7) remains the control.
 * Unverified rules still apply (a restriction is never ignored because its source is not yet verified).
 */
export function evaluatePolicy(
  policy: PartnerPolicy | undefined,
  operation: OperationKind,
  attestedRuleIds: readonly string[],
  onDate: string,
): PolicyDecision {
  const day = onDate.slice(0, 10);
  // Latest effective date wins; on the same date the most restrictive rule wins. A malformed date never makes a
  // restriction disappear: such a rule is treated as in effect.
  const rule = (policy?.operationRules ?? [])
    .filter(
      (r) =>
        r.operation === operation &&
        r.verificationStatus !== 'SUPERSEDED' &&
        (!isIsoDate(r.effectiveDate) || r.effectiveDate <= day),
    )
    .sort((a, b) => {
      const da = isIsoDate(a.effectiveDate) ? a.effectiveDate : '9999-12-31';
      const db = isIsoDate(b.effectiveDate) ? b.effectiveDate : '9999-12-31';
      if (da !== db) return da < db ? 1 : -1;
      return STRICTNESS[b.permission] - STRICTNESS[a.permission];
    })[0];
  if (!rule) return { allowed: true, ruleId: null };
  if (rule.permission === 'NOT_ALLOWED')
    return { allowed: false, ruleId: rule.ruleId, reason: 'policy_not_allowed' };
  if (rule.permission === 'CONDITIONAL' && !attestedRuleIds.includes(rule.ruleId))
    return { allowed: false, ruleId: rule.ruleId, reason: 'policy_conditions_not_attested' };
  return { allowed: true, ruleId: rule.ruleId };
}

/** Reads a policy document (`docs/integrations/partner-policy.schema.json`) into the gateway's type. */
export function policyFromDocument(doc: {
  readonly partner_id: string;
  readonly policy_version: string;
  readonly operation_rules: readonly {
    readonly rule_id: string;
    readonly operation: OperationKind;
    readonly permission: OperationRule['permission'];
    readonly conditions?: string;
    readonly partner_id: string;
    readonly source_document: string;
    readonly source_clause: string;
    readonly effective_date: string;
    readonly verification_status: PolicyVerificationStatus;
  }[];
}): PartnerPolicy {
  return {
    partnerId: doc.partner_id,
    policyVersion: doc.policy_version,
    operationRules: doc.operation_rules.map((r) => ({
      ruleId: r.rule_id,
      operation: r.operation,
      permission: r.permission,
      ...(r.conditions !== undefined ? { conditions: r.conditions } : {}),
      partnerId: r.partner_id,
      sourceDocument: r.source_document,
      sourceClause: r.source_clause,
      effectiveDate: r.effective_date,
      verificationStatus: r.verification_status,
    })),
  };
}
