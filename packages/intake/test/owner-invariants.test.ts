// Owner hard invariants (override of reviewer severity) + fourth independent review blocking findings. Synthetic only;
// card numbers are public test numbers.
import { describe, expect, it } from 'vitest';
import type { IntakeEnvelope } from '../src/index.js';
import { NOW, TH, service } from './setup.js';
import { cardHandled } from './fail-closed.js';

const reasons = (e: IntakeEnvelope) => e.quarantineReasons.map((q) => q.reason);
const text = (svc: ReturnType<typeof service>, t: string) =>
  svc.submitText(TH, { channel: 'PASTE', text: t });
const BASE = 'Booked via: Intui\nOrder ID: SYN-OI-1\nLead name: TEST GUEST 700\nAdults: 2\n';
const ARR = (extra = '', ref = 'SYN-OI-1') =>
  `Booked via: Intui\nOrder ID: ${ref}\nType: Arrival\nDate: 2026-11-03\nTime: 10:20\nFlight: XX123\nFrom: Hurghada Airport\nTo: Hotel Alpha, Hurghada\nLead name: TEST GUEST 700\nAdults: 2\n${extra}`;

describe('INVARIANT 1 — split card numbers never persist', () => {
  it.each([
    ['two groups per line', '4111 1111\n1111 1111'],
    ['8 + 8 digits', '41111111\n11111111'],
    ['dash continuation', '4111-1111-\n1111-1111'],
    ['keyword line before', 'Visa card\n4111 1111 1111\n1111'],
    ['label + split', 'Card number: 4111 1111\n1111 1111'],
  ])('%s', async (_n, card) => {
    const e = await text(service(), `${ARR()}${card}\nExp: 12/27\nCVV: 123`);
    const all = JSON.stringify(e);
    expect(all).not.toMatch(/4111|1111 1111|11111111|12\/27|CVV: 123/);
    // (the "Adults: 2" line before the card joins the number: not separable → not persisted, else quarantined)
    expect(cardHandled(e)).toBe(true);
  });
  it('ordinary numeric lines are not joined (phones, years, references)', async () => {
    const e = await text(service(), `${ARR()}Phone: +20 100\n123 4567\nYear 2026\n11 guests total`);
    expect(e.layers.source.sanitizedText).toContain('+20 100\n123 4567');
    expect(e.layers.source.sensitiveDetections).toEqual([]);
  });
  it('operator input with a split card number or CVV is refused, nothing stored', async () => {
    const svc = service();
    const e = await text(svc, ARR('', 'SYN-OI-2'));
    expect(() => svc.edit(TH, e.intakeId, 'leadName', 'TEST 4111 1111\n1111 1111')).toThrow(/not stored/);
    expect(() => svc.edit(TH, e.intakeId, 'adults', 3, 'paid with CVV 123')).toThrow(/not stored/);
    expect(JSON.stringify([e, svc.feedback(TH)])).not.toMatch(/4111|CVV 123/);
  });
});

describe('INVARIANT 2 — flight numbers need direct evidence', () => {
  it.each([
    'flight MS 2 adults',
    'flight BA 3 pax',
    'flight TK 1 child',
    'flight MS at 18:45',
    'flight no MS 2 adults',
    'flight MS 2/11',
  ])('"%s" → no flight number', async (line) => {
    const e = await text(
      service(),
      `${BASE}Arrival on 2026-11-03 ${line} from Hurghada Airport to Hotel Alpha Hurghada`,
    );
    expect(e.layers.normalized?.legs[0]?.flight ?? null).toBeNull();
  });
  it.each([
    ['flight MS 985', 'MS985'],
    ['flight MS985', 'MS985'],
    ['flight no. TK 1001', 'TK1001'],
    ['flight BA 1 landing', 'BA1'],
    ['رقم الرحلة MS 985', 'MS985'],
  ])('"%s" → %s', async (line, code) => {
    const e = await text(
      service(),
      `${BASE}Arrival on 2026-11-03 at 10:20 ${line} from Hurghada Airport to Hotel Alpha Hurghada`,
    );
    expect(e.layers.normalized?.legs[0]?.flight).toBe(code);
  });
  it('labelled "Flight: MS 2 adults" is not a flight number either', async () => {
    const e = await text(service(), ARR().replace('Flight: XX123', 'Flight: MS 2 adults'));
    expect(e.layers.normalized?.legs[0]?.flight ?? null).toBeNull();
  });
});

describe('INVARIANT 3 — ambiguous generic times are never assigned', () => {
  const DEP = (timeLine: string) =>
    `${BASE}Type: Departure\nDate: 2026-11-10\n${timeLine}\nFlight: XX124\nFrom: Hotel Alpha, Hurghada\nTo: Hurghada Airport`;
  it.each([['Time: 18:45'], ['Departure: 10 Nov 2026 18:45'], ['الساعة: 18:45'], ['الوقت: 18:45']])(
    'departure + "%s" → AMBIGUOUS_TIME, neither pickup nor flight time',
    async (line) => {
      const e = await text(service(), DEP(line));
      const leg = e.layers.normalized?.legs[0];
      expect(leg).toMatchObject({ localTime: null, flightTime: null });
      expect(e.reviewState).toBe('QUARANTINED');
      expect(e.quarantineReasons.find((q) => q.detail.startsWith('AMBIGUOUS_TIME'))?.detail).toMatch(/18:45/);
    },
  );
  it.each([
    ['Pickup time: 15:00', { localTime: '15:00' }],
    ['Collection: 15:00', { localTime: '15:00' }],
    ['ميعاد الاستلام: 15:00', { localTime: '15:00' }],
    ['Flight time: 18:45', { localTime: null, flightTime: '18:45' }],
    ['ميعاد الطيارة: 18:45', { localTime: null, flightTime: '18:45' }],
  ])('explicit "%s" is preserved', async (line, expected) => {
    const e = await text(service(), DEP(line));
    expect(e.layers.normalized?.legs[0]).toMatchObject(expected);
  });
  it('free-text departure with one bare time is ambiguous; "pick up" anchors it', async () => {
    const a = await text(
      service(),
      `${BASE}Departure on 2026-11-10 18:45 from Hotel Alpha Hurghada to Hurghada Airport, flight XX124`,
    );
    expect(a.layers.normalized?.legs[0]?.localTime ?? null).toBeNull();
    expect(a.validation.warnings).toContain('ambiguous_time:18:45');
    const b = await text(
      service(),
      `${BASE}Departure on 2026-11-10 pick up 15:00 from Hotel Alpha Hurghada to Hurghada Airport, flight XX124`,
    );
    expect(b.layers.normalized?.legs[0]?.localTime).toBe('15:00');
  });
  it('arrival "Time:" stays the arrival time (deterministic for an arrival)', async () => {
    const e = await text(service(), ARR());
    expect(e.layers.normalized?.legs[0]?.localTime).toBe('10:20');
  });
});

describe('Review #4 B1 — counts never become a price', () => {
  it.each([
    ['Currency: EUR\nTotal 4 pax'],
    ['Total 2 adults'],
    ['Total 3 nights\nCurrency: EUR'],
    ['Currency: USD\nNet 2 cars'],
  ])('%s', async (lines) => {
    const e = await text(service(), ARR(lines));
    expect(e.layers.normalized?.price).toBeNull();
  });
  it('a labelled price before a Currency label still pairs', async () => {
    const e = await text(service(), ARR('Price: 45.00\nCurrency: EUR'));
    expect(e.layers.normalized?.price).toMatchObject({ amountMinor: 4500, currency: 'EUR' });
  });
});

describe('Review #4 B2 — round trips can be resolved', () => {
  it('separate arrival and departure of the same guest → acknowledgeable POTENTIAL_ROUND_TRIP', async () => {
    const svc = service();
    await text(svc, ARR('', 'SYN-RT-1'));
    const dep = await text(
      svc,
      'Booked via: Intui\nOrder ID: SYN-RT-2\nType: Departure\nDate: 2026-11-10\nPickup time: 06:00\nFlight: XX124\nFrom: Hotel Alpha, Hurghada\nTo: Hurghada Airport\nLead name: TEST GUEST 700\nAdults: 2',
    );
    expect(reasons(dep)).toEqual(['POTENTIAL_ROUND_TRIP']);
    expect(dep.reviewState).toBe('CONFLICT');
    expect(svc.confirm(TH, dep.intakeId, { acknowledgeConflict: true }).acknowledgedConflict).toBe(true);
  });
  it('an in-text round trip completed by the operator becomes ready', async () => {
    const svc = service();
    const e = await text(
      svc,
      'Booked via: Intui\nOrder ID: SYN-RT-3\nRound trip transfer\nArrival on 2026-11-03 at 10:20 flight XX123 from Hurghada Airport to Hotel Alpha Hurghada\nLead name: TEST GUEST 701\nAdults: 2',
    );
    expect(reasons(e)).toContain('POTENTIAL_ROUND_TRIP');
    for (const [f, v] of [
      ['legs[1].direction', 'DEPARTURE'],
      ['legs[1].date', '2026-11-10'],
      ['legs[1].time', '06:00'],
      ['legs[1].pickup', 'Hotel Alpha, Hurghada'],
      ['legs[1].dropoff', 'Hurghada Airport'],
    ] as const)
      svc.edit(TH, e.intakeId, f, v);
    expect(e.reviewState).toBe('READY_FOR_REVIEW');
  });
});

describe('Review #4 B3 — no duplicate flood on a busy day', () => {
  it('different guests, same date/route/amount → no conflicts', async () => {
    const svc = service();
    const items = [];
    for (let i = 1; i <= 4; i++)
      items.push(
        await text(
          svc,
          ARR('Price: 25.00 EUR', `SYN-BD-${i}`).replace('TEST GUEST 700', `TEST GUEST 71${i}`),
        ),
      );
    expect(items.map((e) => e.reviewState)).toEqual([
      'READY_FOR_REVIEW',
      'READY_FOR_REVIEW',
      'READY_FOR_REVIEW',
      'READY_FOR_REVIEW',
    ]);
  });
});

describe('Review #4 B4 — passport scope never eats service dates', () => {
  it('CSV with Passport and Arrival date columns keeps the date and drops the passport', async () => {
    const csv = [
      'Booking Ref,Type,Arrival date,Pickup Time,Flight,From,To,Lead Name,Adults,Passport',
      'SYN-PD-1,Arrival,2026-11-03,10:20,XX123,Hurghada Airport,Hotel Alpha Hurghada,TEST GUEST 720,2,A1234567',
    ].join('\n');
    const { items } = await service().submitCsv(TH, { fileName: 'intui-synthetic.csv', text: csv });
    expect(JSON.stringify(items)).not.toContain('A1234567');
    expect(items[0]?.layers.normalized?.legs[0]?.localDate).toBe('2026-11-03');
  });
  it.each([
    'Passports:\n1) A1234567\n2) B7654321\nArrival 03-11-2026 at 10:20 from Hurghada Airport to Hotel Alpha Hurghada',
    'Passport copies attached. Arrival 2026-11-03 at 10:20 from Hurghada Airport to Hotel Alpha Hurghada',
    'Please send passport copies\nArrival 2026-11-03 at 10:20 from Hurghada Airport to Hotel Alpha Hurghada',
  ])('%s', async (block) => {
    const e = await text(service(), `${BASE}${block}`);
    expect(e.layers.normalized?.legs[0]?.localDate).toBe('2026-11-03');
    expect(JSON.stringify(e)).not.toMatch(/A1234567|B7654321/);
  });
});

describe('Review #4 N4 — the hand-off draft is the frozen snapshot', () => {
  it('confirm() returns the frozen accepted draft', async () => {
    const svc = service();
    const e = await text(svc, ARR('', 'SYN-N4-1'));
    const h = svc.confirm(TH, e.intakeId);
    expect(Object.isFrozen(h.draft)).toBe(true);
    expect(h.draft).toBe(e.layers.finalAccepted?.draft);
    void NOW;
  });
});
