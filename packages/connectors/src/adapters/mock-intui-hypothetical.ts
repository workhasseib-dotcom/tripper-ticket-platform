/**
 * mock-intui-hypothetical — an INVENTED payload shape. It is NOT Intui's API format and claims no fidelity to it.
 * The authoritative documentation (fleet.intui.travel/en/apifleet/) has not been captured yet (gate G1). This mock
 * only exercises the gateway and the canonical mapping for capabilities Intui documents (new orders, confirm/
 * decline, amendments, cancellations, prices, meeting instructions, driver/car details). Documented examples will
 * live separately in `fixtures/intui-documented/` (gate G3) — this file is not edited into them.
 */
import { capabilityMap } from '../capabilities.js';
import { fromLocal, verifyTimestampedHmac, type Step } from '../common.js';
import type {
  AdapterMapping,
  DistributionAdapter,
  EventType,
  InboundAdapter,
  Leg,
  Normalized,
  OutboundChange,
  Place,
} from '../types.js';
import { finish, stop, toPrice } from './build.js';

interface IntuiPlace {
  type: string;
  code?: string;
  name: string;
}
interface IntuiTransfer {
  id: string;
  direction: string;
  from: IntuiPlace;
  to: IntuiPlace;
  pickup_local: string;
  pax: { adults: number; children?: number; infants?: number };
  car_class?: string;
  flight?: string;
  child_seats?: number;
  cancelled?: boolean;
}
interface IntuiNotification {
  notification_id: string;
  partner?: string;
  type: string;
  order: {
    order_id: string;
    revision: number;
    status: string;
    transfers: IntuiTransfer[];
    price?: { sum: string; currency: string };
    lead_name?: string;
  };
}

const TYPES: Record<string, EventType> = {
  new: 'BOOKING_NEW',
  changed: 'BOOKING_AMENDED',
  cancelled: 'BOOKING_CANCELLED',
  status: 'STATUS_CHANGED',
};
const STATUS = {
  new: 'REQUESTED',
  confirmed: 'CONFIRMED',
  declined: 'DECLINED',
  cancelled: 'CANCELLED',
  completed: 'COMPLETED',
  noshow: 'NO_SHOW',
} as const;
const KIND: Record<string, Leg['kind']> = {
  arrival: 'ARRIVAL',
  departure: 'DEPARTURE',
  city: 'POINT_TO_POINT',
};
const VEHICLE: Record<string, string> = { sedan: 'SEDAN', minivan: 'MINIVAN', minibus: 'MINIBUS' };

const place = (p: IntuiPlace): Place => ({
  kind: p.type === 'airport' ? 'AIRPORT' : p.type === 'hotel' ? 'HOTEL' : 'POINT',
  name: p.name,
  ...(p.code ? { code: p.code } : {}),
});

export const mockIntuiHypothetical: InboundAdapter & DistributionAdapter = {
  partnerId: 'intui',
  adapterVersion: '0.1.0-hypothetical',
  payloadShape: 'HYPOTHETICAL',
  // ARCHITECTURE TEST ONLY: what this mock implements. Intui's documented capabilities are recorded per role in
  // docs/integrations/partner-capabilities.v1.yaml; this map is never evidence about Intui.
  capabilities: capabilityMap({
    BOOKING_PUSH: 'SUPPORTED',
    WEBHOOKS: 'SUPPORTED',
    POLLING: 'SUPPORTED',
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
    HISTORICAL_EXPORT: 'UNSUPPORTED',
  }),

  verify(headers, body, secrets, now) {
    const v = verifyTimestampedHmac(
      headers['x-mock-intui-signature'],
      headers['x-mock-intui-timestamp'],
      body,
      secrets,
      now,
    );
    if (!v.ok) return v;
    try {
      const n = JSON.parse(body) as IntuiNotification;
      if (n.partner !== undefined && n.partner !== 'intui') return { ok: false, reason: 'wrong_partner' };
      return { ok: true, eventId: n.notification_id ?? null, signedAt: v.signedAt };
    } catch {
      return { ok: false, reason: 'malformed' };
    }
  },

  normalize(body, mapping: AdapterMapping): readonly Normalized[] {
    const n = JSON.parse(body) as IntuiNotification;
    const o = n.order;
    const legs = o.transfers.map((t): Step<Leg> => {
      const zone = mapping.placeZones[t.from.code ?? ''] ?? mapping.placeZones[t.to.code ?? ''];
      const time = fromLocal(t.pickup_local, zone);
      if (!time.ok) return time;
      const kind = KIND[t.direction];
      if (!kind) return stop('missing_field', `unknown direction ${t.direction}`);
      const vehicle = t.car_class ? VEHICLE[t.car_class] : undefined;
      return {
        ok: true,
        value: {
          external_leg_id: t.id,
          kind,
          pickup: place(t.from),
          dropoff: place(t.to),
          service_datetime: time.value,
          passengers: {
            adults: t.pax.adults,
            ...(t.pax.children ? { children: t.pax.children } : {}),
            ...(t.pax.infants ? { infants: t.pax.infants } : {}),
            ...(o.lead_name ? { lead_name: o.lead_name } : {}),
          },
          ...(vehicle ? { vehicle_class: vehicle } : {}),
          ...(t.flight ? { flight: { number: t.flight } } : {}),
          ...(t.child_seats ? { extras: [{ code: 'CHILD_SEAT', quantity: t.child_seats }] } : {}),
          ...(t.cancelled ? { cancelled: true } : {}),
        },
      };
    });
    return [
      finish({
        eventId: n.notification_id,
        eventType: TYPES[n.type],
        externalBookingId: o.order_id,
        version: o.revision,
        statusRaw: o.status,
        statusCrosswalk: STATUS,
        legs,
        price: toPrice(o.price?.sum, o.price?.currency, mapping.currencySymbols, '.', 'NET_TO_SUPPLIER'),
        partnerMetadata: { car_classes: o.transfers.map((t) => t.car_class ?? null) },
      }),
    ];
  },

  toPartnerRequest(change: OutboundChange) {
    const id = change.externalBookingId;
    // Deliberately a POST for the order search: read-only is decided by the operation's effect, not the method.
    const route: Record<OutboundChange['kind'], readonly [string, string]> = {
      service_areas: ['POST', '/mock/areas'],
      vehicle_classes: ['POST', '/mock/cars'],
      availability: ['POST', '/mock/availability'],
      rates: ['POST', '/mock/offers'],
      accept: ['POST', `/mock/orders/${id}/confirm`],
      decline: ['POST', `/mock/orders/${id}/decline`],
      meeting_instructions: ['POST', `/mock/orders/${id}/meeting`],
      driver_assignment: ['POST', `/mock/orders/${id}/driver`],
      vehicle_assignment: ['POST', `/mock/orders/${id}/car`],
      order_list: ['POST', '/mock/orders/search'],
      booking_get: ['GET', `/mock/orders/${id}`],
      reseller_search: ['POST', '/mock/n-a'],
      reseller_book: ['POST', '/mock/n-a'],
      reseller_amend: ['POST', '/mock/n-a'],
      reseller_cancel: ['POST', '/mock/n-a'],
      historical_export: ['GET', '/mock/n-a'],
      reconciliation_export: ['GET', '/mock/n-a'],
      price_read: ['GET', '/mock/n-a'],
      availability_read: ['GET', '/mock/n-a'],
    };
    const [method, path] = route[change.kind];
    return { method, path, body: { ...change.payload, request_id: change.idempotencyKey } };
  },
};
