// Synthetic, non-personal fixtures for the mock connector lab. Shapes are HYPOTHETICAL (not partner formats);
// names are "TEST GUEST", places are fictional, secrets are test-only literals that exist only in this test file.
import {
  genericMarketplace,
  hmacHex,
  IntegrationGateway,
  mockIntui,
  mockOnway,
  type Connection,
} from '../src/index.js';

export const NOW = '2026-10-02T12:00:00.000Z';
export const TS = String(Date.parse(NOW) / 1000);

const TEST_SECRETS: Record<string, string[]> = {
  'ref:intui-a': ['test-secret-intui-a'],
  'ref:intui-b': ['test-secret-intui-b'],
  'ref:onway-a': ['test-secret-onway-a'],
  'ref:generic-a': ['test-secret-generic-a', 'test-secret-generic-a-next'],
  'ref:intui-a-migration': ['test-secret-intui-a-ro'],
};

export const mapping = {
  mappingVersion: 'lab-v1',
  placeZones: { HRG: 'Africa/Cairo', SSH: 'Africa/Cairo', XBER: 'Europe/Berlin' },
};

const conn = (
  c: Partial<Connection> & Pick<Connection, 'tenantId' | 'partnerId' | 'connectionId' | 'secretRef'>,
): Connection => ({
  mode: 'LIVE',
  channel: 'webhook',
  mapping,
  authorizedLiveWrites: [],
  ...c,
});

export function lab() {
  const generic = genericMarketplace('generic');
  const gw = new IntegrationGateway(
    { intui: mockIntui, onway: mockOnway, generic },
    { intui: mockIntui, generic },
    (ref) => TEST_SECRETS[ref] ?? [],
  );
  gw.addConnection(
    conn({
      tenantId: 'tenant-a',
      partnerId: 'intui',
      connectionId: 'c-intui-a',
      secretRef: 'ref:intui-a',
      authorizedLiveWrites: ['accept'],
    }),
  );
  gw.addConnection(
    conn({ tenantId: 'tenant-b', partnerId: 'intui', connectionId: 'c-intui-b', secretRef: 'ref:intui-b' }),
  );
  gw.addConnection(
    conn({ tenantId: 'tenant-a', partnerId: 'onway', connectionId: 'c-onway-a', secretRef: 'ref:onway-a' }),
  );
  gw.addConnection(
    conn({
      tenantId: 'tenant-a',
      partnerId: 'generic',
      connectionId: 'c-generic-a',
      secretRef: 'ref:generic-a',
    }),
  );
  gw.addConnection(
    conn({
      tenantId: 'tenant-a',
      partnerId: 'intui',
      connectionId: 'c-intui-a-migration',
      secretRef: 'ref:intui-a-migration',
      mode: 'MIGRATION_READ_ONLY',
      channel: 'poll',
    }),
  );
  return gw;
}

export const sign = (secret: string, body: string, ts = TS) => hmacHex(secret, `${ts}.${body}`);

export function intuiBody(
  o: {
    id?: string;
    type?: string;
    order?: string;
    rev?: number;
    status?: string;
    transfers?: unknown[];
    price?: unknown;
    partner?: string;
  } = {},
) {
  return JSON.stringify({
    notification_id: o.id ?? 'n-1',
    ...(o.partner ? { partner: o.partner } : {}),
    type: o.type ?? 'new',
    order: {
      order_id: o.order ?? 'I-1001',
      revision: o.rev ?? 1,
      status: o.status ?? 'new',
      lead_name: 'TEST GUEST 001',
      transfers: o.transfers ?? [
        {
          id: 'I-1001-A',
          direction: 'arrival',
          from: { type: 'airport', code: 'HRG', name: 'Airport X' },
          to: { type: 'hotel', name: 'Hotel Alpha' },
          pickup_local: '2026-11-03 10:20',
          pax: { adults: 2, children: 1 },
          car_class: 'minivan',
          flight: 'XX123',
          child_seats: 1,
        },
      ],
      price: o.price === undefined ? { sum: '45.00', currency: 'EUR' } : o.price,
    },
  });
}

export const intuiHeaders = (body: string, secret = 'test-secret-intui-a', ts = TS) => ({
  'x-mock-intui-signature': sign(secret, body, ts),
  'x-mock-intui-timestamp': ts,
});

export function onwayBody(
  o: {
    id?: string;
    action?: string;
    ref?: string;
    rev?: string;
    state?: string;
    currency?: string;
    price?: string;
  } = {},
) {
  return JSON.stringify({
    Envelope: {
      MsgId: o.id ?? 'm-1',
      Action: o.action ?? 'BOOK',
      Booking: {
        Ref: o.ref ?? 'OW-1',
        Rev: o.rev ?? '1',
        State: o.state ?? 'PEND',
        Lead: 'TEST GUEST 002',
        Price: o.price ?? '45,00',
        Currency: o.currency ?? 'EUR',
        Segments: [
          {
            SegRef: 'OW-1-1',
            Dir: 'IN',
            PickupUTC: '2026-11-03T08:20:00Z',
            From: { Code: 'HRG', Name: 'Airport X' },
            To: { Name: 'Hotel Alpha' },
            Adults: '2',
            Vehicle: 'VAN',
          },
        ],
      },
    },
  });
}
export const onwayHeaders = (body: string) => ({
  'x-onway-sig': sign('test-secret-onway-a', body),
  'x-onway-ts': TS,
});

export function genericBody(
  o: { id?: string; type?: string; version?: number; ref?: string; status?: string; legs?: unknown[] } = {},
) {
  return JSON.stringify({
    event: { id: o.id ?? 'e-1', type: o.type ?? 'booking.created', version: o.version ?? 1 },
    booking: {
      reference: o.ref ?? 'G-1',
      status: o.status ?? 'pending',
      legs: o.legs ?? [
        {
          id: 'G-1-A',
          kind: 'arrival',
          start: '2026-11-03T10:20:00+02:00',
          pickup: { kind: 'airport', code: 'HRG', name: 'Airport X' },
          dropoff: { kind: 'hotel', name: 'Hotel Alpha' },
          passengers: { adults: 2 },
          vehicle: 'minivan',
        },
      ],
      amount: { value: '45.00', currency: 'EUR' },
    },
  });
}
export const genericHeaders = (body: string, secret = 'test-secret-generic-a') => ({
  'x-signature': sign(secret, body),
  'x-timestamp': TS,
});
