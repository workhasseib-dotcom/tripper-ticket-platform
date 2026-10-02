import { sha256 } from './common.js';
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

/** Resolves a connection's secret reference; production uses the secrets manager — values never live in Git. */
export type SecretResolver = (secretRef: string) => readonly string[];

/**
 * Integration gateway of the mock lab: the only place that knows tenants, connections, secrets, idempotency and
 * modes. Adapters stay pure; the domain receives only canonical events. Outbound requests are built and recorded,
 * never sent (no partner is called from the lab).
 */
export class IntegrationGateway {
  private readonly connections = new Map<string, Connection>();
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

  addConnection(c: Connection): void {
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
    // Signature and replay window are checked on the raw body before anything is stored.
    const verified = adapter.verify(input.headers, input.body, this.secrets(conn.secretRef), input.now);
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

  /** Outbound writes: never on migration connections; on live connections only for kinds the owner authorized. */
  outbound(
    connectionId: string,
    change: OutboundChange,
    now: string,
  ):
    | { readonly ok: true; readonly request: unknown; readonly replayed: boolean }
    | {
        readonly ok: false;
        readonly reason: 'unknown_connection' | 'read_only_connection' | 'not_authorized' | 'not_supported';
      } {
    const conn = this.connections.get(connectionId);
    const audit = (result: string) =>
      this.audit.push({ at: now, connectionId, action: `outbound:${change.kind}`, result });
    if (!conn) return { ok: false, reason: 'unknown_connection' };
    if (conn.mode === 'MIGRATION_READ_ONLY') {
      audit('blocked:read_only_connection');
      return { ok: false, reason: 'read_only_connection' };
    }
    if (!conn.authorizedLiveWrites.includes(change.kind)) {
      audit('blocked:not_authorized');
      return { ok: false, reason: 'not_authorized' };
    }
    const adapter = this.distribution[conn.partnerId];
    if (!adapter) return { ok: false, reason: 'not_supported' };
    const idemKey = [conn.tenantId, conn.partnerId, conn.connectionId, change.idempotencyKey].join(SEP);
    const previous = this.outboundByKey.get(idemKey);
    if (previous !== undefined) return { ok: true, request: previous, replayed: true };
    const request = adapter.toPartnerRequest(change);
    this.outboundByKey.set(idemKey, request);
    this.recordedRequests.push({ connectionId, request });
    audit('recorded');
    return { ok: true, request, replayed: false };
  }
}
