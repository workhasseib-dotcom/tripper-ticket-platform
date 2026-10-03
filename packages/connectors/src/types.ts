import type { Capability, CapabilityMap } from './capabilities.js';
import type { CredentialEnvironment } from './credentials.js';
import type { OfflineReconciliationSource } from './reconciliation.js';

/**
 * Canonical connector contract (DRAFT v1, docs/integrations/connector-event.v1.draft.schema.json) and the common
 * connector interfaces. Partner-specific shapes never leave an adapter; the gateway adds tenant and connection.
 */

export type ConnectionMode = 'MIGRATION_READ_ONLY' | 'LIVE';
export type EventType =
  'BOOKING_NEW' | 'BOOKING_AMENDED' | 'BOOKING_CANCELLED' | 'STATUS_CHANGED' | 'HISTORICAL_SNAPSHOT';
export type BookingDirection = 'INBOUND_SUPPLIER' | 'OUTBOUND_DISTRIBUTION' | 'RESALE';
export type CanonicalStatus = 'REQUESTED' | 'CONFIRMED' | 'DECLINED' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW';
export type LegKind = 'ARRIVAL' | 'DEPARTURE' | 'POINT_TO_POINT' | 'TOUR' | 'ACTIVITY';

export interface Place {
  readonly kind: 'AIRPORT' | 'HOTEL' | 'PORT' | 'ADDRESS' | 'POINT';
  readonly code?: string;
  readonly name: string;
}

export interface ServiceDateTime {
  readonly original: string;
  readonly source_timezone: string;
  readonly local_date: string;
  readonly local_time: string;
  readonly timezone: string;
  readonly instant: string;
}

export interface Leg {
  readonly external_leg_id: string;
  readonly kind: LegKind;
  readonly cancelled?: boolean;
  readonly pickup: Place;
  readonly dropoff: Place;
  readonly service_datetime: ServiceDateTime;
  readonly passengers: {
    readonly adults: number;
    readonly children?: number;
    readonly infants?: number;
    readonly lead_name?: string;
  };
  readonly vehicle_class?: string;
  readonly flight?: { readonly number?: string; readonly date?: string; readonly airport?: string };
  readonly room?: { readonly provided: boolean };
  readonly extras?: readonly { readonly code: string; readonly quantity: number }[];
}

export interface Price {
  readonly original_amount: string;
  readonly original_currency: string;
  readonly amount_minor: number;
  readonly currency: string;
  readonly basis: 'NET_TO_SUPPLIER' | 'GROSS_TO_CUSTOMER' | 'UNKNOWN';
}

/** What an adapter produces (no tenant, connection or mode: the gateway sets those from the verified connection). */
export interface NormalizedEvent {
  readonly event_id: string;
  readonly event_type: EventType;
  readonly booking_direction: BookingDirection;
  readonly external_booking_id: string;
  readonly version: number;
  readonly service_type: 'transfer' | 'tour' | 'activity' | 'stay' | 'extra';
  readonly legs: readonly Leg[];
  readonly price?: Price;
  readonly partner_status_raw: string;
  readonly canonical_status: CanonicalStatus;
  readonly partner_metadata: Readonly<Record<string, unknown>>;
}

export interface ConnectorEvent extends NormalizedEvent {
  readonly tenant_id: string;
  readonly partner_id: string;
  readonly connection_id: string;
  readonly connection_mode: ConnectionMode;
  readonly provenance: {
    readonly adapter: string;
    readonly adapter_version: string;
    readonly mapping_version: string;
    readonly received_at: string;
    readonly payload_hash: string;
    readonly channel: 'webhook' | 'poll' | 'import' | 'api_response';
    readonly signature_verified: boolean;
  };
}

export type QuarantineReason =
  | 'unknown_status'
  | 'unknown_timezone'
  | 'missing_currency'
  | 'ambiguous_currency'
  | 'invalid_amount'
  | 'invalid_time'
  | 'missing_field'
  | 'event_id_conflict';

export type Normalized =
  | { readonly ok: true; readonly event: NormalizedEvent }
  | { readonly ok: false; readonly reason: QuarantineReason; readonly detail: string };

export type Verified =
  | { readonly ok: true; readonly eventId: string | null; readonly signedAt: string }
  | {
      readonly ok: false;
      readonly reason:
        'bad_signature' | 'outside_time_window' | 'malformed' | 'unknown_key' | 'wrong_partner';
    };

export interface AdapterMapping {
  readonly mappingVersion: string;
  /** Partner place code → IANA zone of the place (used when the partner sends local times without a zone). */
  readonly placeZones: Readonly<Record<string, string>>;
  /** Owner-confirmed currency symbols; `$` is never assumed. */
  readonly currencySymbols?: Readonly<Record<string, string>>;
}

/** Inbound / supplier direction — the approved ProviderAdapter v1 responsibilities (pure, no I/O). */
export interface InboundAdapter {
  readonly partnerId: string;
  readonly adapterVersion: string;
  /** HYPOTHETICAL until the partner's documentation is read (gate G1). */
  readonly payloadShape: 'HYPOTHETICAL' | 'DOCUMENTED';
  /** Every capability, tri-state; a mock advertises what the mock implements, never a partner claim. */
  readonly capabilities: CapabilityMap;
  verify(
    headers: Readonly<Record<string, string>>,
    body: string,
    secrets: readonly string[],
    now: string,
  ): Verified;
  normalize(body: string, mapping: AdapterMapping): readonly Normalized[];
}

/** Calls Travel OS makes to a partner (DRAFT interface, beyond ProviderAdapter v1). */
export type OutboundKind =
  | 'service_areas'
  | 'vehicle_classes'
  | 'availability'
  | 'rates'
  | 'accept'
  | 'decline'
  | 'meeting_instructions'
  | 'driver_assignment'
  | 'vehicle_assignment'
  | 'reseller_search'
  | 'reseller_book'
  | 'reseller_amend'
  | 'reseller_cancel';
export type ReadKind =
  | 'order_list'
  | 'booking_get'
  | 'historical_export'
  | 'reconciliation_export'
  | 'price_read'
  | 'availability_read';
export type OperationKind = OutboundKind | ReadKind;

/**
 * Effect of an operation on the partner's business state (J.5). READ_ONLY means no external business-state
 * mutation, whatever HTTP method the partner uses: a search sent as POST is a READ; a confirmation sent as GET
 * would still be a MUTATION. `requires` lists the partner capabilities the operation needs.
 */
export const OPERATIONS: Readonly<
  Record<OperationKind, { readonly effect: 'READ' | 'MUTATION'; readonly requires: readonly Capability[] }>
> = {
  // Service areas and vehicle classes have no capability of their own in the owner's list; they are the supply
  // catalogue that availability refers to, so they need AVAILABILITY_PUSH (open point in CANONICAL-CONNECTOR-CONTRACT.md).
  service_areas: { effect: 'MUTATION', requires: ['AVAILABILITY_PUSH'] },
  vehicle_classes: { effect: 'MUTATION', requires: ['AVAILABILITY_PUSH'] },
  availability: { effect: 'MUTATION', requires: ['AVAILABILITY_PUSH'] },
  rates: { effect: 'MUTATION', requires: ['PRICE_PUSH'] },
  accept: { effect: 'MUTATION', requires: ['CONFIRM'] },
  decline: { effect: 'MUTATION', requires: ['DECLINE'] },
  meeting_instructions: { effect: 'MUTATION', requires: ['MEETING_INSTRUCTIONS'] },
  driver_assignment: { effect: 'MUTATION', requires: ['DRIVER_UPDATE'] },
  vehicle_assignment: { effect: 'MUTATION', requires: ['VEHICLE_UPDATE'] },
  reseller_search: { effect: 'READ', requires: ['AVAILABILITY_READ', 'PRICE_READ'] },
  reseller_book: { effect: 'MUTATION', requires: ['CREATE_BOOKING'] },
  reseller_amend: { effect: 'MUTATION', requires: ['AMEND'] },
  reseller_cancel: { effect: 'MUTATION', requires: ['CANCEL'] },
  order_list: { effect: 'READ', requires: ['ORDER_LIST'] },
  booking_get: { effect: 'READ', requires: ['GET_BOOKING'] },
  historical_export: { effect: 'READ', requires: ['HISTORICAL_EXPORT'] },
  reconciliation_export: { effect: 'READ', requires: ['RECONCILIATION_EXPORT'] },
  price_read: { effect: 'READ', requires: ['PRICE_READ'] },
  availability_read: { effect: 'READ', requires: ['AVAILABILITY_READ'] },
};

export const isMutation = (kind: OperationKind) => OPERATIONS[kind].effect === 'MUTATION';

/** Supplier-side writes (Travel Hub as transport supplier) and reseller-side calls (Travel Hub as consumer). */
export const SUPPLIER_WRITES: readonly OperationKind[] = [
  'service_areas',
  'vehicle_classes',
  'availability',
  'rates',
  'accept',
  'decline',
  'meeting_instructions',
  'driver_assignment',
  'vehicle_assignment',
];
export const MIGRATION_READS: readonly OperationKind[] = [
  'order_list',
  'booking_get',
  'historical_export',
  'reconciliation_export',
];
export const RESELLER_CALLS: readonly OperationKind[] = [
  'reseller_search',
  'reseller_book',
  'reseller_amend',
  'reseller_cancel',
  'booking_get',
  'order_list',
];

/**
 * A connection profile fixes the permission boundary of a connection. Profiles of the same partner share adapter
 * code but never permissions, environment, mutation rights or audit scope (e.g. INTUI_MIGRATION_READONLY vs
 * INTUI_LIVE_SUPPLIER). A MIGRATION_READ_ONLY profile can only contain READ operations.
 */
export interface ConnectionProfile {
  readonly name: string;
  readonly role: 'SUPPLIER' | 'RESELLER';
  readonly mode: ConnectionMode;
  /** Upper bound of operations this profile can ever perform; the owner authorizes a subset per connection. */
  readonly allowedOperations: readonly OperationKind[];
}

export const INTUI_MIGRATION_READONLY: ConnectionProfile = {
  name: 'INTUI_MIGRATION_READONLY',
  role: 'SUPPLIER',
  mode: 'MIGRATION_READ_ONLY',
  allowedOperations: MIGRATION_READS,
};
export const INTUI_LIVE_SUPPLIER: ConnectionProfile = {
  name: 'INTUI_LIVE_SUPPLIER',
  role: 'SUPPLIER',
  mode: 'LIVE',
  allowedOperations: [...SUPPLIER_WRITES, 'order_list', 'booking_get', 'reconciliation_export'],
};
export const INTUI_RESELLER: ConnectionProfile = {
  name: 'INTUI_RESELLER',
  role: 'RESELLER',
  mode: 'LIVE',
  allowedOperations: RESELLER_CALLS,
};
export interface OutboundChange {
  readonly kind: OperationKind;
  readonly externalBookingId?: string;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly idempotencyKey: string;
  /** Policy rules whose conditions the requesting operator attests (CONDITIONAL rules, `policy.ts`). */
  readonly attestedRuleIds?: readonly string[];
}
export interface DistributionAdapter {
  readonly partnerId: string;
  readonly capabilities: CapabilityMap;
  /** Builds the partner request; sending is the gateway's job (and only in permitted modes). */
  toPartnerRequest(change: OutboundChange): {
    readonly method: string;
    readonly path: string;
    readonly body: unknown;
  };
}

export interface Connection {
  readonly profile: ConnectionProfile;
  readonly tenantId: string;
  readonly partnerId: string;
  readonly connectionId: string;
  readonly mode: ConnectionMode;
  readonly environment: CredentialEnvironment;
  readonly channel: 'webhook' | 'poll';
  /** The credential binding used (`credentials.ts`); secrets are resolved from it, never configured here. */
  readonly credentialId: string;
  readonly mapping: AdapterMapping;
  /** Operations the owner authorized in writing for this connection (gate G7 for mutations). */
  readonly authorizedOperations: readonly OperationKind[];
  /** Reconciliation reports the partner agreement provides outside the API. */
  readonly offlineReconciliation?: readonly OfflineReconciliationSource[];
}
