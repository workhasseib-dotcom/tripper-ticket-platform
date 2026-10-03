// Intui pilot readiness — the owner's required scenarios (P14-J review, 2026-10-02), run as ARCHITECTURE tests on the
// HYPOTHETICAL Intui shape. Every scenario is re-run on documented fixtures once gate G1/G3 are met
// (fixtures/intui-documented/). Nothing here calls Intui.
import { describe, expect, it } from 'vitest';
import {
  bookingKey,
  INTUI_LIVE_SUPPLIER,
  INTUI_MIGRATION_READONLY,
  type TransportResponse,
} from '../src/index.js';
import { NOW, conn, intuiBody, intuiHeaders, lab } from './fixtures.js';

const KEY = bookingKey('tenant-a', 'intui', 'I-1001');
const deliver = (gw: ReturnType<typeof lab>, body: string) =>
  gw.receive({ connectionId: 'c-intui-a', headers: intuiHeaders(body), body, now: NOW });
const noWait = async () => undefined;

describe('Intui pilot scenarios (hypothetical payloads)', () => {
  it('NEW BOOKING and DUPLICATE DELIVERY', () => {
    const gw = lab();
    expect(deliver(gw, intuiBody())[0]?.outcome).toBe('applied');
    expect(deliver(gw, intuiBody())[0]?.outcome).toBe('duplicate');
    expect(gw.booking(KEY)?.activeJobs.size).toBe(1);
  });

  it('AMENDMENT, OUT-OF-ORDER AMENDMENT and PRICE CHANGE', () => {
    const gw = lab();
    deliver(gw, intuiBody());
    const v3 = intuiBody({
      id: 'n-3',
      type: 'changed',
      rev: 3,
      status: 'confirmed',
      price: { sum: '52.00', currency: 'EUR' },
    });
    const v2 = intuiBody({
      id: 'n-2',
      type: 'changed',
      rev: 2,
      status: 'confirmed',
      price: { sum: '40.00', currency: 'EUR' },
    });
    expect(deliver(gw, v3)[0]?.outcome).toBe('applied');
    expect(deliver(gw, v2)[0]?.outcome).toBe('stale');
    expect(gw.booking(KEY)?.lastEvent.price).toMatchObject({ amount_minor: 5200, original_amount: '52.00' });
    expect(gw.booking(KEY)?.version).toBe(3);
  });

  it('CANCELLATION', () => {
    const gw = lab();
    deliver(gw, intuiBody());
    deliver(gw, intuiBody({ id: 'n-c', type: 'cancelled', rev: 2, status: 'cancelled' }));
    expect(gw.booking(KEY)).toMatchObject({ status: 'CANCELLED', statusRaw: 'cancelled' });
    expect(gw.booking(KEY)?.activeJobs.size).toBe(0);
  });

  it('ROUND TRIP is one booking with two legs', () => {
    const gw = lab();
    const body = intuiBody({
      order: 'I-RT2',
      transfers: [
        {
          id: 'L1',
          direction: 'arrival',
          from: { type: 'airport', code: 'HRG', name: 'Airport X' },
          to: { type: 'hotel', name: 'Hotel Alpha' },
          pickup_local: '2026-11-03 10:20',
          pax: { adults: 2 },
        },
        {
          id: 'L2',
          direction: 'departure',
          from: { type: 'hotel', name: 'Hotel Alpha' },
          to: { type: 'airport', code: 'HRG', name: 'Airport X' },
          pickup_local: '2026-11-10 06:00',
          pax: { adults: 2 },
        },
      ],
    });
    deliver(gw, body);
    expect(gw.bookingsOf('tenant-a')).toHaveLength(1);
    expect(gw.booking(bookingKey('tenant-a', 'intui', 'I-RT2'))?.legs.size).toBe(2);
  });

  it('MEETING INSTRUCTIONS, DRIVER ASSIGNMENT and VEHICLE ASSIGNMENT go out only on the live supplier connection', () => {
    const gw = lab();
    for (const kind of ['meeting_instructions', 'driver_assignment', 'vehicle_assignment'] as const) {
      expect(
        gw.outbound(
          'c-intui-a',
          { kind, externalBookingId: 'I-1001', payload: { ref: 'synthetic' }, idempotencyKey: `${kind}-1` },
          NOW,
        ),
      ).toMatchObject({ ok: true });
      expect(
        gw.outbound(
          'c-intui-a-migration',
          { kind, externalBookingId: 'I-1001', payload: {}, idempotencyKey: `${kind}-m` },
          NOW,
        ),
      ).toEqual({ ok: false, reason: 'read_only_connection' });
      expect(
        gw.outbound(
          'c-intui-a-reseller',
          { kind, externalBookingId: 'I-1001', payload: {}, idempotencyKey: `${kind}-r` },
          NOW,
        ),
      ).toEqual({ ok: false, reason: 'outside_profile' });
    }
    expect(gw.recordedRequests.map((r) => (r.request as { path: string }).path)).toEqual([
      '/mock/orders/I-1001/meeting',
      '/mock/orders/I-1001/driver',
      '/mock/orders/I-1001/car',
    ]);
  });

  it('UNKNOWN STATUS, TIMEZONE and CURRENCY are quarantined', () => {
    const gw = lab();
    expect(deliver(gw, intuiBody({ id: 'u1', status: 'mystery' }))[0]).toMatchObject({
      outcome: 'quarantined',
      reason: 'unknown_status',
    });
    expect(
      deliver(
        gw,
        intuiBody({
          id: 'u2',
          transfers: [
            {
              id: 'X',
              direction: 'arrival',
              from: { type: 'airport', code: 'QQQ', name: 'Unknown' },
              to: { type: 'hotel', name: 'H' },
              pickup_local: '2026-11-03 10:20',
              pax: { adults: 1 },
            },
          ],
        }),
      )[0],
    ).toMatchObject({ outcome: 'quarantined', reason: 'unknown_timezone' });
    expect(deliver(gw, intuiBody({ id: 'u3', price: { sum: '10.00', currency: '$' } }))[0]).toMatchObject({
      outcome: 'quarantined',
      reason: 'ambiguous_currency',
    });
  });

  it('RETRY and RATE LIMIT / TEMPORARY FAILURE: retried with the same idempotency key, honouring Retry-After', async () => {
    const gw = lab();
    const responses: TransportResponse[] = [
      { status: 503 },
      { status: 429, retryAfterSeconds: 7 },
      { status: 200 },
    ];
    const seen: unknown[] = [];
    const waits: number[] = [];
    const res = await gw.send(
      'c-intui-a',
      { kind: 'accept', externalBookingId: 'I-1001', payload: {}, idempotencyKey: 'acc-1' },
      async (req) => {
        seen.push(req);
        return responses.shift() ?? { status: 500 };
      },
      NOW,
      async (ms) => void waits.push(ms),
    );
    expect(res).toEqual({ outcome: 'delivered', attempts: 3 });
    expect(waits).toEqual([1000, 7000]);
    expect(new Set(seen.map((r) => JSON.stringify(r))).size).toBe(1); // identical request (same idempotency key) every attempt
  });

  it('gives up after bounded attempts on persistent temporary failure', async () => {
    const gw = lab();
    const res = await gw.send(
      'c-intui-a',
      { kind: 'accept', externalBookingId: 'I-1001', payload: {}, idempotencyKey: 'acc-2' },
      async () => ({ status: 502 }),
      NOW,
      noWait,
    );
    expect(res).toEqual({ outcome: 'gave_up', attempts: 4 });
  });

  it('AUTH FAILURE stops immediately and is audited; inbound bad signature is rejected', async () => {
    const gw = lab();
    let calls = 0;
    const res = await gw.send(
      'c-intui-a',
      { kind: 'accept', externalBookingId: 'I-1001', payload: {}, idempotencyKey: 'acc-3' },
      async () => {
        calls++;
        return { status: 401 };
      },
      NOW,
      noWait,
    );
    expect(res).toMatchObject({ outcome: 'auth_failure', attempts: 1 });
    expect(calls).toBe(1);
    expect(gw.audit.some((a) => a.result === 'auth_failure')).toBe(true);
    const body = intuiBody();
    expect(
      gw.receive({
        connectionId: 'c-intui-a',
        headers: intuiHeaders(body, 'not-the-secret'),
        body,
        now: NOW,
      })[0],
    ).toEqual({ outcome: 'rejected', reason: 'bad_signature' });
  });

  it('RECONCILIATION against the partner order list finds missing, status and amount differences', () => {
    const gw = lab();
    deliver(gw, intuiBody());
    deliver(gw, intuiBody({ id: 'n-b', order: 'I-2002', status: 'confirmed' }));
    const ok = gw.reconcileWithPartner('c-intui-a', 'ORDER_LIST', [
      { external_booking_id: 'I-1001', canonical_status: 'REQUESTED', amount_minor: 4500, currency: 'EUR' },
      { external_booking_id: 'I-2002', canonical_status: 'CONFIRMED', amount_minor: 4500, currency: 'EUR' },
    ]);
    expect(ok.pass).toBe(true);
    const bad = gw.reconcileWithPartner('c-intui-a', 'ORDER_LIST', [
      { external_booking_id: 'I-1001', canonical_status: 'CANCELLED', amount_minor: 4500, currency: 'EUR' },
      { external_booking_id: 'I-3003', canonical_status: 'CONFIRMED' },
    ]);
    expect(bad).toEqual({
      strategy: 'ORDER_LIST',
      missingInTravelOs: ['I-3003'],
      missingAtPartner: ['I-2002'],
      statusMismatch: ['I-1001'],
      amountMismatch: [],
      pass: false,
    });
  });
});

describe('Intui connection modes keep separate permission boundaries', () => {
  it('migration, live-supplier and reseller profiles never exceed their profile or mode', () => {
    const gw = lab();
    expect(() =>
      gw.addConnection(
        conn({
          tenantId: 'tenant-a',
          partnerId: 'intui',
          connectionId: 'c-bad',
          credentialId: 'cr-intui-a-migration',
          profile: INTUI_MIGRATION_READONLY,
          authorizedOperations: ['accept'],
        }),
      ),
    ).toThrow(/outside profile/);
    expect(() =>
      gw.addConnection(
        conn({
          tenantId: 'tenant-a',
          partnerId: 'intui',
          connectionId: 'c-bad2',
          credentialId: 'cr-intui-a',
          profile: INTUI_LIVE_SUPPLIER,
          authorizedOperations: ['reseller_book'],
        }),
      ),
    ).toThrow(/outside profile/);
    expect(() =>
      gw.addConnection(
        conn({
          tenantId: 'tenant-a',
          partnerId: 'intui',
          connectionId: 'c-bad3',
          credentialId: 'cr-intui-a',
          profile: INTUI_LIVE_SUPPLIER,
          mode: 'MIGRATION_READ_ONLY',
        }),
      ),
    ).toThrow(/mode differs/);
    expect(() =>
      gw.addConnection(
        conn({
          tenantId: 'tenant-a',
          partnerId: 'intui',
          connectionId: 'c-bad4',
          credentialId: 'cr-intui-a-migration',
          profile: {
            ...INTUI_MIGRATION_READONLY,
            name: 'BROKEN_RO',
            allowedOperations: ['order_list', 'rates'],
          },
        }),
      ),
    ).toThrow(/read-only profile BROKEN_RO lists mutations rates/);
  });

  it('a historical read through the migration connection never enables a write', () => {
    const gw = lab();
    expect(gw.probe('c-intui-a-migration')).toMatchObject({ mode: 'MIGRATION_READ_ONLY' });
    expect(
      gw.outbound('c-intui-a-migration', { kind: 'rates', payload: {}, idempotencyKey: 'm-r' }, NOW),
    ).toEqual({ ok: false, reason: 'read_only_connection' });
  });

  it('IDEMPOTENT REPLAY: inbound redelivery and outbound retry with the same key change nothing twice', () => {
    const gw = lab();
    const body = intuiBody();
    expect(deliver(gw, body)[0]?.outcome).toBe('applied');
    for (let i = 0; i < 3; i++) expect(deliver(gw, body)[0]?.outcome).toBe('duplicate');
    expect(gw.booking(KEY)?.activeJobs.size).toBe(1);
    expect(gw.bookingsOf('tenant-a')).toHaveLength(1);
    const change = {
      kind: 'driver_assignment' as const,
      externalBookingId: 'I-1001',
      payload: { driver: 'synthetic-driver-1' },
      idempotencyKey: 'drv-1',
    };
    const first = gw.outbound('c-intui-a', change, NOW);
    const replays = [1, 2, 3].map(() => gw.outbound('c-intui-a', change, NOW));
    expect(first).toMatchObject({ ok: true, replayed: false });
    expect(replays.every((r) => r.ok && r.replayed)).toBe(true);
    expect(replays.every((r) => r.ok && r.request === (first.ok ? first.request : null))).toBe(true);
    expect(gw.recordedRequests).toHaveLength(1);
    // the same key on another connection of the same partner is a different request (keys are per connection)
    expect(gw.outbound('c-intui-a-reseller', { ...change, kind: 'reseller_search' }, NOW)).toMatchObject({
      ok: false,
    });
  });
});
