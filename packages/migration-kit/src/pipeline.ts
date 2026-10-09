import { createHash } from 'node:crypto';
import { normalizeMoney, normalizeRecordTime, normalizeServiceTime, type Outcome } from './normalize.js';
import type {
  BatchResult,
  BookingDraft,
  Issue,
  LegDraft,
  LegKind,
  MappingConfig,
  Provenance,
  QuarantineReason,
  RecordOutcome,
  RejectReason,
  Requirement,
  ReviewCandidate,
  SourceRecord,
} from './types.js';

const SEP = '\u0000';
export const identityKey = (tenantId: string, sourceSystem: string, externalBookingId: string) =>
  [tenantId, sourceSystem, externalBookingId].join(SEP);

interface StoredBooking {
  draft: BookingDraft;
  legHashes: Map<string, string>;
}

/**
 * Import store of the proof: per-tenant identity UNIQUE (tenant_id, source_system, external_booking_id), plus
 * aliases for explicitly linked round-trip ids. Nothing is ever looked up across tenants.
 */
export class ImportStore {
  private readonly bookings = new Map<string, StoredBooking>();
  private readonly aliases = new Map<string, string>();
  private readonly contacts = new Map<string, { phone: string; email: string }>(); // review signals only

  contact(key: string): { phone: string; email: string } | undefined {
    return this.contacts.get(key);
  }
  setContact(key: string, value: { phone: string; email: string }): void {
    const prev = this.contacts.get(key);
    this.contacts.set(key, { phone: prev?.phone || value.phone, email: prev?.email || value.email });
  }

  resolve(tenantId: string, sourceSystem: string, externalBookingId: string): string {
    const key = identityKey(tenantId, sourceSystem, externalBookingId);
    return this.aliases.get(key) ?? key;
  }
  get(key: string): StoredBooking | undefined {
    return this.bookings.get(key);
  }
  put(key: string, value: StoredBooking): void {
    this.bookings.set(key, value);
  }
  alias(aliasKey: string, primaryKey: string): void {
    if (aliasKey !== primaryKey) this.aliases.set(aliasKey, primaryKey);
  }
  tenantBookings(tenantId: string): BookingDraft[] {
    return [...this.bookings.values()].map((b) => b.draft).filter((d) => d.tenantId === tenantId);
  }
}

const hashFields = (fields: Readonly<Record<string, string>>) =>
  createHash('sha256')
    .update(
      JSON.stringify(
        Object.keys(fields)
          .sort()
          .map((k) => [k, fields[k]]),
      ),
    )
    .digest('hex');

const val = (r: SourceRecord, column: string | undefined) => (column ? (r.fields[column] ?? '').trim() : '');

interface Accepted {
  record: SourceRecord;
  externalBookingId: string;
  roundTripRef: string;
  leadGuest: string | null;
  createdAt: BookingDraft['createdAt'];
  leg: LegDraft;
}

export interface ImportOptions {
  readonly tenantId: string;
  readonly importBatchId: string;
  readonly importedAt: string;
}

/** Runs one import batch (the pipeline proof). Pure except for the store it is given. */
export function importBatch(
  records: readonly SourceRecord[],
  config: MappingConfig,
  store: ImportStore,
  opts: ImportOptions,
): BatchResult {
  const c = config.columns;
  const quarantined: Issue<QuarantineReason>[] = [];
  const rejected: Issue<RejectReason>[] = [];
  const review: ReviewCandidate[] = [];
  const outcomes: Record<string, RecordOutcome> = {};
  const accepted: Accepted[] = [];
  let passportValuesDropped = 0;

  for (const r of records) {
    const externalBookingId = val(r, c.externalBookingId);
    const provenance: Provenance = {
      tenantId: opts.tenantId,
      sourceSystem: config.sourceSystem,
      sourceExportId: r.exportId,
      sourceRecordId: r.recordId,
      externalBookingId: externalBookingId || null,
      sourceLegRef: val(r, c.legRef) || null,
      sourceTimestamp:
        c.createdAt && val(r, c.createdAt)
          ? {
              original: val(r, c.createdAt),
              sourceTimezone:
                config.createdAtTime?.kind === 'iana'
                  ? config.createdAtTime.zone
                  : (config.createdAtTime?.kind ?? 'unknown').toUpperCase(),
            }
          : null,
      mappingVersion: config.mappingVersion,
      importBatchId: opts.importBatchId,
      importedAt: opts.importedAt,
      payloadHash: hashFields(r.fields),
    };
    // Passport numbers are dropped before anything else sees the record (pii-classification.md §3).
    const hasPassportValue = val(r, c.passportNumber) !== '';
    if (hasPassportValue) passportValuesDropped++;

    const fail = (o: Exclude<Outcome<unknown>, { ok: true }>, field: string | null) => {
      if (o.kind === 'reject') {
        rejected.push({ reason: o.reason, field, detail: o.detail, provenance });
        outcomes[r.recordId] = 'rejected';
      } else {
        quarantined.push({ reason: o.reason, field, detail: o.detail, provenance });
        outcomes[r.recordId] = 'quarantined';
      }
    };
    const q = (reason: QuarantineReason, field: string | null, detail: string) =>
      fail({ ok: false, kind: 'quarantine', reason, detail }, field);

    if (!externalBookingId) {
      q('missing_required_field', c.externalBookingId, 'external booking id is empty');
      continue;
    }
    const statusRaw = val(r, c.status);
    const statusFact = config.statusCrosswalk[statusRaw];
    if (!statusFact) {
      q('unknown_status', c.status, `status "${statusRaw}" is not in the crosswalk`);
      continue;
    }

    let kind: LegKind = 'TRANSFER';
    if (c.legKind) {
      const raw = val(r, c.legKind);
      const mapped = config.legKindCrosswalk?.[raw];
      if (!mapped) {
        q('unknown_leg_kind', c.legKind, `leg kind "${raw}" is not in the crosswalk`);
        continue;
      }
      kind = mapped;
    }

    const service = normalizeServiceTime(
      val(r, c.serviceDate),
      val(r, c.serviceTime) || undefined,
      val(r, c.serviceInstant) || undefined,
      config,
    );
    if (!service.ok) {
      fail(service, c.serviceDate);
      continue;
    }

    let createdAt: BookingDraft['createdAt'] = null;
    if (c.createdAt && val(r, c.createdAt)) {
      const t = normalizeRecordTime(val(r, c.createdAt), config.createdAtTime);
      if (!t.ok) {
        fail(t, c.createdAt);
        continue;
      }
      createdAt = t.value;
    }

    let price: LegDraft['price'] = null;
    if (c.amount && val(r, c.amount)) {
      const m = normalizeMoney(val(r, c.amount), c.currency ? val(r, c.currency) : undefined, config);
      if (!m.ok) {
        fail(
          m,
          m.reason === 'missing_currency' || m.reason === 'ambiguous_currency'
            ? (c.currency ?? null)
            : c.amount,
        );
        continue;
      }
      price = m.value;
    }

    let pax: number | null = null;
    if (c.pax && val(r, c.pax)) {
      const n = Number(val(r, c.pax));
      if (!Number.isInteger(n) || n < 1) {
        q('invalid_pax', c.pax, 'pax must be a whole number ≥ 1');
        continue;
      }
      pax = n;
    }

    // Without a source leg reference a leg is identified by its booking and direction, never by row position.
    const legRef = val(r, c.legRef) || kind;
    const requirements: Requirement[] = [];
    let requirementFailed = false;
    for (const [type, column] of [
      ['PASSPORT', c.passportStatus],
      ['PERMIT', c.permitStatus],
    ] as const) {
      if (!column || !val(r, column)) continue;
      const status = config.requirementCrosswalk?.[type]?.[val(r, column)];
      if (!status) {
        q('unknown_requirement_status', column, `${type} status "${val(r, column)}" is not in the crosswalk`);
        requirementFailed = true;
        break;
      }
      requirements.push({
        requirementType: type,
        required: status !== 'NOT_REQUIRED',
        status,
        source: `${config.sourceSystem}:${column}`,
        legRef,
      });
    }
    if (requirementFailed) continue;
    if (hasPassportValue && !requirements.some((x) => x.requirementType === 'PASSPORT')) {
      requirements.push({
        requirementType: 'PASSPORT',
        required: true,
        status: 'RECEIVED',
        source: `${config.sourceSystem}:${c.passportNumber}`,
        legRef,
      });
    }
    if (c.roomNumber && val(r, c.roomNumber)) {
      requirements.push({
        requirementType: 'ROOM_NUMBER',
        required: true,
        status: 'RECEIVED',
        source: `${config.sourceSystem}:${c.roomNumber}`,
        legRef,
      });
    }

    accepted.push({
      record: r,
      externalBookingId,
      roundTripRef: val(r, c.roundTripRef),
      leadGuest: val(r, c.leadGuest) || null,
      createdAt,
      leg: {
        legRef,
        kind,
        service: service.value,
        pax,
        routeFrom: val(r, c.routeFrom) || null,
        routeTo: val(r, c.routeTo) || null,
        price,
        statusRaw,
        statusFact,
        requirements,
        provenance,
      },
    });
  }

  // Group legs into bookings: same identity, or an explicit round-trip link (identity-dedup-rules.md §3).
  const touched = new Set<string>();
  let importedLegs = 0;
  let conflicted = 0;
  for (const a of accepted) {
    const ownKey = store.resolve(opts.tenantId, config.sourceSystem, a.externalBookingId);
    const primaryKey = a.roundTripRef
      ? store.resolve(opts.tenantId, config.sourceSystem, a.roundTripRef)
      : ownKey;
    const primaryId = primaryKey.split(SEP)[2] ?? a.externalBookingId;
    if (a.roundTripRef)
      store.alias(identityKey(opts.tenantId, config.sourceSystem, a.externalBookingId), primaryKey);

    const stored = store.get(primaryKey) ?? {
      draft: {
        tenantId: opts.tenantId,
        identity: { sourceSystem: config.sourceSystem, externalBookingId: primaryId },
        aliases: [],
        leadGuest: a.leadGuest,
        legs: [],
        createdAt: a.createdAt,
      },
      legHashes: new Map<string, string>(),
    };
    const legKey = `${a.externalBookingId}${SEP}${a.leg.legRef}`;
    const previous = stored.legHashes.get(legKey);
    const hash = a.leg.provenance.payloadHash;
    if (previous === hash) {
      outcomes[a.record.recordId] = 'unchanged';
      continue;
    }
    if (previous !== undefined) {
      conflicted++;
      outcomes[a.record.recordId] = 'conflict';
      review.push({
        kind: 'identity_conflict',
        bookings: [primaryKey],
        signals: [`leg ${a.leg.legRef} re-imported with different content`],
      });
      continue;
    }
    const aliases =
      a.externalBookingId !== primaryId && !stored.draft.aliases.includes(a.externalBookingId)
        ? [...stored.draft.aliases, a.externalBookingId]
        : stored.draft.aliases;
    stored.legHashes.set(legKey, hash);
    stored.draft = {
      ...stored.draft,
      aliases,
      leadGuest: stored.draft.leadGuest ?? a.leadGuest,
      legs: [...stored.draft.legs, a.leg],
    };
    store.put(primaryKey, stored);
    touched.add(primaryKey);
    importedLegs++;
    outcomes[a.record.recordId] = 'imported';
    store.setContact(primaryKey, {
      phone: val(a.record, config.columns.phone).replace(/\D/g, ''),
      email: val(a.record, config.columns.email).toLowerCase(),
    });
  }

  review.push(...reviewSignals(store, opts.tenantId, touched));
  return {
    tenantId: opts.tenantId,
    importBatchId: opts.importBatchId,
    mappingVersion: config.mappingVersion,
    read: records.length,
    imported: [...touched].map((k) => store.get(k)?.draft).filter((d): d is BookingDraft => d !== undefined),
    unchanged: Object.values(outcomes).filter((o) => o === 'unchanged').length,
    quarantined,
    rejected,
    review,
    passportValuesDropped,
    importedLegs,
    conflicted,
    outcomes,
  };
}

/** What duplicate/round-trip signals compare (shared by migration and intake; never an identity). */
export interface SignalProfile {
  readonly leadGuest: string | null;
  readonly phone: string;
  readonly email: string;
  readonly legs: readonly {
    readonly localDate: string;
    readonly routeFrom: string | null;
    readonly routeTo: string | null;
    readonly amountMinor: number | null;
    readonly currency: string | null;
  }[];
}

export type SignalVerdict = {
  readonly kind: 'possible_round_trip' | 'possible_duplicate';
  readonly signals: readonly string[];
} | null;

/**
 * Duplicate and round-trip **signals** (never identity, never a merge): name, phone, e-mail, date, route and amount
 * may only open a review candidate; at least two signals are needed for a possible duplicate.
 */
export function compareSignals(a: SignalProfile, b: SignalProfile): SignalVerdict {
  const signals: string[] = [];
  if (a.leadGuest && b.leadGuest && a.leadGuest.toLowerCase() === b.leadGuest.toLowerCase())
    signals.push('same_name');
  if (a.phone && a.phone === b.phone) signals.push('same_phone');
  if (a.email && a.email === b.email) signals.push('same_email');
  if (a.legs.some((x) => b.legs.some((y) => x.localDate === y.localDate))) signals.push('same_date');
  if (
    a.legs.some((x) =>
      b.legs.some((y) => x.routeFrom && x.routeFrom === y.routeFrom && x.routeTo === y.routeTo),
    )
  )
    signals.push('same_route');
  if (
    a.legs.some((x) =>
      b.legs.some(
        (y) =>
          x.amountMinor !== null &&
          x.currency !== null &&
          x.currency === y.currency &&
          x.amountMinor === y.amountMinor,
      ),
    )
  )
    signals.push('same_amount');
  const mirrored = a.legs.some((x) =>
    b.legs.some((y) => x.routeFrom && x.routeFrom === y.routeTo && x.routeTo === y.routeFrom),
  );
  const samePerson =
    signals.includes('same_name') || signals.includes('same_phone') || signals.includes('same_email');
  if (mirrored && samePerson) return { kind: 'possible_round_trip', signals: [...signals, 'mirrored_route'] };
  if (signals.length >= 2) return { kind: 'possible_duplicate', signals };
  return null;
}

function reviewSignals(store: ImportStore, tenantId: string, touched: Set<string>): ReviewCandidate[] {
  const all = store.tenantBookings(tenantId);
  const keyOf = (d: BookingDraft) =>
    identityKey(d.tenantId, d.identity.sourceSystem, d.identity.externalBookingId);
  const profile = (d: BookingDraft, key: string): SignalProfile => ({
    leadGuest: d.leadGuest,
    phone: store.contact(key)?.phone ?? '',
    email: store.contact(key)?.email ?? '',
    legs: d.legs.map((l) => ({
      localDate: l.service.localDate,
      routeFrom: l.routeFrom,
      routeTo: l.routeTo,
      amountMinor: l.price?.amountMinor ?? null,
      currency: l.price?.currency ?? null,
    })),
  });
  const out: ReviewCandidate[] = [];
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i];
      const b = all[j];
      if (!a || !b) continue;
      const ka = keyOf(a);
      const kb = keyOf(b);
      if (!touched.has(ka) && !touched.has(kb)) continue;
      const verdict = compareSignals(profile(a, ka), profile(b, kb));
      if (verdict) out.push({ kind: verdict.kind, bookings: [ka, kb], signals: verdict.signals });
    }
  }
  return out;
}
