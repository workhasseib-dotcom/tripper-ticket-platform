import { describe, expect, it } from 'vitest';
import { bookingKey, mockIntuiHypothetical, mockOnway, genericMarketplace } from '../src/index.js';
import {
  NOW,
  TS,
  genericBody,
  genericHeaders,
  intuiBody,
  intuiHeaders,
  lab,
  onwayBody,
  onwayHeaders,
  sign,
} from './fixtures.js';

const recv = (
  gw: ReturnType<typeof lab>,
  connectionId: string,
  body: string,
  headers: Record<string, string>,
  now = NOW,
) => gw.receive({ connectionId, headers, body, now });

describe('canonical mapping', () => {
  it('three partners with different conventions produce the same canonical leg', () => {
    const gw = lab();
    const a = recv(gw, 'c-intui-a', intuiBody(), intuiHeaders(intuiBody()))[0];
    const b = recv(gw, 'c-onway-a', onwayBody(), onwayHeaders(onwayBody()))[0];
    const c = recv(gw, 'c-generic-a', genericBody(), genericHeaders(genericBody()))[0];
    const legOf = (r: typeof a) => (r?.outcome === 'applied' ? r.event.legs[0] : undefined);
    for (const r of [a, b, c]) {
      expect(r?.outcome).toBe('applied');
      expect(legOf(r)?.service_datetime).toMatchObject({
        local_date: '2026-11-03',
        local_time: '10:20',
        timezone: 'Africa/Cairo',
        instant: '2026-11-03T08:20:00.000Z',
      });
      expect(legOf(r)).toMatchObject({
        kind: 'ARRIVAL',
        vehicle_class: 'MINIVAN',
        pickup: { kind: 'AIRPORT', code: 'HRG' },
      });
    }
    if (a?.outcome === 'applied') {
      expect(a.event).toMatchObject({
        tenant_id: 'tenant-a',
        partner_id: 'intui',
        connection_id: 'c-intui-a',
        connection_mode: 'LIVE',
        booking_direction: 'INBOUND_SUPPLIER',
        partner_status_raw: 'new',
        canonical_status: 'REQUESTED',
        price: { amount_minor: 4500, currency: 'EUR', original_amount: '45.00', basis: 'NET_TO_SUPPLIER' },
      });
      expect(a.event.legs[0]?.extras).toEqual([{ code: 'CHILD_SEAT', quantity: 1 }]);
      expect(a.event.partner_metadata).toEqual({ car_classes: ['minivan'] }); // partner fields stay as metadata
      expect(a.event.provenance).toMatchObject({
        adapter: 'intui',
        mapping_version: 'lab-v1',
        signature_verified: true,
        channel: 'webhook',
      });
    }
  });

  it('marks every mock payload as HYPOTHETICAL until the partner documentation is read', () => {
    expect([
      mockIntuiHypothetical.payloadShape,
      mockOnway.payloadShape,
      genericMarketplace('x').payloadShape,
    ]).toEqual(['HYPOTHETICAL', 'HYPOTHETICAL', 'HYPOTHETICAL']);
  });
});

describe('idempotency and duplicate replay', () => {
  it('a replayed webhook creates no second booking and no second job', () => {
    const gw = lab();
    const body = intuiBody();
    recv(gw, 'c-intui-a', body, intuiHeaders(body));
    const again = recv(gw, 'c-intui-a', body, intuiHeaders(body));
    expect(again[0]?.outcome).toBe('duplicate');
    expect(gw.bookingsOf('tenant-a')).toHaveLength(1);
    expect([...(gw.booking(bookingKey('tenant-a', 'intui', 'I-1001'))?.activeJobs ?? [])]).toEqual([
      'I-1001-A',
    ]);
  });

  it('the same event id with a different body is quarantined, not applied', () => {
    const gw = lab();
    recv(gw, 'c-intui-a', intuiBody(), intuiHeaders(intuiBody()));
    const altered = intuiBody({ price: { sum: '99.00', currency: 'EUR' } });
    expect(recv(gw, 'c-intui-a', altered, intuiHeaders(altered))[0]).toMatchObject({
      outcome: 'quarantined',
      reason: 'event_id_conflict',
    });
    expect(gw.booking(bookingKey('tenant-a', 'intui', 'I-1001'))?.lastEvent.price?.amount_minor).toBe(4500);
  });

  it('rejects bad signatures and replays outside the time window; accepts the rotation secret', () => {
    const gw = lab();
    const body = genericBody();
    expect(
      recv(gw, 'c-generic-a', body, { 'x-signature': sign('wrong', body), 'x-timestamp': TS })[0],
    ).toEqual({ outcome: 'rejected', reason: 'bad_signature' });
    const old = String(Number(TS) - 600);
    expect(
      recv(gw, 'c-generic-a', body, {
        'x-signature': sign('test-secret-generic-a', body, old),
        'x-timestamp': old,
      })[0],
    ).toEqual({ outcome: 'rejected', reason: 'outside_time_window' });
    expect(
      recv(gw, 'c-generic-a', body, genericHeaders(body, 'test-secret-generic-a-next'))[0]?.outcome,
    ).toBe('applied');
    expect(gw.audit.some((a) => a.result === 'rejected:bad_signature')).toBe(true);
  });
});

describe('round trip, amendment and cancellation', () => {
  const rt = (o: {
    id: string;
    rev: number;
    type?: string;
    status?: string;
    depCancelled?: boolean;
    depTime?: string;
  }) =>
    intuiBody({
      id: o.id,
      rev: o.rev,
      type: o.type ?? 'new',
      status: o.status ?? 'confirmed',
      order: 'I-RT',
      transfers: [
        {
          id: 'I-RT-A',
          direction: 'arrival',
          from: { type: 'airport', code: 'HRG', name: 'Airport X' },
          to: { type: 'hotel', name: 'Hotel Alpha' },
          pickup_local: '2026-11-03 10:20',
          pax: { adults: 2 },
        },
        {
          id: 'I-RT-D',
          direction: 'departure',
          from: { type: 'hotel', name: 'Hotel Alpha' },
          to: { type: 'airport', code: 'HRG', name: 'Airport X' },
          pickup_local: o.depTime ?? '2026-11-10 06:00',
          pax: { adults: 2 },
          ...(o.depCancelled ? { cancelled: true } : {}),
        },
      ],
    });

  it('a round trip is one booking with two legs and two jobs', () => {
    const gw = lab();
    const body = rt({ id: 'rt-1', rev: 1 });
    recv(gw, 'c-intui-a', body, intuiHeaders(body));
    const b = gw.booking(bookingKey('tenant-a', 'intui', 'I-RT'));
    expect(gw.bookingsOf('tenant-a')).toHaveLength(1);
    expect([...(b?.legs.keys() ?? [])]).toEqual(['I-RT-A', 'I-RT-D']);
    expect(b?.activeJobs.size).toBe(2);
  });

  it('applies a newer amendment, ignores an older one arriving late, and cancels a single leg', () => {
    const gw = lab();
    const v1 = rt({ id: 'rt-1', rev: 1 });
    const v3 = rt({ id: 'rt-3', rev: 3, type: 'changed', depTime: '2026-11-10 07:30' });
    const v2late = rt({ id: 'rt-2', rev: 2, type: 'changed', depTime: '2026-11-10 05:00' });
    recv(gw, 'c-intui-a', v1, intuiHeaders(v1));
    expect(recv(gw, 'c-intui-a', v3, intuiHeaders(v3))[0]?.outcome).toBe('applied');
    expect(recv(gw, 'c-intui-a', v2late, intuiHeaders(v2late))[0]?.outcome).toBe('stale');
    const key = bookingKey('tenant-a', 'intui', 'I-RT');
    expect(gw.booking(key)?.legs.get('I-RT-D')?.service_datetime.local_time).toBe('07:30');
    const v4 = rt({ id: 'rt-4', rev: 4, type: 'changed', depCancelled: true });
    recv(gw, 'c-intui-a', v4, intuiHeaders(v4));
    expect([...(gw.booking(key)?.activeJobs ?? [])]).toEqual(['I-RT-A']);
    expect([...(gw.booking(key)?.cancelledJobs ?? [])]).toEqual(['I-RT-D']);
  });

  it('a cancellation cancels every job, and its replay changes nothing', () => {
    const gw = lab();
    const v1 = rt({ id: 'rt-1', rev: 1 });
    const cxl = rt({ id: 'rt-c', rev: 2, type: 'cancelled', status: 'cancelled' });
    recv(gw, 'c-intui-a', v1, intuiHeaders(v1));
    recv(gw, 'c-intui-a', cxl, intuiHeaders(cxl));
    expect(recv(gw, 'c-intui-a', cxl, intuiHeaders(cxl))[0]?.outcome).toBe('duplicate');
    const b = gw.booking(bookingKey('tenant-a', 'intui', 'I-RT'));
    expect(b?.status).toBe('CANCELLED');
    expect(b?.activeJobs.size).toBe(0);
    expect(b?.cancelledJobs.size).toBe(2);
  });
});

describe('quarantine: status, time zone, currency', () => {
  it('quarantines an unknown partner status and keeps nothing', () => {
    const gw = lab();
    const body = onwayBody({ state: 'MAYBE' });
    expect(recv(gw, 'c-onway-a', body, onwayHeaders(body))[0]).toMatchObject({
      outcome: 'quarantined',
      reason: 'unknown_status',
    });
    expect(gw.bookingsOf('tenant-a')).toHaveLength(0);
  });

  it('quarantines a leg at a place with no known time zone instead of assuming Cairo', () => {
    const gw = lab();
    const body = intuiBody({
      transfers: [
        {
          id: 'Z-1',
          direction: 'arrival',
          from: { type: 'airport', code: 'ZZZ', name: 'Unknown Airport' },
          to: { type: 'hotel', name: 'Hotel Z' },
          pickup_local: '2026-11-03 10:20',
          pax: { adults: 1 },
        },
      ],
    });
    expect(recv(gw, 'c-intui-a', body, intuiHeaders(body))[0]).toMatchObject({
      outcome: 'quarantined',
      reason: 'unknown_timezone',
    });
  });

  it('keeps original amount and currency; quarantines a missing or symbolic currency', () => {
    const gw = lab();
    const comma = onwayBody({ id: 'm-2', ref: 'OW-2', price: '1250,50', currency: 'egp' });
    const applied = recv(gw, 'c-onway-a', comma, onwayHeaders(comma))[0];
    expect(applied?.outcome === 'applied' && applied.event.price).toEqual({
      original_amount: '1250,50',
      original_currency: 'egp',
      amount_minor: 125050,
      currency: 'EGP',
      basis: 'UNKNOWN',
    });
    const dollar = onwayBody({ id: 'm-3', ref: 'OW-3', currency: '$' });
    expect(recv(gw, 'c-onway-a', dollar, onwayHeaders(dollar))[0]).toMatchObject({
      outcome: 'quarantined',
      reason: 'ambiguous_currency',
    });
    const none = intuiBody({ id: 'n-9', order: 'I-9', price: { sum: '45.00', currency: '' } });
    expect(recv(gw, 'c-intui-a', none, intuiHeaders(none))[0]).toMatchObject({
      outcome: 'quarantined',
      reason: 'missing_currency',
    });
  });
});

describe('partner and tenant isolation', () => {
  it('a payload claiming another partner is rejected, and the same external id from two partners is two bookings', () => {
    const gw = lab();
    const foreign = intuiBody({ partner: 'onway' });
    expect(recv(gw, 'c-intui-a', foreign, intuiHeaders(foreign))[0]).toEqual({
      outcome: 'rejected',
      reason: 'wrong_partner',
    });
    const i = intuiBody({ order: 'SAME-1' });
    const g = genericBody({ ref: 'SAME-1' });
    recv(gw, 'c-intui-a', i, intuiHeaders(i));
    recv(gw, 'c-generic-a', g, genericHeaders(g));
    expect(gw.bookingsOf('tenant-a').map((b) => [b.partnerId, b.externalBookingId])).toEqual([
      ['intui', 'SAME-1'],
      ['generic', 'SAME-1'],
    ]);
  });

  it('a payload signed for one tenant connection cannot enter another tenant', () => {
    const gw = lab();
    const body = intuiBody();
    expect(recv(gw, 'c-intui-b', body, intuiHeaders(body, 'test-secret-intui-a'))[0]).toEqual({
      outcome: 'rejected',
      reason: 'bad_signature',
    });
    recv(gw, 'c-intui-a', body, intuiHeaders(body));
    recv(gw, 'c-intui-b', body, intuiHeaders(body, 'test-secret-intui-b'));
    expect(gw.bookingsOf('tenant-a')).toHaveLength(1);
    expect(gw.bookingsOf('tenant-b')).toHaveLength(1);
    expect(gw.booking(bookingKey('tenant-a', 'intui', 'I-1001'))).not.toBe(
      gw.booking(bookingKey('tenant-b', 'intui', 'I-1001')),
    );
  });
});

describe('modes: read-only first, live writes only when authorized', () => {
  it('a migration connection can be probed but never writes to the partner', () => {
    const gw = lab();
    expect(gw.probe('c-intui-a-migration')).toEqual({
      partnerId: 'intui',
      mode: 'MIGRATION_READ_ONLY',
      payloadShape: 'HYPOTHETICAL',
      bookings: 0,
    });
    expect(
      gw.outbound(
        'c-intui-a-migration',
        { kind: 'accept', externalBookingId: 'I-1001', payload: {}, idempotencyKey: 'k1' },
        NOW,
      ),
    ).toEqual({ ok: false, reason: 'read_only_connection' });
  });

  it('a live connection writes only the kinds the owner authorized, idempotently, and nothing is sent from the lab', () => {
    const gw = lab();
    expect(
      gw.outbound('c-intui-a', { kind: 'rates', payload: { rate: 1 }, idempotencyKey: 'r1' }, NOW),
    ).toEqual({ ok: false, reason: 'not_authorized' });
    const first = gw.outbound(
      'c-intui-a',
      { kind: 'accept', externalBookingId: 'I-1001', payload: {}, idempotencyKey: 'a1' },
      NOW,
    );
    const again = gw.outbound(
      'c-intui-a',
      { kind: 'accept', externalBookingId: 'I-1001', payload: {}, idempotencyKey: 'a1' },
      NOW,
    );
    expect(first).toMatchObject({
      ok: true,
      replayed: false,
      request: { method: 'POST', path: '/mock/orders/I-1001/confirm' },
    });
    expect(again).toMatchObject({ ok: true, replayed: true });
    expect(gw.recordedRequests).toHaveLength(1);
    expect(gw.audit.filter((a) => a.action === 'outbound:rates')[0]?.result).toBe('blocked:not_authorized');
  });
});
