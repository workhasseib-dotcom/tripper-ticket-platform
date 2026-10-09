/**
 * UOI-1 canonical intake boundary — the ONE shape every channel converges on (paste, WhatsApp, e-mail, PDF,
 * spreadsheet, manual entry and partner API via P14-J):
 *
 *   CANONICAL INTAKE → VALIDATION → DUPLICATE/CONFLICT → REVIEW POLICY → CANONICAL BOOKING DRAFT → DOMAIN
 *
 * The envelope is the approved IntakeItem (`docs/23-STATE-MACHINES.md` §10, `contracts/schemas/
 * integration-comm-ai.v1.yaml`) with the owner's UOI-1 review classification added. Shapes are DRAFT (not frozen).
 */

export type InputChannel =
  | 'PASTE'
  | 'WHATSAPP'
  | 'EMAIL_BODY'
  | 'EMAIL_FORWARD'
  | 'EMAIL_ATTACHMENT'
  | 'PDF_TEXT'
  | 'PDF_SCANNED'
  | 'IMAGE'
  | 'XLSX'
  | 'CSV'
  | 'MANUAL'
  | 'PARTNER_API';

export type ProviderId =
  | 'INTUI'
  | 'ONWAYTRANSFERS'
  | 'FINDTRANSFERS'
  | 'WORLD_TRANSFER'
  | 'TRAVEL_HUB_DIRECT'
  | 'TRIPPER'
  | 'B2B_PARTNER'
  /** A business partner that names itself but is not in the tenant's partner list (no identity-based dedup). */
  | 'B2B_PARTNER_UNKNOWN'
  | 'MANUAL'
  | 'UNKNOWN';

export type ServiceType =
  'TRANSFER' | 'TOUR' | 'ACTIVITY' | 'HOTEL' | 'PACKAGE' | 'GUIDE' | 'AIRPORT_ASSISTANCE' | 'OTHER';

export type TransferDirection = 'ARRIVAL' | 'DEPARTURE' | 'POINT_TO_POINT';

/** Approved IntakeItem lifecycle (contracts/common/state-machines.v1.yaml `intake_item`). */
export type IntakeStatus =
  'RECEIVED' | 'EXTRACTING' | 'PROPOSED' | 'NEEDS_REVIEW' | 'COMMITTED' | 'REJECTED' | 'FAILED' | 'DUPLICATE';

/** Owner's UOI-1 review classification of a PROPOSED / NEEDS_REVIEW item (null when the item is a DUPLICATE). */
export type ReviewState = 'READY_FOR_REVIEW' | 'AUTO_READY' | 'QUARANTINED' | 'REJECTED' | 'CONFLICT';

export type IntakeQuarantineReason =
  | 'UNKNOWN_PROVIDER'
  | 'UNKNOWN_SERVICE'
  | 'UNKNOWN_TIMEZONE'
  | 'MISSING_CURRENCY'
  | 'UNKNOWN_STATUS'
  | 'MISSING_REQUIRED_FIELD'
  | 'IDENTITY_CONFLICT'
  | 'CHANGED_REIMPORT'
  | 'POTENTIAL_DUPLICATE'
  | 'POTENTIAL_ROUND_TRIP'
  | 'INVALID_PASSENGER_COUNT'
  | 'INVALID_DATE'
  | 'UNSUPPORTED_SOURCE_SHAPE'
  | 'PII_POLICY_VIOLATION'
  | 'SENSITIVE_REVIEW_REQUIRED'
  | 'EXTRACTION_LOW_CONFIDENCE';

/** Reasons that make the input not ingestible at all (nothing beyond metadata is kept). */
export type RejectionReason =
  | 'SOURCE_NOT_APPROVED'
  | 'EMPTY_INPUT'
  | 'TENANT_MISMATCH'
  /**
   * INTAKE_NOT_PERSISTED: a possible card number (AMBIGUOUS_NUMERIC_CHAIN) in input whose original is not retained
   * anywhere (paste, manual entry, uploads). Nothing but metadata is kept; `sensitiveReview` names the lines/rows to
   * correct (never the digits) and the operator resubmits corrected text.
   */
  | 'SENSITIVE_NUMERIC_AMBIGUITY'
  /**
   * HOLD (owner decision on review #18 — Text Intake baseline): CSV, XLSX, PDF / file uploads, e-mail attachments and
   * partner-API events are not ingested until a safe structured-import boundary exists. Nothing but metadata (tenant,
   * channel, reason, hash, time) is kept.
   */
  | 'UNSUPPORTED_INPUT_TYPE';

/**
 * Where a possible card number was withheld: the line — or, for a persisted field (metadata, a value), line 0 and the
 * field's path in `label` — never the digits.
 */
export interface SensitiveReviewEntry {
  /** a withheld possible card number, or a whole line withheld because its digits could not be separated cleanly */
  readonly fieldType: 'AMBIGUOUS_NUMERIC_CHAIN' | 'MIXED_NUMERIC_LINE';
  readonly reason: 'SENSITIVE_NUMERIC_AMBIGUITY';
  /** 1-based line in the submitted text; 0 when the entry names a field (see `label`) */
  readonly line: number;
  readonly label?: string;
}

export type Intent = 'NEW' | 'AMEND' | 'CANCEL' | 'UNKNOWN';

/** How a field value was obtained (drives field confidence, `CONFIDENCE-AND-REVIEW.md`). */
export type FieldMethod =
  | 'STRUCTURED' // partner API / documented import format — deterministic mapping
  | 'LABELLED' // "Label: value" in the source
  | 'PATTERN' // deterministic pattern in free text, in the context of a keyword
  | 'ROUTE' // derived from route evidence (e.g. airport → hotel = arrival)
  | 'TENANT_RULE' // owner-confirmed tenant configuration (e.g. channel default provider)
  | 'AI' // AI candidate, evidence-checked, never above 0.7, never auto-ready
  | 'OPERATOR'; // operator correction

/** Where a value was read: the stored (redacted) text of the artifact, by character offsets. */
export interface Evidence {
  readonly artifactRef: string;
  readonly start: number;
  readonly end: number;
  readonly text: string;
  /** Page (PDF) or row (spreadsheet), 1-based, when the artifact has them. */
  readonly page?: number;
  readonly row?: number;
}

export interface Field<T> {
  readonly value: T;
  readonly confidence: number;
  readonly method: FieldMethod;
  readonly evidence?: Evidence;
  readonly warnings?: readonly string[];
}

export interface Place {
  readonly text: string;
  readonly kind: 'AIRPORT' | 'HOTEL' | 'PLACE';
  readonly code?: string;
  /** IANA zone from the tenant's place catalogue; absent when the place is not in the catalogue. */
  readonly zone?: string;
}

export interface LegCandidate {
  readonly direction?: Field<TransferDirection>;
  readonly date?: Field<string>; // YYYY-MM-DD (local at the service place)
  readonly time?: Field<string>; // HH:MM (local) — pickup time (for an arrival: the arrival time to meet)
  /** Flight departure time of a departure leg — never used as the pickup time. */
  readonly flightTime?: Field<string>;
  /** A bare time that may be the pickup or the flight time (AMBIGUOUS_TIME): assigned to neither. */
  readonly ambiguousTime?: Field<string>;
  readonly pickup?: Field<Place>;
  readonly dropoff?: Field<Place>;
  readonly flight?: Field<string>;
}

/** Extraction contract (DRAFT, `EXTRACTION-CONTRACT.md`): candidates only — nothing here is a booking yet. */
export interface ExtractedBooking {
  readonly externalBookingId?: Field<string>;
  readonly statusRaw?: Field<string>;
  readonly intent: Field<Intent>;
  readonly leadName?: Field<string>;
  readonly phone?: Field<string>;
  readonly email?: Field<string>;
  readonly adults?: Field<number>;
  readonly children?: Field<number>;
  readonly infants?: Field<number>;
  readonly paxTotal?: Field<number>;
  readonly hotel?: Field<Place>;
  readonly legs: readonly LegCandidate[];
  readonly roundTripMarker?: Field<boolean>;
  readonly price?: Field<{
    readonly amountMinor: number;
    readonly currency: string;
    readonly original: string;
  }>;
  readonly priceIssue?: {
    readonly reason: 'missing_currency' | 'ambiguous_currency' | 'invalid_amount' | 'per_unit_price';
    readonly evidence: Evidence;
  };
  readonly productHint?: Field<string>;
  readonly stay?: {
    readonly checkIn?: Field<string>;
    readonly checkOut?: Field<string>;
    readonly nights?: Field<number>;
  };
  readonly vehicle?: Field<string>;
  readonly notes?: Field<string>;
  readonly providerLabel?: Field<string>;
  /** SENSITIVE_EXCLUDED_FIELD: only the fact that a passport number was present; the value is never kept. */
  readonly passportPresent: boolean;
  readonly roomNumberPresent: boolean;
  readonly unparsed: readonly string[];
}

export interface Recognition<T> {
  readonly value: T;
  readonly confidence: number;
  readonly signals: readonly string[];
}

export interface QuarantineEntry {
  readonly reason: IntakeQuarantineReason;
  readonly field?: string;
  readonly detail: string;
}

/**
 * SENSITIVE_FIELD_DETECTION: what was excluded — type, action, reason, policy version and the span of the redaction
 * marker in the sanitized source. Never the value.
 */
export interface SensitiveDetection {
  readonly fieldType:
    'PASSPORT_NUMBER' | 'MRZ' | 'PAYMENT_CARD' | 'AMBIGUOUS_NUMERIC_CHAIN' | 'MIXED_NUMERIC_LINE';
  /** EXCLUDED: confirmed sensitive value removed; WITHHELD: possible card digits not kept (review against source). */
  readonly action: 'EXCLUDED' | 'WITHHELD';
  readonly reason: 'SENSITIVE_EXCLUDED_FIELD' | 'PII_POLICY_VIOLATION' | 'SENSITIVE_NUMERIC_AMBIGUITY';
  readonly policyVersion: string;
  readonly start?: number;
  readonly end?: number;
}

export interface IntakeProvenance {
  readonly channel: InputChannel;
  readonly artifactRef: string;
  /** RAW_SOURCE_HASH: SHA-256 of the input exactly as received (idempotency); the input itself is not kept. */
  readonly rawHash: string;
  /** RAW_SOURCE_REFERENCE: where the original lives outside Travel OS (e-mail provider, partner, …), if anywhere. */
  readonly rawSourceReference: string;
  readonly receivedAt: string;
  readonly submittedBy: string;
  /** No secure-retention decision exists: originals are never stored by UOI-1. */
  readonly originalRetention: 'NOT_RETAINED';
  /**
   * E-mail metadata after the persistence boundary: the configured mailbox and folder, derived references (digit-free,
   * per tenant) instead of message / thread ids, validated addresses and timestamp (null when not ISO-8601).
   */
  readonly email?: {
    readonly mailbox: string;
    readonly folder: string;
    readonly messageRef: string;
    readonly threadRef: string;
    readonly sender: string;
    readonly originalSender?: string;
    readonly receivedAt: string | null;
  };
  /** WhatsApp metadata after the persistence boundary: derived references instead of message ids / chat reference. */
  readonly whatsapp?: {
    readonly messageRefs: readonly string[];
    readonly chatRef: string;
    readonly sentAt: string | null;
  };
  readonly profile: { readonly id: ProviderId; readonly version: string };
  readonly extractorVersion: string;
  readonly normalizationVersion: string;
}

export interface OperatorCorrection {
  readonly field: string;
  readonly from: unknown;
  readonly to: unknown;
  readonly by: string;
  readonly at: string;
  readonly reason?: string;
}

/**
 * Audit separation: SOURCE (sanitized) / EXTRACTED / NORMALIZED / OPERATOR CORRECTION / FINAL ACCEPTED.
 * Reconstruction answers "what non-excluded information did the source contain, and which sensitive fields were
 * intentionally excluded?" — not "what did the original say".
 */
export interface AuditLayers {
  readonly source: {
    /** SANITIZED_SOURCE: normalized text with sensitive values replaced by markers; all evidence spans point here. */
    readonly sanitizedText: string;
    readonly sensitiveDetections: readonly SensitiveDetection[];
  };
  readonly extracted: ExtractedBooking;
  normalized: NormalizedBooking | null;
  readonly corrections: OperatorCorrection[];
  finalAccepted: { readonly draft: CanonicalBookingDraft; readonly by: string; readonly at: string } | null;
}

export interface NormalizedLeg {
  readonly direction: TransferDirection | null;
  readonly localDate: string | null;
  readonly localTime: string | null;
  readonly flightTime: string | null;
  readonly timezone: string | null;
  readonly instant: string | null;
  readonly pickup: Place | null;
  readonly dropoff: Place | null;
  readonly flight: string | null;
}

export interface NormalizedBooking {
  readonly provider: ProviderId;
  readonly serviceType: ServiceType | null;
  readonly intent: Intent;
  readonly externalBookingId: string | null;
  readonly leadName: string | null;
  readonly phone: string | null;
  readonly email: string | null;
  readonly adults: number | null;
  readonly children: number | null;
  readonly infants: number | null;
  readonly paxTotal: number | null;
  readonly hotel: Place | null;
  readonly legs: readonly NormalizedLeg[];
  readonly price: {
    readonly amountMinor: number;
    readonly currency: string;
    readonly original: string;
  } | null;
  readonly productHint: string | null;
  readonly passportRequirement: 'RECEIVED' | null;
  readonly roomNumberProvided: boolean;
}

/** `contracts/adapters/canonical-booking-draft.schema.json` (approved v1 draft). */
export type CanonicalBookingDraft = Record<string, unknown>;

export interface DuplicateSignal {
  readonly kind:
    | 'EXACT_DUPLICATE'
    | 'CHANGED_REIMPORT'
    | 'IDENTITY_CONFLICT'
    | 'POTENTIAL_DUPLICATE'
    | 'POTENTIAL_ROUND_TRIP';
  readonly otherIntakeId: string;
  readonly signals: readonly string[];
}

export interface IntakeEnvelope {
  readonly intakeId: string;
  readonly tenantId: string;
  readonly sourceId: ProviderId;
  readonly inputChannel: InputChannel;
  readonly externalReference: string | null;
  readonly rawArtifactRef: string;
  readonly rawHash: string;
  provider: Recognition<ProviderId>;
  service: Recognition<ServiceType | null>;
  status: IntakeStatus;
  reviewState: ReviewState | null;
  rejection: RejectionReason | null;
  /** AMBIGUOUS_NUMERIC_CHAIN locations (empty when none). */
  readonly sensitiveReview: readonly SensitiveReviewEntry[];
  confidence: { document: number; readonly calibrated: false };
  readonly provenance: IntakeProvenance;
  readonly layers: AuditLayers;
  validation: {
    readonly errors: readonly QuarantineEntry[];
    readonly warnings: readonly string[];
    readonly missing: readonly string[];
  };
  quarantineReasons: readonly QuarantineEntry[];
  duplicateSignals: readonly DuplicateSignal[];
  draft: CanonicalBookingDraft | null;
  proposal: 'OPEN' | 'ACCEPTED' | 'EDITED_AND_ACCEPTED' | 'REJECTED' | 'SUPERSEDED';
  savedAsDraft: boolean;
  readonly createdAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  readonly authenticated: boolean;
  readonly usedAi: boolean;
}

export interface TenantContext {
  readonly tenantId: string;
  readonly userId: string;
}
