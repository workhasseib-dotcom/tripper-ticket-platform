// Regression tests for the independent review findings and the owner's UOI-1 review points. Synthetic only:
// passport/card values below are invented test values (card numbers are public test numbers).
import { describe, expect, it } from 'vitest';
import type { IntakeEnvelope } from '../src/index.js';
import { buildPdf } from './pdf-builder.js';
import { NOW, TH, TRAVEL_HUB, fixture, paste, service } from './setup.js';

const reasons = (e: IntakeEnvelope) => e.quarantineReasons.map((q) => q.reason);
const text = (svc: ReturnType<typeof service>, t: string) =>
  svc.submitText(TH, { channel: 'PASTE', text: t });
const ORDER = (ref: string, extra = '') =>
  `Booked via: Intui\nOrder ID: ${ref}\nType: Arrival\nDate: 2026-11-03\nTime: 10:20\nFlight: XX123\nFrom: Hurghada Airport\nTo: Hotel Alpha, Hurghada\nLead name: TEST GUEST 200\nAdults: 2\n${extra}`;

describe('sensitive data: never persisted in any form or place', () => {
  it.each([
    ['MRZ line 2', 'L898902C36UTO7408122F1204159ZE184226B<<<<<10', 'L898902C3'],
    [
      'indented MRZ',
      '   P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<\n   L898902C36UTO7408122F1204159ZE184226B<<<<<10',
      'ERIKSSON',
    ],
    ['spaced', 'Passport: A 1234567', '1234567'],
    ['sentence', 'passport number is A1234567', 'A1234567'],
    ['list', 'Passports: A1234567, B7654321', 'B7654321'],
    ['dash', 'Passport: AB-1234567', '1234567'],
    ['arabic', 'رقم الجواز: A1234567', 'A1234567'],
  ])('%s', async (_n, line, secret) => {
    const e = await text(service(), ORDER('SYN-PP-1', line));
    expect(JSON.stringify(e)).not.toContain(secret);
    expect(e.layers.source.sensitiveDetections.length).toBeGreaterThan(0);
    expect(e.layers.normalized?.passportRequirement).toBe('RECEIVED');
    for (const d of e.layers.source.sensitiveDetections)
      expect(e.layers.source.sanitizedText.slice(d.start, d.end)).toMatch(/^\[(PASSPORT|MRZ) REDACTED\]$/);
  });
  it.each([
    ['2-series Mastercard test number', '2223 0000 4840 0011', '2223'],
    ['dotted Visa test number', '4111.1111.1111.1111', '4111.1111'],
  ])('%s → PII_POLICY_VIOLATION', async (_n, card, secret) => {
    const e = await text(service(), ORDER('SYN-CC-1', `Card: ${card}`));
    expect(JSON.stringify(e)).not.toContain(secret);
    expect(reasons(e)).toContain('PII_POLICY_VIOLATION');
  });
  it('PDF evidence and redaction spans point into the sanitized text, page numbers included', async () => {
    const bytes = buildPdf([
      'Passport No: X7654321',
      'Booked via: Intui',
      'Order ID: SYN-PDF-2',
      'Lead name: TEST GUEST 201',
    ]);
    const e = await service().submitPdf(TH, { fileName: 'x.pdf', bytes });
    const ev = e.layers.extracted.externalBookingId?.evidence;
    expect(ev && e.layers.source.sanitizedText.slice(ev.start, ev.end)).toBe('SYN-PDF-2');
    expect(JSON.stringify(e)).not.toContain('X7654321');
    expect(e.provenance).toMatchObject({
      originalRetention: 'NOT_RETAINED',
      rawSourceReference: 'upload:x.pdf (original not retained)',
    });
  });
});

describe('review policy: conflict acknowledgement cannot bypass other reasons', () => {
  it('changed re-import + missing currency → QUARANTINED; acknowledgement refused', async () => {
    const svc = service();
    await text(svc, ORDER('SYN-RV-1', 'Price: 45.00 EUR'));
    const e = await text(svc, ORDER('SYN-RV-1', 'Price: 50.00'));
    expect(reasons(e)).toEqual(expect.arrayContaining(['CHANGED_REIMPORT', 'MISSING_CURRENCY']));
    expect(e.reviewState).toBe('QUARANTINED');
    expect(() => svc.confirm(TH, e.intakeId, { acknowledgeConflict: true })).toThrow(/QUARANTINED/);
  });
});

describe('intent comes only from explicit, unconditional statements', () => {
  it('policy text and conditional remarks do not cancel or amend a new booking', async () => {
    const svc = service();
    const a = await text(
      svc,
      ORDER(
        'SYN-IN-1',
        'Cancellation policy: if the booking is cancelled less than 24h before pickup, 100% is charged',
      ),
    );
    expect(a.layers.normalized?.intent).toBe('NEW');
    const b = await text(
      svc,
      ORDER('SYN-IN-2', 'Remarks: please cancel the booking if the flight is delayed'),
    );
    expect(b.layers.normalized?.intent).toBe('NEW');
    const c = await text(svc, ORDER('SYN-IN-3', 'Note: we may need to change the pickup time'));
    expect(c.layers.normalized?.intent).toBe('NEW');
    const d = await text(svc, 'Booked via: Intui\nOrder ID: SYN-IN-4\nPlease cancel booking SYN-IN-4.');
    expect(d.layers.normalized?.intent).toBe('CANCEL');
  });
});

describe('identity after reject and after edits', () => {
  it('a rejected item never hides later duplicates; an edited reference releases the old identity', async () => {
    const svc = service();
    const first = await text(svc, ORDER('SYN-ID-1'));
    svc.reject(TH, first.intakeId, 'test');
    const second = await text(svc, `Resent\n${ORDER('SYN-ID-1')}`);
    expect(second.reviewState).toBe('READY_FOR_REVIEW');
    const third = await text(svc, `Resent again\n${ORDER('SYN-ID-1')}`);
    expect(third.status).toBe('DUPLICATE');
    expect(third.duplicateSignals[0]?.otherIntakeId).toBe(second.intakeId);
    svc.edit(TH, second.intakeId, 'externalBookingId', 'SYN-ID-9');
    const fourth = await text(svc, `Once more\n${ORDER('SYN-ID-1', 'Children: 1')}`);
    expect(reasons(fourth)).not.toContain('CHANGED_REIMPORT');
  });
});

describe('free-text prices, dates, times and flights', () => {
  it('free-text prices are read; a free-text $ amount is flagged, never assumed', async () => {
    const svc = service();
    const a = await svc.submitText(TH, {
      channel: 'PASTE',
      text: `${ORDER('SYN-PR-1')}\nTotal 90 EUR for 2 pax`,
    });
    expect(a.layers.normalized?.price).toMatchObject({ amountMinor: 9000, currency: 'EUR' });
    const b = await text(svc, `${ORDER('SYN-PR-2')}\nwe pay $45 on arrival`);
    // no price word: never the booking price, and `$` never becomes USD — kept as a warning for the reviewer
    expect(b.layers.normalized?.price).toBeNull();
    expect(b.validation.warnings).toContain('amount_without_price_word:$45');
    const b2 = await text(svc, `${ORDER('SYN-PR-4')}\nPrice: $45`);
    expect(reasons(b2)).toContain('MISSING_CURRENCY');
    const c = await text(svc, ORDER('SYN-PR-3').replace('Adults: 2', 'Adults: 2\nTotal (EUR): 61.50'));
    expect(c.layers.normalized?.price).toMatchObject({ amountMinor: 6150, currency: 'EUR' });
  });
  it('record dates are not service dates; pickup time and flight time are kept apart', async () => {
    const svc = service();
    const a = await text(
      svc,
      'Booked via: Intui\nOrder ID: SYN-DT-1\nBooking date: 1 Oct 2026\nArrival: 3 Nov 2026 10:20',
    );
    expect(a.layers.normalized?.legs[0]).toMatchObject({
      direction: 'ARRIVAL',
      localDate: '2026-11-03',
      localTime: '10:20',
    });
    const b = await text(
      svc,
      'Booked via: Intui\nOrder ID: SYN-DT-2\nDeparture 5 Nov 2026, flight MS 986 at 14:30, pickup at 11:00 from Hotel Alpha Hurghada to Hurghada Airport',
    );
    expect(b.layers.normalized?.legs[0]).toMatchObject({
      localDate: '2026-11-05',
      localTime: '11:00',
      flightTime: '14:30',
      flight: 'MS986',
    });
    const c = await text(svc, ORDER('SYN-DT-3').replace('Time: 10:20', 'Time: 10:20\nTime: 11:40'));
    expect(reasons(c)).toContain('EXTRACTION_LOW_CONFIDENCE');
  });
  it('flight codes need a flight keyword (no AT1430 / NO4521)', async () => {
    const svc = service();
    const a = await text(
      svc,
      'Booked via: Intui\nOrder ID: SYN-FL-1\nARRIVAL 03 NOV 2026 AT 1430 HRS FROM HURGHADA AIRPORT TO HOTEL ALPHA HURGHADA',
    );
    expect(a.layers.normalized?.legs[0]?.flight).toBeNull();
    const b = await text(
      svc,
      'Booked via: Intui\nORDER ID: SYN-FL-2\nARRIVAL 03 NOV 2026, BOOKING NO 4521, FLIGHT SU 1234',
    );
    expect(b.layers.normalized?.legs[0]?.flight).toBe('SU1234');
  });
  it('a forwarded e-mail header never becomes pickup, drop-off, date or time', async () => {
    const [e] = await service().submitEmail(TH, {
      mailbox: 'bookings@travelhub-synthetic.test',
      folder: 'INBOX/Partner orders',
      messageId: '<fwd-1@travelhub-synthetic.test>',
      threadId: 't',
      from: 'ops@travelhub-synthetic.test',
      receivedAt: NOW,
      subject: 'FW: order',
      text: `-----Original Message-----\nFrom: orders@intui.test\nSent: 2 Nov 2026 09:14\nTo: bookings@travelhub-synthetic.test\nSubject: order\n\n${fixture('01-intui-arrival.txt')}`,
      attachments: [],
    });
    expect(e?.layers.normalized?.legs).toHaveLength(1);
    expect(e?.layers.normalized?.legs[0]).toMatchObject({ localDate: '2026-11-03', localTime: '10:20' });
    expect(JSON.stringify(e?.layers.normalized)).not.toContain('@');
  });
  it('"2+1 pax" is a total of 3 with an unknown split', async () => {
    const e = await text(service(), ORDER('SYN-PX-1').replace('Adults: 2', '2+1 pax'));
    expect(e.layers.normalized).toMatchObject({ paxTotal: 3, adults: null });
    expect(e.validation.warnings).toContain('pax_split_unknown');
  });
});

describe('CSV: booking-level facts must agree across rows', () => {
  it('prices on several rows are left open; a different lead name is an identity conflict', async () => {
    const csv = [
      'Booking Ref,Type,Date,Time,Flight,From,To,Lead Name,Adults,Price,Currency',
      'SYN-CG-1,Arrival,2026-11-03,10:20,XX123,Hurghada Airport,Hotel Alpha Hurghada,TEST GUEST 300,2,45.00,EUR',
      'SYN-CG-1,Departure,2026-11-10,06:00,XX124,Hotel Alpha Hurghada,Hurghada Airport,TEST GUEST 300,2,30.00,EUR',
      'SYN-CG-2,Arrival,2026-11-03,10:20,XX123,Hurghada Airport,Hotel Alpha Hurghada,TEST GUEST 301,2,45.00,EUR',
      'SYN-CG-2,Departure,2026-11-10,06:00,XX124,Hotel Alpha Hurghada,Hurghada Airport,TEST GUEST 999,5,45.00,USD',
    ].join('\n');
    const { items } = await service().submitCsv(TH, { fileName: 'intui-synthetic.csv', text: csv });
    const one = items.find((e) => e.externalReference === 'SYN-CG-1');
    expect(one?.layers.normalized?.price).toBeNull();
    expect(one?.validation.warnings).toContain('multi_row_price_unconfirmed');
    const ev = one?.layers.extracted.legs[1]?.date?.evidence;
    expect(ev && one?.layers.source.sanitizedText.slice(ev.start, ev.end)).toBe('2026-11-10');
    const two = items.find((e) => e.externalReference === 'SYN-CG-2');
    expect(two?.reviewState).toBe('QUARANTINED');
    expect(two?.quarantineReasons[0]?.detail).toMatch(/leadName, adults/);
  });
});

describe('operator actions after the review fixes', () => {
  it('no edit after acceptance; enum edits validated; a hotel correction follows into the legs', async () => {
    const svc = service();
    const e = await paste(svc, '01-intui-arrival.txt');
    expect(() => svc.edit(TH, e.intakeId, 'intent', 'FOO')).toThrow(/intent must be/);
    expect(() => svc.edit(TH, e.intakeId, 'service', 'BAR')).toThrow(/unknown service/);
    expect(() => svc.edit(TH, e.intakeId, 'provider', 'X')).toThrow(/unknown provider/);
    const rt = await paste(svc, '03-intui-round-trip.txt');
    svc.edit(TH, rt.intakeId, 'hotel', 'Hotel Beta, El Gouna');
    expect(rt.layers.normalized?.legs.map((l) => [l.dropoff?.text, l.pickup?.text])).toEqual([
      ['Hotel Beta, El Gouna', 'HRG'],
      ['HRG', 'Hotel Beta, El Gouna'],
    ]);
    svc.confirm(TH, e.intakeId);
    expect(() => svc.edit(TH, e.intakeId, 'legs[0].time', '23:00')).toThrow(/closed .*submit an amendment/);
  });
  it('feedback and rejection logs are per tenant', async () => {
    const svc = service();
    const e = await paste(svc, '18-ambiguous.txt');
    svc.edit(TH, e.intakeId, 'adults', 3);
    expect(svc.feedback(TH)).toHaveLength(1);
    expect(svc.feedback({ tenantId: 'tripper', userId: 'x' })).toHaveLength(0);
  });
});

describe('AI port: whole-token evidence', () => {
  it('"1 adult" is not supported by "10 adults"; "Ali" is not supported by "Alice"', async () => {
    const svc = service({
      configs: [{ ...TRAVEL_HUB, aiExtraction: true }],
      ai: {
        name: 'fake-ai (test)',
        version: '0',
        extract: async (t) => {
          const i = t.indexOf('10 adults');
          const j = t.indexOf('Alice');
          return [
            { field: 'adults', value: 1, confidence: 0.9, start: i, end: i + 9 },
            { field: 'leadName', value: 'Ali', confidence: 0.9, start: j, end: j + 5 },
          ];
        },
      },
    });
    const e = await text(
      svc,
      'Booked via: Intui\nOrder ID: SYN-AI-1\nArrival on 2026-11-03 at 10:20 flight XX123 from Hurghada Airport to Hotel Alpha Hurghada for Alice, 10 adults in total',
    );
    expect(e.layers.extracted.leadName).toBeUndefined();
    expect(e.layers.extracted.adults?.method).not.toBe('AI');
  });
});

describe('owner review: provider recognition never gates service recognition; nothing is fabricated', () => {
  it('provider UNKNOWN with service TRANSFER', async () => {
    const e = await paste(service(), '14-unknown-provider.txt');
    expect([e.provider.value, e.service.value]).toEqual(['UNKNOWN', 'TRANSFER']);
    expect(e.layers.normalized?.legs[0]).toMatchObject({ direction: 'ARRIVAL', localTime: '10:20' });
  });
  it('provider B2B_PARTNER_UNKNOWN with service TOUR (no identity-based dedup for an unidentified sender)', async () => {
    const svc = service();
    const t =
      'Booked via: Sunrise Synthetic Travel\nReference: SYN-B2U-1\nExcursion: Luxor day tour\nDate: 2026-11-10\nPickup time: 05:00\nHotel: Hotel Alpha, Hurghada\nLead name: TEST GUEST 400\nAdults: 2';
    const e = await text(svc, t);
    expect([e.provider.value, e.service.value, e.reviewState]).toEqual([
      'B2B_PARTNER_UNKNOWN',
      'TOUR',
      'READY_FOR_REVIEW',
    ]);
    expect(e.validation.warnings).toContain('b2b_partner_not_in_partner_list');
    const again = await text(svc, `Hello\n${t}`);
    expect(again.status).not.toBe('DUPLICATE');
  });
  it('an input without facts yields no price, currency, hotel, flight, pax, date, time or reference', async () => {
    const e = await text(
      service(),
      'Booked via: Intui\nHello, we need a transfer next week for our guests, details to follow.',
    );
    const n = e.layers.normalized;
    expect(n).toMatchObject({
      price: null,
      hotel: null,
      adults: null,
      children: null,
      paxTotal: null,
      externalBookingId: null,
    });
    for (const l of n?.legs ?? [])
      expect(l).toMatchObject({ localDate: null, localTime: null, flight: null });
    expect(e.reviewState).toBe('QUARANTINED');
    expect(e.draft?.['items']).toEqual([]); // required by the schema even when empty
    expect(e.draft?.['missing_information']).toEqual(expect.arrayContaining([]));
  });
});
