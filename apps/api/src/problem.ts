/** RFC 9457 problem details — contracts CONVENTIONS §6 (closed code list). */
/** status → codes, exactly the closed list of CONVENTIONS §6 (extended only by contract change). */
export const PROBLEM_CODES = {
  malformed_request: { status: 400, title: 'Malformed request' },
  non_integer_minor_units: { status: 400, title: 'Money amounts must be integer minor units' },
  unknown_field: { status: 400, title: 'Unknown field' },
  unauthenticated: { status: 401, title: 'Authentication required' },
  session_expired: { status: 401, title: 'Session expired' },
  forbidden: { status: 403, title: 'Forbidden' },
  step_up_required: { status: 403, title: 'Re-authentication required' },
  four_eyes_required: { status: 403, title: 'A different approver is required' },
  not_found: { status: 404, title: 'Not found' },
  invalid_transition: { status: 409, title: 'Not allowed in the current state' },
  idempotency_key_reused: { status: 409, title: 'Idempotency key reused with a different request' },
  charges_changed: { status: 409, title: 'Charges changed since they were accepted' },
  duplicate: { status: 409, title: 'Duplicate' },
  version_conflict: { status: 412, title: 'The record changed since it was read' },
  payload_too_large: { status: 413, title: 'Payload too large' },
  validation_failed: { status: 422, title: 'Validation failed' },
  rule_blocked: { status: 422, title: 'Blocked by a readiness rule' },
  guard_failed: { status: 422, title: 'A required condition is not met' },
  refund_cap_exceeded: { status: 422, title: 'Refund exceeds what can be refunded' },
  period_closed: { status: 422, title: 'Accounting period is closed' },
  currency_not_allowed: { status: 422, title: 'Currency not allowed' },
  if_match_required: { status: 428, title: 'If-Match header required' },
  rate_limited: { status: 429, title: 'Too many requests' },
  internal_error: { status: 500, title: 'Internal error' },
  unavailable: { status: 503, title: 'Service unavailable' },
} as const satisfies Record<string, { status: number; title: string }>;

export type ProblemCode = keyof typeof PROBLEM_CODES;

export interface Problem {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly code: ProblemCode;
  readonly request_id: string;
  readonly detail?: string;
}

/** Raised by application code with a specific code; the HTTP status always follows the code. */
export class ProblemError extends Error {
  readonly status: number;
  constructor(
    readonly code: ProblemCode,
    readonly detail?: string,
  ) {
    super(code);
    this.name = 'ProblemError';
    this.status = PROBLEM_CODES[code].status;
  }
}

export function problem(code: ProblemCode, requestId: string, detail?: string): Problem {
  const status = PROBLEM_CODES[code].status;
  return {
    type: `urn:travel-os:problem:${code}`,
    title: PROBLEM_CODES[code].title,
    status,
    code,
    request_id: requestId,
    ...(detail === undefined ? {} : { detail }),
  };
}
