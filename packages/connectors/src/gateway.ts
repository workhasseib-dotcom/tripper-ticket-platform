import { CAPABILITIES, capabilityMap, type CapabilityMap } from './capabilities.js';
import { sha256 } from './common.js';
import { isUsable, type CredentialBinding, type CredentialStatus } from './credentials.js';
import { evaluatePolicy, isIsoDate, type PartnerPolicy } from './policy.js';
import { selectReconciliation, type ReconciliationStrategy } from './reconciliation.js';
import { OPERATIONS, isMutation } from './types.js';
import type {
  CanonicalStatus,
  Connection,
  ConnectorEvent,
  DistributionAdapter,
  InboundAdapter,
  Leg,
  OutboundChange,
  QuarantineReason,
} from './types.js';

const SEP = '\u0000';
const MUTATING_CAPS = new Set(
  Object.values(OPERATIONS)
    .filter((o) => o.effect === 'MUTATION')
    .flatMap((o) => o.requires),
);

export class ConnectionConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConnectionConfigError';
  }
}

/** Partner HTTP response as seen by the gateway (the lab's transport is a fake; nothing is sent). */
export interface TransportResponse {
  readonly status: number;
  readonly retryAfterSeconds?: number;
}
export type Transport = (request: unknown, attempt: number) => Promise<TransportResponse>;

export interface SendResult {
  readonly outcome: 'delivered' | 'auth_failure' | 'permanent_failure' | 'gave_up' | 'blocked';
  readonly attempts: number;
  readonly reason?: string;
}

export interface PartnerOrder {
  readonly external_booking_id: string;
  readonly canonical_status: CanonicalStatus;
  readonly amount_minor?: number;
  readonly currency?: string;
}

export interface ConnectorReconciliation {
  readonly strategy: ReconciliationStrategy;
  readonly missingInTravelOs: readonly string[];
  readonly missingAtPartner: readonly string[];
  readonly statusMismatch: readonly string[];
  readonly amountMismatch: readonly string[];
  readonly pass: boolean;
}
export const bookingKey = (tenantId: string, partnerId: string, externalBookingId: string) =>
  [tenantId, partnerId, externalBookingId].join(SEP);

export interface BookingState {
  readonly tenantId: string;
  readonly partnerId: string;
  readonly externalBookingId: string;
  version: number;
  status: CanonicalStatus;
  statusRaw: string;
  legs: Map<string, Leg>;
  /** Operational jobs derived from active legs (one per leg); a replay never creates a second one. */
  activeJobs: Set<string>;
  cancelledJobs: Set<string>;
  lastEvent: ConnectorEvent;
}

export type ReceiveOutcome =
  | { readonly outcome: 'applied'; readonly key: string; readonly event: ConnectorEvent }
  | { readonly outcome: 'duplicate' | 'stale'; readonly key: string; readonly eventId: string }
  | { readonly outcome: 'quarantined'; readonly reason: QuarantineReason; readonly detail: string }
  | { readonly outcome: 'rejected'; readonly reason: string };

export interface AuditEntry {
  readonly at: string;
  readonly connectionId: string;
  readonly action: string;
  readonly result: string;
}

/** Resolves a credential's secret reference; production uses the secrets manager — values never live in Git. */
export type SecretResolver = (secretReference: string) => readonly string[];

export type OutboundBlock =
  | 'unknown_connection'
  | 'credential_inactive'
  | 'read_only_connection'
  | 'outside_profile'
  | 'not_authorized'
  | 'capability_unsupported'
  | 'capability_unknown'
  | 'credential_scope'
  | 'policy_not_allowed'
  | 'policy_conditions_not_attested'
  | 'not_supported';

export interface ProductionReadiness {
  readonly ready: boolean;
  readonly blockers: readonly string[];
  readonly reconciliation: ReconciliationStrategy | null;
}

/**
 * Integration gateway of the mock lab: the only place that knows tenants, connections, secrets, idempotency and
 * modes. Adapters stay pure; the domain receives only canonical events. Outbound requests are built and recorded,
 * never sent (no partner is called from the lab).
 */
export class IntegrationGateway {
  private readonly connections = new Map<string, Connection>();
  private readonly credentials = new Map<string, CredentialBinding>();
  private readonly policies = new Map<string, PartnerPolicy>();
  private readonly seenEvents = new Map<string, string>();
  private readonly bookings = new Map<string, BookingState>();
  private readonly outboundByKey = new Map<string, unknown>();
  readonly quarantine: {
    connectionId: string;
    reason: QuarantineReason;
    detail: string;
    payloadHash: string;
  }[] = [];
  readonly audit: AuditEntry[] = [];
  readonly recordedRequests: { connectionId: string; request: unknown }[] = [];

  constructor(
    private readonly inbound: Readonly<Record<string, InboundAdapter>>,
    private readonly distribution: Readonly<Record<string, DistributionAdapter>>,
    private readonly secrets: SecretResolver,
  ) {}

  private log(at: string, connectionId: string, action: string, result: string) {
    this.audit.push({ at, connectionId, action, result });
  }

  /** Capabilities the partner's adapter advertises; a partner without an adapter supports nothing known. */
  capabilitiesOf(partnerId: string): CapabilityMap {
    return (
      this.inbound[partnerId]?.capabilities ?? this.distribution[partnerId]?.capabilities ?? capabilityMap({})
    );
  }

  /**
   * Registers a credential binding. The same secret behind two bindings is sharing too: never across tenants, and
   * within a tenant only when both bindings declare partner-allowed sharing; the sharing is audited.
   */
  addCredential(c: CredentialBinding, at = '1970-01-01T00:00:00.000Z'): void {
    const fail = (why: string) => {
      throw new ConnectionConfigError(`${c.credentialId}: ${why}`);
    };
    const unknown = c.allowedCapabilities.filter((x) => !CAPABILITIES.includes(x));
    if (unknown.length) fail(`unknown capabilities ${unknown.join(', ')}`);
    // A binding is never silently replaced (tenant, partner or secret would change underneath its connections);
    // rotation and status changes go through setCredentialStatus / a new binding id.
    if (this.credentials.has(c.credentialId)) fail('credential id already bound');
    for (const other of this.credentials.values()) {
      if (other.credentialId === c.credentialId || other.secretReference !== c.secretReference) continue;
      if (other.tenantId !== c.tenantId) fail(`secret is already bound to another tenant's credential`);
      if (other.partnerId !== c.partnerId || other.environment !== c.environment)
        fail(`secret is already bound to ${other.credentialId} (different partner or environment)`);
      if (!c.sharing || !other.sharing)
        fail(`secret is already bound to ${other.credentialId}; sharing not declared`);
      this.log(
        at,
        '-',
        `credential:${c.credentialId}`,
        `secret_shared_with:${other.credentialId};evidence:${c.sharing?.evidence}`,
      );
    }
    this.credentials.set(c.credentialId, c);
  }

  /** Rotation, suspension and revocation take effect on every connection bound to the credential at once. */
  setCredentialStatus(credentialId: string, status: CredentialStatus, at: string): void {
    const c = this.credentials.get(credentialId);
    if (!c) throw new ConnectionConfigError(`unknown credential ${credentialId}`);
    this.credentials.set(credentialId, { ...c, status });
    this.log(at, '-', `credential:${credentialId}`, `status:${status}`);
  }

  setPolicy(policy: PartnerPolicy): void {
    const bad = policy.operationRules.filter((r) => !isIsoDate(r.effectiveDate));
    if (bad.length)
      throw new ConnectionConfigError(
        `policy ${policy.policyVersion}: invalid effective date in ${bad.map((r) => r.ruleId).join(', ')}`,
      );
    this.policies.set(policy.partnerId, policy);
  }

  /**
   * Registers a connection inside its profile's permission boundary and its credential's binding and scope.
   * A credential already bound to another connection may be reused only if it declares partner-allowed sharing;
   * the sharing is written to the audit.
   */
  addConnection(c: Connection, at = '1970-01-01T00:00:00.000Z'): void {
    const fail = (why: string) => {
      throw new ConnectionConfigError(`${c.connectionId}: ${why}`);
    };
    if (c.mode !== c.profile.mode) fail(`mode differs from profile ${c.profile.name}`);
    if (c.profile.mode === 'MIGRATION_READ_ONLY') {
      const writes = c.profile.allowedOperations.filter(isMutation);
      if (writes.length) fail(`read-only profile ${c.profile.name} lists mutations ${writes.join(', ')}`);
    }
    const outside = c.authorizedOperations.filter((k) => !c.profile.allowedOperations.includes(k));
    if (outside.length) fail(`${outside.join(', ')} outside profile ${c.profile.name}`);

    const cred = this.credentials.get(c.credentialId);
    if (!cred) return fail(`unknown credential ${c.credentialId}`);
    if (cred.tenantId !== c.tenantId) fail(`credential ${cred.credentialId} belongs to another tenant`);
    if (cred.partnerId !== c.partnerId) fail(`credential ${cred.credentialId} belongs to another partner`);
    if (cred.environment !== c.environment)
      fail(`credential ${cred.credentialId} is ${cred.environment}, connection is ${c.environment}`);
    if (!isUsable(cred)) fail(`credential ${cred.credentialId} is ${cred.status}`);
    const purposeOk =
      cred.purpose === 'MULTI_PURPOSE' ||
      (cred.purpose === 'MIGRATION_READONLY' && c.mode === 'MIGRATION_READ_ONLY') ||
      (cred.purpose === 'LIVE_SUPPLIER' && c.mode === 'LIVE' && c.profile.role === 'SUPPLIER') ||
      (cred.purpose === 'RESELLER' && c.profile.role === 'RESELLER');
    if (!purposeOk) fail(`credential ${cred.credentialId} was issued for ${cred.purpose}`);
    const needed = [...new Set(c.authorizedOperations.flatMap((k) => OPERATIONS[k].requires))];
    const notInScope = needed.filter((x) => !cred.allowedCapabilities.includes(x));
    if (notInScope.length) fail(`credential scope does not cover ${notInScope.join(', ')}`);

    const sharers = [...this.connections.values()].filter(
      (o) => o.credentialId === c.credentialId && o.connectionId !== c.connectionId,
    );
    if (sharers.length) {
      if (!cred.sharing)
        fail(`credential ${cred.credentialId} is bound to ${sharers[0]?.connectionId}; sharing not declared`);
      this.log(
        at,
        c.connectionId,
        `credential:${cred.credentialId}`,
        `shared_with:${sharers.map((o) => o.connectionId).join('+')};evidence:${cred.sharing?.evidence};approved_by:${cred.sharing?.approvedBy}`,
      );
    }
    if (c.mode === 'MIGRATION_READ_ONLY' && cred.allowedCapabilities.some((x) => MUTATING_CAPS.has(x)))
      this.log(at, c.connectionId, `credential:${cred.credentialId}`, 'warning:scope_broader_than_read_only');
    this.connections.set(c.connectionId, c);
  }

  booking(key: string): BookingState | undefined {
    return this.bookings.get(key);
  }

  bookingsOf(tenantId: string): BookingState[] {
    return [...this.bookings.values()].filter((b) => b.tenantId === tenantId);
  }

  receive(input: {
    connectionId: string;
    headers: Readonly<Record<string, string>>;
    body: string;
    now: string;
  }): ReceiveOutcome[] {
    const audit = (result: string) =>
      this.audit.push({ at: input.now, connectionId: input.connectionId, action: 'receive', result });
    const conn = this.connections.get(input.connectionId);
    if (!conn) {
      audit('rejected:unknown_connection');
      return [{ outcome: 'rejected', reason: 'unknown_connection' }];
    }
    const adapter = this.inbound[conn.partnerId];
    if (!adapter || adapter.partnerId !== conn.partnerId) {
      audit('rejected:no_adapter');
      return [{ outcome: 'rejected', reason: 'no_adapter_for_partner' }];
    }
    const cred = this.credentials.get(conn.credentialId);
    if (!cred || !isUsable(cred)) {
      audit('rejected:credential_inactive');
      return [{ outcome: 'rejected', reason: 'credential_inactive' }];
    }
    const caps = adapter.capabilities;
    const channelOk =
      conn.channel === 'webhook'
        ? caps.WEBHOOKS === 'SUPPORTED' || caps.BOOKING_PUSH === 'SUPPORTED'
        : caps.POLLING === 'SUPPORTED' ||
          caps.BOOKING_PULL === 'SUPPORTED' ||
          caps.ORDER_LIST === 'SUPPORTED';
    if (!channelOk) {
      audit('rejected:channel_not_supported');
      return [{ outcome: 'rejected', reason: 'channel_not_supported' }];
    }
    // Signature and replay window are checked on the raw body before anything is stored.
    const verified = adapter.verify(input.headers, input.body, this.secrets(cred.secretReference), input.now);
    if (!verified.ok) {
      audit(`rejected:${verified.reason}`);
      return [{ outcome: 'rejected', reason: verified.reason }];
    }
    const payloadHash = sha256(input.body);
    const out: ReceiveOutcome[] = [];
    for (const n of adapter.normalize(input.body, conn.mapping)) {
      if (!n.ok) {
        this.quarantine.push({
          connectionId: conn.connectionId,
          reason: n.reason,
          detail: n.detail,
          payloadHash,
        });
        out.push({ outcome: 'quarantined', reason: n.reason, detail: n.detail });
        continue;
      }
      const eventId = n.event.event_id || verified.eventId || payloadHash;
      const eventKey = [conn.tenantId, conn.partnerId, conn.connectionId, eventId].join(SEP);
      const key = bookingKey(conn.tenantId, conn.partnerId, n.event.external_booking_id);
      const seen = this.seenEvents.get(eventKey);
      if (seen === payloadHash) {
        out.push({ outcome: 'duplicate', key, eventId });
        continue;
      }
      if (seen !== undefined) {
        this.quarantine.push({
          connectionId: conn.connectionId,
          reason: 'event_id_conflict',
          detail: `event ${eventId} replayed with a different body`,
          payloadHash,
        });
        out.push({ outcome: 'quarantined', reason: 'event_id_conflict', detail: eventId });
        continue;
      }
      this.seenEvents.set(eventKey, payloadHash);
      const event: ConnectorEvent = {
        ...n.event,
        event_id: eventId,
        tenant_id: conn.tenantId,
        partner_id: conn.partnerId,
        connection_id: conn.connectionId,
        connection_mode: conn.mode,
        provenance: {
          adapter: adapter.partnerId,
          adapter_version: adapter.adapterVersion,
          mapping_version: conn.mapping.mappingVersion,
          received_at: input.now,
          payload_hash: payloadHash,
          channel: conn.channel,
          signature_verified: true,
        },
      };
      out.push(this.apply(key, event));
    }
    audit(out.map((o) => o.outcome).join(','));
    return out;
  }

  private apply(key: string, event: ConnectorEvent): ReceiveOutcome {
    const current = this.bookings.get(key);
    if (current && event.version <= current.version && event.event_type !== 'BOOKING_CANCELLED') {
      return { outcome: 'stale', key, eventId: event.event_id };
    }
    if (current && event.version < current.version) return { outcome: 'stale', key, eventId: event.event_id };
    const state: BookingState = current ?? {
      tenantId: event.tenant_id,
      partnerId: event.partner_id,
      externalBookingId: event.external_booking_id,
      version: event.version,
      status: event.canonical_status,
      statusRaw: event.partner_status_raw,
      legs: new Map(),
      activeJobs: new Set(),
      cancelledJobs: new Set(),
      lastEvent: event,
    };
    state.version = Math.max(state.version, event.version);
    state.status = event.canonical_status;
    state.statusRaw = event.partner_status_raw;
    state.lastEvent = event;
    for (const leg of event.legs) state.legs.set(leg.external_leg_id, leg);
    const bookingOff =
      event.event_type === 'BOOKING_CANCELLED' ||
      event.canonical_status === 'CANCELLED' ||
      event.canonical_status === 'DECLINED';
    for (const [legId, leg] of state.legs) {
      if (bookingOff || leg.cancelled) {
        if (state.activeJobs.delete(legId)) state.cancelledJobs.add(legId);
      } else {
        state.activeJobs.add(legId);
      }
    }
    this.bookings.set(key, state);
    return { outcome: 'applied', key, event };
  }

  /** Read-only probe: metadata only, allowed in every mode (read-only first). */
  probe(
    connectionId: string,
  ): { partnerId: string; mode: string; payloadShape: string; bookings: number } | null {
    const conn = this.connections.get(connectionId);
    if (!conn) return null;
    const adapter = this.inbound[conn.partnerId];
    return {
      partnerId: conn.partnerId,
      mode: conn.mode,
      payloadShape: adapter?.payloadShape ?? 'NONE',
      bookings: [...this.bookings.values()].filter(
        (b) => b.tenantId === conn.tenantId && b.partnerId === conn.partnerId,
      ).length,
    };
  }

  /**
   * Every call to a partner. Order of checks: credential usable → read-only (by effect, never by HTTP method) →
   * profile → owner authorization → partner capability (no emulation; UNKNOWN is not available) → credential
   * scope → partner policy → adapter. Requests are built and recorded, never sent from here.
   */
  outbound(
    connectionId: string,
    change: OutboundChange,
    now: string,
  ):
    | { readonly ok: true; readonly request: unknown; readonly replayed: boolean }
    | { readonly ok: false; readonly reason: OutboundBlock; readonly detail?: string } {
    const conn = this.connections.get(connectionId);
    const block = (reason: OutboundBlock, detail?: string) => {
      this.log(
        now,
        connectionId,
        `outbound:${change.kind}`,
        `blocked:${reason}${detail ? `:${detail}` : ''}`,
      );
      return detail ? { ok: false as const, reason, detail } : { ok: false as const, reason };
    };
    if (!conn) return { ok: false, reason: 'unknown_connection' };
    const cred = this.credentials.get(conn.credentialId);
    if (!cred || !isUsable(cred)) return block('credential_inactive');
    const op = OPERATIONS[change.kind];
    if (conn.mode === 'MIGRATION_READ_ONLY' && op.effect === 'MUTATION') return block('read_only_connection');
    if (!conn.profile.allowedOperations.includes(change.kind)) return block('outside_profile');
    if (!conn.authorizedOperations.includes(change.kind)) return block('not_authorized');
    const caps = this.capabilitiesOf(conn.partnerId);
    for (const c of op.requires) {
      if (caps[c] === 'UNSUPPORTED') return block('capability_unsupported', c);
      if (caps[c] !== 'SUPPORTED') return block('capability_unknown', c);
    }
    const outOfScope = op.requires.filter((c) => !cred.allowedCapabilities.includes(c));
    if (outOfScope.length) return block('credential_scope', outOfScope.join(','));
    const decision = evaluatePolicy(
      this.policies.get(conn.partnerId),
      change.kind,
      change.attestedRuleIds ?? [],
      now,
    );
    if (!decision.allowed) return block(decision.reason, decision.ruleId);
    const adapter = this.distribution[conn.partnerId];
    if (!adapter) return block('not_supported');
    const idemKey = [conn.tenantId, conn.partnerId, conn.connectionId, change.idempotencyKey].join(SEP);
    const previous = this.outboundByKey.get(idemKey);
    if (previous !== undefined) {
      this.log(now, connectionId, `outbound:${change.kind}`, 'replayed');
      return { ok: true, request: previous, replayed: true };
    }
    const request = adapter.toPartnerRequest(change);
    this.outboundByKey.set(idemKey, request);
    this.recordedRequests.push({ connectionId, request });
    this.log(
      now,
      connectionId,
      `outbound:${change.kind}`,
      `recorded${decision.ruleId ? `:policy:${decision.ruleId}` : ''}`,
    );
    return { ok: true, request, replayed: false };
  }

  /** Strategies the connection can use (J.6) and the safe one, if any. */
  reconciliationFor(connectionId: string) {
    const conn = this.connections.get(connectionId);
    if (!conn) throw new ConnectionConfigError(`unknown connection ${connectionId}`);
    return selectReconciliation(this.capabilitiesOf(conn.partnerId), conn.offlineReconciliation ?? []);
  }

  /**
   * Automated part of production readiness; the owner's gates G1–G9 remain separate. A connection is not ready
   * while its payload shape is hypothetical, it runs on a sandbox credential, any authorized operation needs a
   * capability that is not SUPPORTED, its credential is unusable, or no SAFE reconciliation strategy exists.
   */
  productionReadiness(connectionId: string): ProductionReadiness {
    const conn = this.connections.get(connectionId);
    if (!conn) throw new ConnectionConfigError(`unknown connection ${connectionId}`);
    const blockers: string[] = [];
    if (this.inbound[conn.partnerId]?.payloadShape !== 'DOCUMENTED')
      blockers.push('payload_shape_not_documented');
    if (conn.environment !== 'PRODUCTION') blockers.push('sandbox_environment');
    const cred = this.credentials.get(conn.credentialId);
    if (!cred || !isUsable(cred)) blockers.push('credential_inactive');
    const caps = this.capabilitiesOf(conn.partnerId);
    for (const k of conn.authorizedOperations)
      for (const c of OPERATIONS[k].requires)
        if (caps[c] !== 'SUPPORTED') blockers.push(`capability_${caps[c].toLowerCase()}:${k}:${c}`);
    const { safe } = this.reconciliationFor(connectionId);
    if (!safe) blockers.push('no_safe_reconciliation');
    return { ready: blockers.length === 0, blockers, reconciliation: safe };
  }

  /**
   * Sends an authorized outbound change through a transport with bounded retries: 429 and 5xx (and network errors)
   * are retried with back-off honouring Retry-After, always with the same idempotency key; 401/403 stop at once
   * and are audited as an authentication failure; other 4xx are permanent. `wait` is injected (no real sleeping).
   */
  async send(
    connectionId: string,
    change: OutboundChange,
    transport: Transport,
    now: string,
    wait: (ms: number) => Promise<void>,
    maxAttempts = 4,
  ): Promise<SendResult> {
    const built = this.outbound(connectionId, change, now);
    if (!built.ok) return { outcome: 'blocked', attempts: 0, reason: built.reason };
    const audit = (result: string) => this.log(now, connectionId, `send:${change.kind}`, result);
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      let res: TransportResponse;
      try {
        res = await transport(built.request, attempt);
      } catch {
        res = { status: 0 };
      }
      if (res.status >= 200 && res.status < 300) {
        audit(`delivered:attempt_${attempt}`);
        return { outcome: 'delivered', attempts: attempt };
      }
      if (res.status === 401 || res.status === 403) {
        audit('auth_failure');
        return { outcome: 'auth_failure', attempts: attempt, reason: `HTTP ${res.status}` };
      }
      const retryable = res.status === 0 || res.status === 429 || res.status >= 500;
      if (!retryable) {
        audit(`permanent_failure:${res.status}`);
        return { outcome: 'permanent_failure', attempts: attempt, reason: `HTTP ${res.status}` };
      }
      if (attempt < maxAttempts)
        await wait(res.retryAfterSeconds !== undefined ? res.retryAfterSeconds * 1000 : 2 ** attempt * 500);
    }
    audit('gave_up');
    return { outcome: 'gave_up', attempts: maxAttempts };
  }

  /**
   * Compares the partner's records (retrieved read-only by the given strategy) with what the gateway holds for
   * that tenant and partner. The strategy must be one the partner's capabilities make available.
   */
  reconcileWithPartner(
    connectionId: string,
    strategy: ReconciliationStrategy,
    partnerOrders: readonly PartnerOrder[],
  ): ConnectorReconciliation {
    const conn = this.connections.get(connectionId);
    if (!conn) throw new ConnectionConfigError(`unknown connection ${connectionId}`);
    if (!this.reconciliationFor(connectionId).available.includes(strategy))
      throw new ConnectionConfigError(`${connectionId}: reconciliation strategy ${strategy} not available`);
    const ours = new Map(
      [...this.bookings.values()]
        .filter((b) => b.tenantId === conn.tenantId && b.partnerId === conn.partnerId)
        .map((b) => [b.externalBookingId, b] as const),
    );
    const theirs = new Map(partnerOrders.map((o) => [o.external_booking_id, o] as const));
    const missingInTravelOs = [...theirs.keys()].filter((id) => !ours.has(id));
    const missingAtPartner = [...ours.keys()].filter((id) => !theirs.has(id));
    const statusMismatch: string[] = [];
    const amountMismatch: string[] = [];
    for (const [id, o] of theirs) {
      const b = ours.get(id);
      if (!b) continue;
      if (b.status !== o.canonical_status) statusMismatch.push(id);
      const p = b.lastEvent.price;
      if (
        o.amount_minor !== undefined &&
        (!p || p.amount_minor !== o.amount_minor || p.currency !== o.currency)
      )
        amountMismatch.push(id);
    }
    return {
      strategy,
      missingInTravelOs,
      missingAtPartner,
      statusMismatch,
      amountMismatch,
      pass:
        !missingInTravelOs.length &&
        !missingAtPartner.length &&
        !statusMismatch.length &&
        !amountMismatch.length,
    };
  }
}
