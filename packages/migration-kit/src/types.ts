/** Types of the migration pipeline proof (P14). Shapes are drafts for P2–P6 canonical tables, not the tables. */

export type TimezoneSpec =
  | { readonly kind: 'iana'; readonly zone: string } // values are local times in this IANA zone
  | { readonly kind: 'utc' } // values are UTC instants (with or without a trailing Z)
  | { readonly kind: 'offset_in_value' } // values carry their own offset (ISO 8601)
  | { readonly kind: 'unknown' }; // → quarantine

export type RequirementType = 'PASSPORT' | 'PERMIT' | 'ROOM_NUMBER';
export type RequirementStatus =
  'NOT_REQUIRED' | 'REQUIRED' | 'REQUESTED' | 'RECEIVED' | 'VERIFIED' | 'NOT_AVAILABLE';

/** Facts a source status stands for; booking/item statuses are derived by Travel OS from facts (status-crosswalk.md). */
export type StatusFact = 'REQUESTED' | 'CONFIRMED' | 'CANCELLED' | 'NO_SHOW' | 'DONE';

export type LegKind = 'ARRIVAL' | 'DEPARTURE' | 'TRANSFER' | 'TOUR' | 'ACTIVITY';

export interface MappingConfig {
  readonly mappingVersion: string;
  readonly sourceSystem: string;
  readonly columns: {
    readonly externalBookingId: string;
    readonly legRef?: string;
    readonly legKind?: string;
    readonly roundTripRef?: string; // explicit link to another external booking id of the same round trip
    readonly serviceDate: string;
    readonly serviceTime?: string;
    readonly serviceInstant?: string; // used when service times are exported as instants (UTC/offset)
    readonly createdAt?: string;
    readonly amount?: string;
    readonly currency?: string;
    readonly status: string;
    readonly pax?: string;
    readonly leadGuest?: string;
    readonly phone?: string;
    readonly email?: string;
    readonly routeFrom?: string;
    readonly routeTo?: string;
    readonly passportNumber?: string; // value is always dropped; presence → PASSPORT requirement
    readonly passportStatus?: string;
    readonly permitStatus?: string;
    readonly roomNumber?: string; // presence → ROOM_NUMBER requirement RECEIVED; value not kept
  };
  /** Zone of the place where the service happens (for converting exported instants to local travel time). */
  readonly serviceZone?: string;
  readonly serviceTime: TimezoneSpec;
  readonly createdAtTime?: TimezoneSpec;
  readonly dateFormat: 'YYYY-MM-DD' | 'DD/MM/YYYY';
  readonly decimalSeparator: '.' | ',';
  readonly thousandsSeparator: ',' | '.' | ' ' | '';
  /** A whole-export currency, allowed only with the owner's written confirmation (currency-rules.md §2). */
  readonly fixedCurrency?: { readonly code: string; readonly confirmedBy: string };
  /** Owner-confirmed symbol table (currency-rules.md §3); `$` is never assumed. */
  readonly currencySymbols?: Readonly<Record<string, string>>;
  readonly statusCrosswalk: Readonly<Record<string, StatusFact>>;
  readonly legKindCrosswalk?: Readonly<Record<string, LegKind>>;
  readonly requirementCrosswalk?: Partial<
    Record<RequirementType, Readonly<Record<string, RequirementStatus>>>
  >;
}

export interface SourceRecord {
  readonly exportId: string; // the export file/run (source_export_id)
  readonly recordId: string; // row or record id inside the export (source_record_id)
  readonly fields: Readonly<Record<string, string>>;
}

export interface Provenance {
  readonly tenantId: string;
  readonly sourceSystem: string;
  readonly sourceExportId: string;
  readonly sourceRecordId: string;
  readonly externalBookingId: string | null;
  readonly sourceLegRef: string | null;
  readonly sourceTimestamp: { readonly original: string; readonly sourceTimezone: string } | null;
  readonly mappingVersion: string;
  readonly importBatchId: string;
  readonly importedAt: string;
  readonly payloadHash: string;
}

export interface NormalizedTime {
  readonly original: string;
  readonly sourceTimezone: string;
  readonly localDate: string;
  readonly localTime: string | null;
  readonly tz: string;
  readonly instant: string;
}

export interface MoneyValue {
  readonly amountMinor: number;
  readonly currency: string;
  readonly originalAmount: string;
  readonly originalCurrency: string;
}

export interface Requirement {
  readonly requirementType: RequirementType;
  readonly required: boolean;
  readonly status: RequirementStatus;
  readonly source: string;
  readonly legRef: string;
}

export interface LegDraft {
  readonly legRef: string;
  readonly kind: LegKind;
  readonly service: NormalizedTime;
  readonly pax: number | null;
  readonly routeFrom: string | null;
  readonly routeTo: string | null;
  readonly price: MoneyValue | null;
  readonly statusRaw: string; // SOURCE_STATUS_RAW
  readonly statusFact: StatusFact;
  readonly requirements: readonly Requirement[];
  readonly provenance: Provenance;
}

export interface BookingDraft {
  readonly tenantId: string;
  readonly identity: { readonly sourceSystem: string; readonly externalBookingId: string };
  readonly aliases: readonly string[]; // other external ids of the same booking linked explicitly (round trips)
  readonly leadGuest: string | null;
  readonly legs: readonly LegDraft[];
  readonly createdAt: NormalizedTime | null;
}

export type QuarantineReason =
  | 'missing_required_field'
  | 'missing_currency'
  | 'ambiguous_currency'
  | 'unknown_status'
  | 'unknown_timezone'
  | 'invalid_time'
  | 'unknown_requirement_status'
  | 'unknown_leg_kind'
  | 'invalid_pax';

export type RejectReason = 'invalid_amount' | 'too_many_decimals';

export interface Issue<R extends string> {
  readonly reason: R;
  readonly field: string | null;
  readonly detail: string;
  readonly provenance: Provenance;
}

export interface ReviewCandidate {
  readonly kind: 'identity_conflict' | 'possible_duplicate' | 'possible_round_trip';
  readonly bookings: readonly string[]; // identity keys
  readonly signals: readonly string[];
}

export interface BatchResult {
  readonly tenantId: string;
  readonly importBatchId: string;
  readonly mappingVersion: string;
  readonly read: number;
  readonly imported: readonly BookingDraft[]; // new or changed-and-accepted bookings in this batch
  readonly unchanged: number; // records already imported with the same payload (idempotent re-import)
  readonly quarantined: readonly Issue<QuarantineReason>[];
  readonly rejected: readonly Issue<RejectReason>[];
  readonly review: readonly ReviewCandidate[];
  readonly passportValuesDropped: number;
  readonly importedLegs: number;
  readonly conflicted: number; // legs whose identity exists with different content (review, not imported)
  /** Outcome per source record id: the basis of reconciliation R1. */
  readonly outcomes: Readonly<Record<string, RecordOutcome>>;
}

export type RecordOutcome = 'imported' | 'unchanged' | 'conflict' | 'quarantined' | 'rejected';
