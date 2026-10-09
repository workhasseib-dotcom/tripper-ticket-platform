/**
 * Normalization + deterministic validation. AI output never bypasses this step: every candidate, whatever its
 * method, is normalized and validated here. Required fields follow `08-AI-BRAIN.md` §4 (critical fields).
 */
import { isValidTimeZone, toInstant } from '@travel-os/domain-kernel';
import type { TenantIntakeConfig } from './config.js';
import type {
  ExtractedBooking,
  Field,
  NormalizedBooking,
  NormalizedLeg,
  ProviderId,
  QuarantineEntry,
  Recognition,
  ServiceType,
} from './types.js';

export const NORMALIZATION_VERSION = 'uoi1-norm-1';

export interface ValidationResult {
  readonly normalized: NormalizedBooking;
  readonly errors: QuarantineEntry[];
  readonly warnings: string[];
  readonly missing: string[];
  /** Confidence of the fields that matter for this service (lowest wins); 1 when none were found. */
  readonly criticalConfidence: number;
}

const DAY = 86_400_000;

export function validate(
  x: ExtractedBooking,
  provider: Recognition<ProviderId>,
  service: Recognition<ServiceType | null>,
  config: TenantIntakeConfig,
  receivedAt: string,
  statusWords: Readonly<Record<string, string>>,
): ValidationResult {
  const errors: QuarantineEntry[] = [];
  const warnings: string[] = x.unparsed.filter((u) => u.startsWith('!')).map((u) => u.slice(1));
  const missing: string[] = [];
  const confidences: number[] = [];
  const use = <T>(f: Field<T> | undefined): T | null => {
    if (!f) return null;
    confidences.push(f.confidence);
    return f.value;
  };

  if (provider.value === 'UNKNOWN')
    errors.push({
      reason: 'UNKNOWN_PROVIDER',
      detail: provider.signals.length ? provider.signals.join(', ') : 'no provider signal',
    });
  if (service.value === null)
    errors.push({
      reason: 'UNKNOWN_SERVICE',
      detail: service.signals.length ? service.signals.join(', ') : 'no service signal',
    });
  if (x.statusRaw && statusWords[x.statusRaw.value.toLowerCase()] === undefined)
    errors.push({
      reason: 'UNKNOWN_STATUS',
      field: 'status',
      detail: `status "${x.statusRaw.value}" is not in the confirmed vocabulary`,
    });

  // Two different values for one fact are never resolved by picking one.
  const conflicting = [...new Set(warnings.filter((w) => w.startsWith('conflicting_')))];
  if (conflicting.length)
    errors.push({
      reason: 'EXTRACTION_LOW_CONFIDENCE',
      detail: `the source states different values for: ${conflicting.map((w) => w.slice('conflicting_'.length)).join(', ')}`,
    });
  // FC-7: a passenger count read ambiguously is never guessed; it stays an error until the operator states it.
  const paxKeys = ['adults', 'children', 'infants', 'paxTotal'] as const;
  const paxAmbiguous = paxKeys.filter(
    (k) => warnings.includes(`pax_ambiguous:${k}`) && x[k]?.method !== 'OPERATOR',
  );
  if (paxAmbiguous.length)
    errors.push({
      reason: 'EXTRACTION_LOW_CONFIDENCE',
      field: 'pax',
      detail: `passenger counts are not stated unambiguously: ${paxAmbiguous.join(', ')}`,
    });
  if (provider.value === 'B2B_PARTNER_UNKNOWN') warnings.push('b2b_partner_not_in_partner_list');
  // AMBIGUOUS_TIME: a bare time that may be the pickup or the flight time is assigned to neither → review required.
  // Resolved once the operator states the pickup time or the flight time of that leg.
  const ambiguous = x.legs
    .filter((l) => l.ambiguousTime && l.time?.method !== 'OPERATOR' && l.flightTime?.method !== 'OPERATOR')
    .map((l) => l.ambiguousTime?.value ?? '');
  for (const a of ambiguous) warnings.push(`ambiguous_time:${a}`);
  if (ambiguous.length)
    errors.push({
      reason: 'EXTRACTION_LOW_CONFIDENCE',
      field: 'time',
      detail: `AMBIGUOUS_TIME: ${ambiguous.join(', ')} may be the pickup or the flight time — state which (review required)`,
    });
  // Dates whose day/month order or year is not written are never guessed.
  for (const w of warnings) {
    if (w.startsWith('date_ambiguous_day_month'))
      errors.push({
        reason: 'INVALID_DATE',
        field: 'date',
        detail: `${w.split(':')[1]}: day/month order is not confirmed for this tenant`,
      });
    if (w.startsWith('date_no_year')) missing.push(`year of ${w.split(':')[1]}`);
    if (w.startsWith('date_invalid'))
      errors.push({
        reason: 'INVALID_DATE',
        field: 'date',
        detail: `${w.split(':')[1]} is not a valid date`,
      });
  }

  const legs: NormalizedLeg[] = x.legs.map((l, i) => {
    const date = use(l.date);
    const time = use(l.time);
    const pickup = use(l.pickup);
    const dropoff = use(l.dropoff);
    const zone = pickup?.zone ?? dropoff?.zone ?? x.hotel?.value.zone ?? null;
    let instant: string | null = null;
    if (date) {
      const t = Date.parse(`${date}T00:00:00Z`);
      const r = Date.parse(receivedAt);
      if (t < r - 366 * DAY || t > r + 2 * 366 * DAY)
        errors.push({
          reason: 'INVALID_DATE',
          field: `legs[${i}].date`,
          detail: `${date} is outside the plausible window around ${receivedAt.slice(0, 10)}`,
        });
    }
    if (date && time) {
      if (!zone || !isValidTimeZone(zone))
        errors.push({
          reason: 'UNKNOWN_TIMEZONE',
          field: `legs[${i}]`,
          detail: 'service place is not in the tenant place catalogue',
        });
      else instant = toInstant({ localDate: date, localTime: time, tz: zone }).toISOString();
    }
    return {
      direction: use(l.direction),
      localDate: date,
      localTime: time,
      flightTime: l.flightTime?.value ?? null,
      timezone: zone,
      instant,
      pickup,
      dropoff,
      flight: use(l.flight),
    };
  });

  const adults = use(x.adults);
  const children = use(x.children);
  const infants = use(x.infants);
  const paxTotal = use(x.paxTotal);
  const total = (adults ?? 0) + (children ?? 0) + (infants ?? 0);
  if ((adults !== null && adults < 1) || (paxTotal !== null && paxTotal < 1))
    errors.push({
      reason: 'INVALID_PASSENGER_COUNT',
      field: 'pax',
      detail: 'at least one adult / passenger is required',
    });
  if (Math.max(total, paxTotal ?? 0) > config.maxPax)
    errors.push({
      reason: 'INVALID_PASSENGER_COUNT',
      field: 'pax',
      detail: `more than ${config.maxPax} passengers`,
    });
  if (paxTotal !== null && adults !== null && total > paxTotal)
    errors.push({
      reason: 'INVALID_PASSENGER_COUNT',
      field: 'pax',
      detail: `pax total ${paxTotal} is less than adults + children + infants (${total})`,
    });
  if (paxTotal !== null && adults === null) warnings.push('pax_split_unknown');

  if (x.priceIssue) {
    // (messages quote at most 80 characters of the evidence; the full span stays in the evidence itself)
    const ev = x.priceIssue.evidence.text;
    const quoted = ev.length > 80 ? `${ev.slice(0, 80)}…` : ev;
    if (x.priceIssue.reason === 'invalid_amount') warnings.push(`price_unreadable:${quoted}`);
    // a unit price is not a booking total: kept as a warning, never put into the draft as the price
    else if (x.priceIssue.reason === 'per_unit_price') warnings.push(`price_per_unit:${quoted}`);
    else
      errors.push({
        reason: 'MISSING_CURRENCY',
        field: 'price',
        detail: `${x.priceIssue.reason}: "${quoted}" (no currency is assumed)`,
      });
  }

  const intent = x.intent.value;
  // Required fields per service (NEW bookings). AMEND/CANCEL need the booking reference.
  if (intent === 'AMEND' || intent === 'CANCEL') {
    if (!x.externalBookingId) missing.push('booking reference (to find the booking to change)');
  } else if (service.value === 'TRANSFER') {
    if (!x.leadName) missing.push('lead traveller name');
    if (adults === null && paxTotal === null) missing.push('number of passengers');
    if (legs.length === 0) missing.push('transfer details (direction, date, time, pickup, drop-off)');
    legs.forEach((l, i) => {
      const n = legs.length > 1 ? ` (leg ${i + 1})` : '';
      if (!l.direction) missing.push(`direction${n}: arrival, departure or point-to-point`);
      if (!l.localDate) missing.push(`service date${n}`);
      if (!l.localTime)
        missing.push(`${l.direction === 'ARRIVAL' ? 'arrival / pickup time' : 'pickup time'}${n}`);
      if (!l.pickup) missing.push(`pickup place${n}`);
      if (!l.dropoff) missing.push(`drop-off place${n}`);
      if (l.direction === 'ARRIVAL' && !l.flight) missing.push(`arrival flight number${n}`);
    });
  } else if (service.value === 'TOUR' || service.value === 'ACTIVITY' || service.value === 'GUIDE') {
    if (!x.leadName) missing.push('lead traveller name');
    if (adults === null && paxTotal === null) missing.push('number of passengers');
    if (!legs.some((l) => l.localDate)) missing.push('service date');
  } else if (service.value === 'HOTEL') {
    if (!x.leadName) missing.push('lead traveller name');
    if (!x.hotel) missing.push('hotel');
    if (!x.stay?.checkIn) missing.push('check-in date');
    if (!x.stay?.checkOut && !x.stay?.nights) missing.push('check-out date or nights');
  } else if (service.value === 'PACKAGE') {
    if (!x.leadName) missing.push('lead traveller name');
    if (adults === null && paxTotal === null) missing.push('number of passengers');
  }
  if (missing.length && !missing.every((m) => m.startsWith('year of')))
    errors.push({ reason: 'MISSING_REQUIRED_FIELD', detail: missing.join('; ') });
  else if (missing.length)
    errors.push({ reason: 'INVALID_DATE', field: 'date', detail: `year not written: ${missing.join('; ')}` });

  // Round trips: one booking, several legs; ambiguity goes to a human.
  const directions = legs.map((l) => l.direction);
  if (x.roundTripMarker && !(directions.includes('ARRIVAL') && directions.includes('DEPARTURE')))
    errors.push({
      reason: 'POTENTIAL_ROUND_TRIP',
      detail: 'round trip mentioned but both legs are not described',
    });
  if (new Set(directions.filter(Boolean)).size < directions.filter(Boolean).length)
    errors.push({ reason: 'POTENTIAL_ROUND_TRIP', detail: 'several legs with the same direction' });

  const normalized: NormalizedBooking = {
    provider: provider.value,
    serviceType: service.value,
    intent,
    externalBookingId: use(x.externalBookingId),
    leadName: use(x.leadName),
    phone: x.phone?.value ?? null,
    email: x.email?.value ?? null,
    adults,
    children,
    infants,
    paxTotal,
    hotel: use(x.hotel),
    legs,
    price: use(x.price),
    productHint: x.productHint?.value ?? null,
    passportRequirement: x.passportPresent ? 'RECEIVED' : null,
    roomNumberProvided: x.roomNumberPresent,
  };
  return {
    normalized,
    errors,
    warnings,
    missing,
    criticalConfidence: confidences.length ? Math.min(...confidences) : 1,
  };
}
