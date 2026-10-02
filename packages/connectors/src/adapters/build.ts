import { pass, stop, toPrice, type Step } from '../common.js';
import type { CanonicalStatus, EventType, Leg, Normalized, NormalizedEvent, Price } from '../types.js';

/** Shared final step of every mock adapter: status crosswalk + price; unknown values quarantine the event. */
export function finish(input: {
  eventId: string;
  eventType: EventType | undefined;
  externalBookingId: string;
  version: number;
  statusRaw: string;
  statusCrosswalk: Readonly<Record<string, CanonicalStatus>>;
  legs: readonly Step<Leg>[];
  price: Step<Price | undefined>;
  partnerMetadata: Record<string, unknown>;
}): Normalized {
  if (!input.externalBookingId) return { ok: false, reason: 'missing_field', detail: 'booking id missing' };
  if (!input.eventType) return { ok: false, reason: 'unknown_status', detail: 'unknown event type' };
  const canonical = input.statusCrosswalk[input.statusRaw];
  if (!canonical)
    return {
      ok: false,
      reason: 'unknown_status',
      detail: `partner status "${input.statusRaw}" is not in the crosswalk`,
    };
  const legs: Leg[] = [];
  for (const l of input.legs) {
    if (!l.ok) return { ok: false, reason: l.reason, detail: l.detail };
    legs.push(l.value);
  }
  if (legs.length === 0) return { ok: false, reason: 'missing_field', detail: 'no legs' };
  if (!input.price.ok) return { ok: false, reason: input.price.reason, detail: input.price.detail };
  const event: NormalizedEvent = {
    event_id: input.eventId,
    event_type: input.eventType,
    booking_direction: 'INBOUND_SUPPLIER',
    external_booking_id: input.externalBookingId,
    version: input.version,
    service_type: 'transfer',
    legs,
    ...(input.price.value ? { price: input.price.value } : {}),
    partner_status_raw: input.statusRaw,
    canonical_status: canonical,
    partner_metadata: input.partnerMetadata,
  };
  return { ok: true, event };
}

export { pass, stop, toPrice };
