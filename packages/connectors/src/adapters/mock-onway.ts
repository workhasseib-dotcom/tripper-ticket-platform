/**
 * mock-onway — HYPOTHETICAL payload shape (UTC instants, decimal comma, nested envelope). NOT OnWayTransfers'
 * real format: their agency/reseller API documentation has not been read, and whether a supplier/provider API
 * exists is REQUIRES_PARTNER_CONTACT. This mock only proves that a partner with different conventions maps into
 * the same canonical contract.
 */
import { capabilityMap } from '../capabilities.js';
import { fromInstant, verifyTimestampedHmac, type Step } from '../common.js';
import type { AdapterMapping, EventType, InboundAdapter, Leg, Normalized } from '../types.js';
import { finish, stop, toPrice } from './build.js';

interface OnwaySegment {
  SegRef: string;
  Dir: string;
  PickupUTC: string;
  From: { Code?: string; Name: string };
  To: { Code?: string; Name: string };
  Adults: string;
  Vehicle?: string;
  Cxl?: string;
}
interface OnwayEnvelope {
  Envelope: {
    MsgId: string;
    Partner?: string;
    Action: string;
    Booking: {
      Ref: string;
      Rev: string;
      State: string;
      Segments: OnwaySegment[];
      Price?: string;
      Currency?: string;
      Lead?: string;
    };
  };
}

const ACTIONS: Record<string, EventType> = {
  BOOK: 'BOOKING_NEW',
  MODIFY: 'BOOKING_AMENDED',
  CANCEL: 'BOOKING_CANCELLED',
};
const STATE = {
  PEND: 'REQUESTED',
  OK: 'CONFIRMED',
  REJ: 'DECLINED',
  CXL: 'CANCELLED',
  DONE: 'COMPLETED',
  NS: 'NO_SHOW',
} as const;
const DIR: Record<string, Leg['kind']> = { IN: 'ARRIVAL', OUT: 'DEPARTURE', P2P: 'POINT_TO_POINT' };

export const mockOnway: InboundAdapter = {
  partnerId: 'onway',
  adapterVersion: '0.1.0-mock',
  payloadShape: 'HYPOTHETICAL',
  // What this mock implements (signed pushes only); OnWay's real supplier capabilities are UNKNOWN.
  capabilities: capabilityMap({ BOOKING_PUSH: 'SUPPORTED', WEBHOOKS: 'SUPPORTED' }),

  verify(headers, body, secrets, now) {
    const v = verifyTimestampedHmac(headers['x-onway-sig'], headers['x-onway-ts'], body, secrets, now);
    if (!v.ok) return v;
    try {
      const e = (JSON.parse(body) as OnwayEnvelope).Envelope;
      if (e.Partner !== undefined && e.Partner !== 'onway') return { ok: false, reason: 'wrong_partner' };
      return { ok: true, eventId: e.MsgId ?? null, signedAt: v.signedAt };
    } catch {
      return { ok: false, reason: 'malformed' };
    }
  },

  normalize(body, mapping: AdapterMapping): readonly Normalized[] {
    const e = (JSON.parse(body) as OnwayEnvelope).Envelope;
    const b = e.Booking;
    const legs = b.Segments.map((s): Step<Leg> => {
      const zone = mapping.placeZones[s.From.Code ?? ''] ?? mapping.placeZones[s.To.Code ?? ''];
      const time = fromInstant(s.PickupUTC, 'UTC', zone);
      if (!time.ok) return time;
      const kind = DIR[s.Dir];
      if (!kind) return stop('missing_field', `unknown direction ${s.Dir}`);
      const adults = Number(s.Adults);
      if (!Number.isInteger(adults) || adults < 1) return stop('missing_field', 'adults');
      return {
        ok: true,
        value: {
          external_leg_id: s.SegRef,
          kind,
          pickup: {
            kind: s.From.Code ? 'AIRPORT' : 'POINT',
            name: s.From.Name,
            ...(s.From.Code ? { code: s.From.Code } : {}),
          },
          dropoff: {
            kind: s.To.Code ? 'AIRPORT' : 'HOTEL',
            name: s.To.Name,
            ...(s.To.Code ? { code: s.To.Code } : {}),
          },
          service_datetime: time.value,
          passengers: { adults, ...(b.Lead ? { lead_name: b.Lead } : {}) },
          ...(s.Vehicle === 'VAN'
            ? { vehicle_class: 'MINIVAN' }
            : s.Vehicle === 'CAR'
              ? { vehicle_class: 'SEDAN' }
              : {}),
          ...(s.Cxl === 'Y' ? { cancelled: true } : {}),
        },
      };
    });
    return [
      finish({
        eventId: e.MsgId,
        eventType: ACTIONS[e.Action],
        externalBookingId: b.Ref,
        version: Number(b.Rev),
        statusRaw: b.State,
        statusCrosswalk: STATE,
        legs,
        price: toPrice(b.Price, b.Currency, mapping.currencySymbols, ',', 'UNKNOWN'),
        partnerMetadata: { vehicles: b.Segments.map((s) => s.Vehicle ?? null) },
      }),
    ];
  },
};
