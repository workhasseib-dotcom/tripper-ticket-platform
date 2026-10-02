/**
 * mock-intui-hypothetical — an INVENTED payload shape. It is NOT Intui's API format and claims no fidelity to it.
 * The authoritative documentation (fleet.intui.travel/en/apifleet/) has not been captured yet (gate G1). This mock
 * only exercises the gateway and the canonical mapping for capabilities Intui documents (new orders, confirm/
 * decline, amendments, cancellations, prices, meeting instructions, driver/car details). Documented examples will
 * live separately in `fixtures/intui-documented/` (gate G3) — this file is not edited into them.
 */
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
    const path: Record<OutboundChange['kind'], string> = {
      service_areas: '/mock/areas',
      vehicle_classes: '/mock/cars',
      availability: '/mock/availability',
      rates: '/mock/offers',
      accept: `/mock/orders/${change.externalBookingId}/confirm`,
      decline: `/mock/orders/${change.externalBookingId}/decline`,
      meeting_instructions: `/mock/orders/${change.externalBookingId}/meeting`,
      driver_assignment: `/mock/orders/${change.externalBookingId}/driver`,
      vehicle_assignment: `/mock/orders/${change.externalBookingId}/car`,
      reseller_search: '/mock/n-a',
      reseller_book: '/mock/n-a',
      reseller_cancel: '/mock/n-a',
    };
    return {
      method: 'POST',
      path: path[change.kind],
      body: { ...change.payload, request_id: change.idempotencyKey },
    };
  },
};
