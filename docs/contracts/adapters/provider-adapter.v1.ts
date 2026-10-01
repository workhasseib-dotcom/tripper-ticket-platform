/**
 * ProviderAdapter contract v1 (DRAFT for owner review) — `10` §3, ADR-0024, ADR-0025.
 *
 * Contract file, not product code: it moves into packages/contracts in the P0 skeleton and every
 * connector under modules/integration-hub/adapters/<provider>/ implements it.
 *
 * Division of work (binding):
 *   - The adapter is pure where possible: parse / externalId / normalize / verifyWebhook do no I/O,
 *     read no clock except the `now` they are given, and are covered by recorded, anonymized fixtures.
 *   - The Integration Hub owns I/O, credentials, retries, rate limits, idempotency, quarantine,
 *     tenant context, ExternalRecord persistence, field ownership and hand-off to Intake.
 *   - An adapter never sees another tenant's data, never writes canonical tables, and never decides
 *     `source.authenticated` (the hub sets it from the verified channel).
 */

/** Opaque handle resolved by the hub through the secrets manager; adapters never see raw secrets in config. */
export interface SecretRef { readonly kind: "secret_ref"; readonly id: string }

/** Credentials are injected per call by the hub and must not be logged, stored or returned. */
export interface CredentialRef { readonly kind: "credential_ref"; readonly id: string }

export interface AdapterCapabilities {
  pull: boolean;               // scheduled sync by cursor
  webhook: boolean;            // provider pushes events
  pushStatus: boolean;         // confirmations / driver details back to the provider
  pushCancel: boolean;
  importFormats: string[];     // e.g. ["csv:bookings@1"]; declared in the connector contract
  amendmentModel: "same_id_new_version" | "new_id" | "none";
  timeSemantics: "local_with_zone" | "local_without_zone" | "utc";  // drives normalization (ADR-0020)
}

export type VerifyResult =
  | { ok: true; providerEventId: string | null; signedAt: string }  // null id → the hub dedupes on the body hash
  | { ok: false; reason: "bad_signature" | "outside_time_window" | "malformed" | "unknown_key" };

export interface RawInput {
  channel: "webhook" | "pull" | "import";
  receivedAt: string;           // ISO instant (hub clock)
  contentType: string;
  body: Uint8Array;             // raw bytes exactly as received (signature input)
  importRowKey?: string;        // file hash + row key for imports (`10` §5)
}

/** Provider-shaped record; opaque outside the adapter. */
export interface ProviderRecord { readonly provider: string; readonly data: unknown }

export interface ExternalIdentity {
  recordType: string;           // e.g. "booking"
  externalId: string;           // stable provider id
  versionHint?: string;         // provider version / updated-at, used in idempotency keys
  deleted?: boolean;            // provider removed or cancelled the record → ORPHANED / CANCEL intent
}

export interface MappingConfig {
  version: number;              // bumped on any change; stored with every normalized snapshot
  productMap: Record<string, string>;     // provider product code → tenant product variant id
  locationMap: Record<string, string>;    // provider place code → tenant location id
  defaultTimeZone: string;      // IANA, used only when the provider sends local times without zone
}

/** Output shape: adapters/canonical-booking-draft.schema.json (v1). */
export type CanonicalBookingDraft = Record<string, unknown>;

export interface NormalizeResult {
  draft: CanonicalBookingDraft; // `source.authenticated` is ignored if present
  warnings: string[];           // machine codes, e.g. "unmapped_product:XYZ"
  mappingVersion: number;
}

export interface Cursor { readonly value: string }

export interface OutboundChange {
  kind: "status" | "cancel" | "driver_details";
  externalId: string;
  payload: Record<string, unknown>;   // minimum data the provider needs; no internal costs or notes
  idempotencyKey: string;
}

export type PushResult =
  | { ok: true; providerRef?: string }
  | { ok: false; retryable: boolean; code: string };

export interface ProviderAdapter {
  readonly provider: string;          // lower-case key, e.g. "tripperticket" (only after OD-02 + discovery)
  readonly adapterVersion: string;    // semver; bump on any parsing or mapping change
  readonly connectorContract: string; // "connectors/<provider>.md@<version>" approved by the owner

  capabilities(): AdapterCapabilities;

  /**
   * Pure. Signature over the raw body + timestamp window (±5 min); supports two active secrets during a
   * rotation (≤ 7 days). The hub resolves the secret material from the secrets manager and passes it per
   * call; the adapter must not log, store or return it. Called before anything is persisted.
   */
  verifyWebhook(headers: Readonly<Record<string, string>>, rawBody: Uint8Array,
                secretKeys: readonly Uint8Array[], now: string): VerifyResult;

  /** Pure. Splits raw input into provider records; throws only on malformed input. */
  parse(raw: RawInput): ProviderRecord[];

  /** Pure. Stable identity used for ExternalRecord uniqueness (tenant, provider, recordType, externalId). */
  externalId(record: ProviderRecord): ExternalIdentity;

  /** Pure and deterministic: same record + same mapping → same draft (fixture-tested). */
  normalize(record: ProviderRecord, mapping: MappingConfig): NormalizeResult;

  /** I/O through the hub's HTTP client (rate-limited, traced); only if capabilities().pull. */
  pull?(cursor: Cursor | null, creds: CredentialRef): Promise<{ records: RawInput[]; nextCursor: Cursor | null }>;

  /** Only if capabilities().pushStatus / pushCancel; every push is a typed, risk-classed action. */
  push?(change: OutboundChange, creds: CredentialRef): Promise<PushResult>;
}
