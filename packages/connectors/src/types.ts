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
  verify(
    headers: Readonly<Record<string, string>>,
    body: string,
    secrets: readonly string[],
    now: string,
  ): Verified;
  normalize(body: string, mapping: AdapterMapping): readonly Normalized[];
}

/** Outbound / distribution direction (DRAFT interface, beyond ProviderAdapter v1). */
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
  | 'reseller_cancel';

/** Supplier-side writes (Travel Hub as transport supplier) and reseller-side calls (Travel Hub as consumer). */
export const SUPPLIER_WRITES: readonly OutboundKind[] = [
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
export const RESELLER_CALLS: readonly OutboundKind[] = [
  'reseller_search',
  'reseller_book',
  'reseller_cancel',
];

/**
 * A connection profile fixes the permission boundary of a connection. Profiles of the same partner share adapter
 * code but never credentials, configuration or permissions (e.g. INTUI_MIGRATION_READONLY vs INTUI_LIVE_SUPPLIER).
 */
export interface ConnectionProfile {
  readonly name: string;
  readonly role: 'SUPPLIER' | 'RESELLER';
  readonly mode: ConnectionMode;
  /** Upper bound of outbound kinds this profile can ever perform; the owner authorizes a subset per connection. */
  readonly allowedOutbound: readonly OutboundKind[];
}

export const INTUI_MIGRATION_READONLY: ConnectionProfile = {
  name: 'INTUI_MIGRATION_READONLY',
  role: 'SUPPLIER',
  mode: 'MIGRATION_READ_ONLY',
  allowedOutbound: [],
};
export const INTUI_LIVE_SUPPLIER: ConnectionProfile = {
  name: 'INTUI_LIVE_SUPPLIER',
  role: 'SUPPLIER',
  mode: 'LIVE',
  allowedOutbound: SUPPLIER_WRITES,
};
export const INTUI_RESELLER: ConnectionProfile = {
  name: 'INTUI_RESELLER',
  role: 'RESELLER',
  mode: 'LIVE',
  allowedOutbound: RESELLER_CALLS,
};
export interface OutboundChange {
  readonly kind: OutboundKind;
  readonly externalBookingId?: string;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly idempotencyKey: string;
}
export interface DistributionAdapter {
  readonly partnerId: string;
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
  readonly channel: 'webhook' | 'poll';
  readonly secretRef: string; // resolved by the gateway's secret store; never a value
  readonly mapping: AdapterMapping;
  /** Outbound kinds the owner authorized in writing for this LIVE connection (gate G7). */
  readonly authorizedLiveWrites: readonly OutboundKind[];
}
