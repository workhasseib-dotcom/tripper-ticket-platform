/**
 * mock-generic-marketplace — a generic signed-webhook marketplace (offset-qualified times, event id in the body).
 * Used as the reference shape for new partners and for Travel Hub's own Partner API webhooks (design only).
 */
import { capabilityMap, type Capability, type CapabilitySupport } from '../capabilities.js';
import { fromInstant, verifyTimestampedHmac, type Step } from '../common.js';
import type {
  AdapterMapping,
  DistributionAdapter,
  EventType,
  InboundAdapter,
  Leg,
  Normalized,
  OutboundChange,
} from '../types.js';
import { finish, stop, toPrice } from './build.js';

interface GPlace {
  kind: 'airport' | 'hotel' | 'port' | 'address';
  code?: string;
  name: string;
}
interface GLeg {
  id: string;
  kind: string;
  start: string;
  pickup: GPlace;
  dropoff: GPlace;
  passengers: { adults: number; children?: number };
  vehicle?: string;
  cancelled?: boolean;
}
interface GBody {
  partner?: string;
  event: { id: string; type: string; version: number };
  booking: { reference: string; status: string; legs: GLeg[]; amount?: { value: string; currency: string } };
}

const TYPES: Record<string, EventType> = {
  'booking.created': 'BOOKING_NEW',
  'booking.updated': 'BOOKING_AMENDED',
  'booking.cancelled': 'BOOKING_CANCELLED',
};
const STATUS = {
  pending: 'REQUESTED',
  accepted: 'CONFIRMED',
  rejected: 'DECLINED',
  cancelled: 'CANCELLED',
  completed: 'COMPLETED',
  no_show: 'NO_SHOW',
} as const;
const KIND: Record<string, Leg['kind']> = {
  arrival: 'ARRIVAL',
  departure: 'DEPARTURE',
  transfer: 'POINT_TO_POINT',
};
const PLACE = { airport: 'AIRPORT', hotel: 'HOTEL', port: 'PORT', address: 'ADDRESS' } as const;

/** Capabilities the generic mock implements; a test may narrow them to model a partner with fewer. */
export const GENERIC_MOCK_CAPABILITIES: Partial<Record<Capability, CapabilitySupport>> = {
  BOOKING_PUSH: 'SUPPORTED',
  WEBHOOKS: 'SUPPORTED',
  ORDER_LIST: 'SUPPORTED',
  GET_BOOKING: 'SUPPORTED',
  AMEND: 'SUPPORTED',
  CANCEL: 'SUPPORTED',
  CONFIRM: 'SUPPORTED',
  DECLINE: 'SUPPORTED',
  PRICE_PUSH: 'SUPPORTED',
  AVAILABILITY_PUSH: 'SUPPORTED',
  MEETING_INSTRUCTIONS: 'SUPPORTED',
  DRIVER_UPDATE: 'SUPPORTED',
  VEHICLE_UPDATE: 'SUPPORTED',
};

export function genericMarketplace(
  partnerId: string,
  declared: Partial<Record<Capability, CapabilitySupport>> = GENERIC_MOCK_CAPABILITIES,
): InboundAdapter & DistributionAdapter {
  return {
    partnerId,
    adapterVersion: '0.1.0-mock',
    payloadShape: 'HYPOTHETICAL',
    capabilities: capabilityMap(declared),

    verify(headers, body, secrets, now) {
      const v = verifyTimestampedHmac(headers['x-signature'], headers['x-timestamp'], body, secrets, now);
      if (!v.ok) return v;
      try {
        const b = JSON.parse(body) as GBody;
        if (b.partner !== undefined && b.partner !== partnerId) return { ok: false, reason: 'wrong_partner' };
        return { ok: true, eventId: b.event?.id ?? null, signedAt: v.signedAt };
      } catch {
        return { ok: false, reason: 'malformed' };
      }
    },

    normalize(body, mapping: AdapterMapping): readonly Normalized[] {
      const b = JSON.parse(body) as GBody;
      const legs = b.booking.legs.map((l): Step<Leg> => {
        const zone = mapping.placeZones[l.pickup.code ?? ''] ?? mapping.placeZones[l.dropoff.code ?? ''];
        const time = fromInstant(l.start, 'OFFSET_IN_VALUE', zone);
        if (!time.ok) return time;
        const kind = KIND[l.kind];
        if (!kind) return stop('missing_field', `unknown leg kind ${l.kind}`);
        return {
          ok: true,
          value: {
            external_leg_id: l.id,
            kind,
            pickup: {
              kind: PLACE[l.pickup.kind],
              name: l.pickup.name,
              ...(l.pickup.code ? { code: l.pickup.code } : {}),
            },
            dropoff: {
              kind: PLACE[l.dropoff.kind],
              name: l.dropoff.name,
              ...(l.dropoff.code ? { code: l.dropoff.code } : {}),
            },
            service_datetime: time.value,
            passengers: {
              adults: l.passengers.adults,
              ...(l.passengers.children ? { children: l.passengers.children } : {}),
            },
            ...(l.vehicle ? { vehicle_class: l.vehicle.toUpperCase() } : {}),
            ...(l.cancelled ? { cancelled: true } : {}),
          },
        };
      });
      return [
        finish({
          eventId: b.event.id,
          eventType: TYPES[b.event.type],
          externalBookingId: b.booking.reference,
          version: b.event.version,
          statusRaw: b.booking.status,
          statusCrosswalk: STATUS,
          legs,
          price: toPrice(
            b.booking.amount?.value,
            b.booking.amount?.currency,
            mapping.currencySymbols,
            '.',
            'GROSS_TO_CUSTOMER',
          ),
          partnerMetadata: {},
        }),
      ];
    },

    toPartnerRequest(change: OutboundChange) {
      return {
        method: change.kind === 'booking_get' ? 'GET' : 'POST',
        path: `/v1/${change.kind}`,
        body: { ...change.payload, idempotency_key: change.idempotencyKey },
      };
    },
  };
}
