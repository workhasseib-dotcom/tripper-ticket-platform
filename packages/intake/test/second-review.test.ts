// Regression tests for the second independent review (BLOCK) and the owner's hardening gate. Synthetic only.
import { describe, expect, it } from 'vitest';
import type { IntakeEnvelope } from '../src/index.js';
import { buildPdfPages } from './pdf-builder.js';
import { NOW, TH, TRAVEL_HUB, service } from './setup.js';

const reasons = (e: IntakeEnvelope) => e.quarantineReasons.map((q) => q.reason);
const text = (svc: ReturnType<typeof service>, t: string) =>
  svc.submitText(TH, { channel: 'PASTE', text: t });
const ORDER = (ref: string, extra = '') =>
  `Booked via: Intui\nOrder ID: ${ref}\nType: Arrival\nDate: 2026-11-03\nTime: 10:20\nFlight: XX123\nFrom: Hurghada Airport\nTo: Hotel Alpha, Hurghada\nLead name: TEST GUEST 500\nAdults: 2\n${extra}`;

describe('passport label forms (finding 1)', () => {
  it.each([
    ['names between label and values', 'Passports: Ali A12345678, Mona B7654321', ['A12345678', 'B7654321']],
    ['numbered list after header', 'Passport numbers:\n1) A12345678\n2) B7654321', ['A12345678', 'B7654321']],
    ['name before colon', 'Passport no. for Mr Ali: A12345678', ['A12345678']],
    ['PP No', 'PP No: A12345678', ['A12345678']],
    ['space split', 'Passport: 1234 5678', ['1234 5678', '12345678']],
    [
      'joined MRZ lines',
      'P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<< L898902C36UTO7408122F1204159ZE184226B<<<<<10',
      ['L898902C3', 'ERIKSSON'],
    ],
  ])('%s', async (_n, line, secrets) => {
    const e = await text(service(), ORDER('SYN-SR-1', line));
    const all = JSON.stringify(e);
    for (const v of secrets) expect(all).not.toContain(v);
    expect(e.layers.normalized?.passportRequirement).toBe('RECEIVED');
  });
  it('booking lines after a passport list are kept', async () => {
    const e = await text(
      service(),
      'Booked via: Intui\nOrder ID: SYN-SR-2\nPassport numbers:\n1) A12345678\nArrival on 2026-11-03 at 10:20 flight XX123 from Hurghada Airport to Hotel Alpha Hurghada\nLead name: TEST GUEST 501\nAdults: 2',
    );
    expect(e.layers.normalized?.legs[0]).toMatchObject({ localDate: '2026-11-03', flight: 'XX123' });
  });
  it('a passport label at the end of one PDF page and the number on the next is still redacted', async () => {
    const bytes = buildPdfPages([
      ['Booked via: Intui', 'Order ID: SYN-SR-3', 'Passport No:'],
      ['A12345678', 'Lead name: TEST GUEST 502'],
    ]);
    const e = await service().submitPdf(TH, { fileName: 'two-pages.pdf', bytes });
    expect(JSON.stringify(e)).not.toContain('A12345678');
    const ev = e.layers.extracted.leadName?.evidence;
    expect(ev?.page).toBe(2);
    expect(ev && e.layers.source.sanitizedText.slice(ev.start, ev.end)).toBe('TEST GUEST 502');
  });
});

describe('operator input is never a path for sensitive values (finding 2)', () => {
  it('edits and reasons with passport/card numbers are refused without echoing the value', async () => {
    const svc = service();
    const e = await text(svc, ORDER('SYN-SR-4'));
    expect(() => svc.edit(TH, e.intakeId, 'leadName', 'John Smith passport A12345678')).toThrow(/not stored/);
    expect(() => svc.edit(TH, e.intakeId, 'adults', 3, 'card 4111 1111 1111 1111')).toThrow(/not stored/);
    expect(() => svc.reject(TH, e.intakeId, 'card 4111 1111 1111 1111')).toThrow(/not stored/);
    try {
      svc.edit(TH, e.intakeId, 'leadName', 'X passport A12345678');
    } catch (err) {
      expect(String(err)).not.toContain('A12345678');
    }
    expect(JSON.stringify([e, svc.feedback(TH)])).not.toMatch(/A12345678|4111 1111/);
  });
});

describe('flight numbers are never made from ordinary words (finding 3)', () => {
  it.each([
    [
      'flight at 14:30',
      'Arrival on 2026-11-03 flight at 14:30 from Hurghada Airport to Hotel Alpha Hurghada',
      null,
    ],
    [
      'flight is 10:20',
      'Arrival on 2026-11-03, flight is 10:20, from Hurghada Airport to Hotel Alpha Hurghada',
      null,
    ],
    [
      'real code after a time',
      'Departure on 2026-11-10 hotel pickup 3 hours before flight at 18:00, flight TK 100 from Hotel Alpha Hurghada to Hurghada Airport',
      'TK100',
    ],
    [
      'code after filler word',
      'Arrival on 2026-11-03 at 10:20, the flight is MS 985 from Hurghada Airport to Hotel Alpha Hurghada',
      'MS985',
    ],
  ])('%s', async (_n, line, flight) => {
    const e = await text(service(), `Booked via: Intui\nOrder ID: SYN-FL-9\n${line}`);
    expect(e.layers.normalized?.legs[0]?.flight ?? null).toBe(flight);
  });
});

describe('intent: no intent from instructions or policy text (finding 4)', () => {
  it('"To cancel this booking, contact …" and "Amendment requests must …" leave a NEW booking NEW', async () => {
    const svc = service();
    expect(
      (await text(svc, ORDER('SYN-SR-5', 'To cancel this booking, contact support@intui.test'))).layers
        .normalized?.intent,
    ).toBe('NEW');
    expect(
      (await text(svc, ORDER('SYN-SR-6', 'Amendment requests must be sent 24 hours in advance.'))).layers
        .normalized?.intent,
    ).toBe('NEW');
  });
  it('an explicit subject line or status statement sets the intent', async () => {
    const svc = service();
    const [mail] = await svc.submitEmail(TH, {
      mailbox: 'bookings@travelhub-synthetic.test',
      folder: 'INBOX/Partner orders',
      messageId: '<cx-1@intui.test>',
      threadId: 't',
      from: 'orders@intui.test',
      receivedAt: NOW,
      subject: 'Cancellation SYN-SR-7',
      text: 'Booked via: Intui\nOrder ID: SYN-SR-7\nRegards, operations team of the synthetic partner.',
      attachments: [],
    });
    expect(mail?.layers.normalized?.intent).toBe('CANCEL');
    expect(
      (await text(svc, 'Booked via: Intui\nOrder ID: SYN-SR-8\nThe booking has been cancelled by the guest.'))
        .layers.normalized?.intent,
    ).toBe('CANCEL');
  });
});

describe('review policy (findings 5, 6) and conflicts that cannot be edited away', () => {
  it('low confidence is checked whatever other reasons exist; a conflict ack cannot pass it', async () => {
    const svc = service({
      configs: [{ ...TRAVEL_HUB, review: { ...TRAVEL_HUB.review, minDocumentConfidence: 0.8 } }],
    });
    const wa = (id: string, t: string) =>
      svc.submitText(TH, {
        channel: 'WHATSAPP',
        text: t,
        whatsapp: { businessNumber: 'wa:travel-hub-synthetic', messageIds: [id], chatRef: 'c', sentAt: NOW },
      });
    await wa(
      'w1',
      'Arrival on 2026-11-03 at 10:20 flight XX123 from Hurghada Airport to Hotel Alpha Hurghada\nName: TEST GUEST 503\n2 adults',
    );
    const b = await wa(
      'w2',
      'Hi, arrival 2026-11-03 10:20 flight XX123 from Hurghada Airport to Hotel Alpha Hurghada\nName: TEST GUEST 503\n2 adults',
    );
    expect(reasons(b)).toEqual(expect.arrayContaining(['POTENTIAL_DUPLICATE', 'EXTRACTION_LOW_CONFIDENCE']));
    expect(b.reviewState).toBe('QUARANTINED');
    expect(() => svc.confirm(TH, b.intakeId, { acknowledgeConflict: true })).toThrow();
  });
  it('an accepted or committed item cannot be rejected or parked, and its identity keeps catching re-imports', async () => {
    const svc = service();
    const a = await text(svc, ORDER('SYN-SR-9'));
    svc.confirm(TH, a.intakeId);
    svc.markCommitted(TH, a.intakeId);
    expect(() => svc.reject(TH, a.intakeId, 'oops')).toThrow(/closed/);
    expect(() => svc.saveDraft(TH, a.intakeId)).toThrow(/closed/);
    const changed = await text(svc, ORDER('SYN-SR-9', 'Children: 1'));
    expect(reasons(changed)).toContain('CHANGED_REIMPORT');
  });
  it('the accepted snapshot is frozen', async () => {
    const svc = service();
    const a = await text(svc, ORDER('SYN-SR-10'));
    svc.confirm(TH, a.intakeId);
    const final = a.layers.finalAccepted;
    expect(Object.isFrozen(final) && Object.isFrozen(final?.draft)).toBe(true);
    expect(() => {
      (final?.draft as Record<string, unknown>)['intent'] = 'CANCEL';
    }).toThrow(TypeError);
  });
  it('an unrelated edit does not remove a conflict', async () => {
    const svc = service();
    await text(svc, ORDER('SYN-SR-11'));
    const changed = await text(svc, ORDER('SYN-SR-11', 'Children: 1'));
    svc.edit(TH, changed.intakeId, 'leadName', 'TEST GUEST 504');
    expect(changed.reviewState).toBe('CONFLICT');
    expect(reasons(changed)).toContain('CHANGED_REIMPORT');
  });
});

describe('CSV and hotel edits (findings 7, 8)', () => {
  it('booking-level fields come from the first row that states them', async () => {
    const csv = [
      'Booking Ref,Type,Date,Time,Flight,From,To,Lead Name,Adults,Hotel',
      'SYN-CF-1,Arrival,2026-11-03,10:20,XX123,Hurghada Airport,Hotel Alpha Hurghada,,,',
      'SYN-CF-1,Departure,2026-11-10,06:00,XX124,Hotel Alpha Hurghada,Hurghada Airport,TEST GUEST 505,2,Hotel Alpha Hurghada',
    ].join('\n');
    const { items } = await service().submitCsv(TH, { fileName: 'intui-synthetic.csv', text: csv });
    expect(items[0]?.layers.normalized).toMatchObject({
      leadName: 'TEST GUEST 505',
      adults: 2,
      hotel: { text: 'Hotel Alpha Hurghada' },
    });
  });
  it('a second hotel correction still reaches the legs', async () => {
    const svc = service();
    const rt = await text(
      svc,
      'Booked via: Intui\nOrder ID: SYN-HE-1\nHotel: Hotel Alpha, Hurghada\nAirport: HRG\nArrival date: 2026-11-03\nArrival time: 10:20\nArrival flight: XX123\nLead name: TEST GUEST 506\nAdults: 2',
    );
    svc.edit(TH, rt.intakeId, 'hotel', 'Hotel Beta, El Gouna');
    svc.edit(TH, rt.intakeId, 'hotel', 'Hotel Gamma, Makadi');
    expect(rt.layers.normalized?.legs[0]?.dropoff?.text).toBe('Hotel Gamma, Makadi');
  });
});

describe('non-blocking review items fixed', () => {
  it('several dates on one line: none chosen; per-person price: not a total; unsupported ISO currency flagged', async () => {
    const svc = service();
    const a = await text(
      svc,
      'Booked via: Intui\nOrder ID: SYN-NB-1\nBooked on 1 Oct 2026, arrival 12 Oct 2026 from Hurghada Airport to Hotel Alpha Hurghada',
    );
    expect(a.layers.normalized?.legs[0]?.localDate ?? null).toBeNull();
    const b = await text(svc, ORDER('SYN-NB-2', 'Price: 25 EUR per person'));
    expect(b.layers.normalized?.price).toBeNull();
    expect(b.validation.warnings.some((w) => w.startsWith('price_per_unit'))).toBe(true);
    const c = await text(svc, ORDER('SYN-NB-3', 'Total 45 SAR'));
    expect(c.quarantineReasons.find((q) => q.reason === 'MISSING_CURRENCY')?.detail).toMatch(/45 SAR/);
  });
  it('edits cannot create far-away legs', async () => {
    const svc = service();
    const e = await text(svc, ORDER('SYN-NB-4'));
    expect(() => svc.edit(TH, e.intakeId, 'legs[200000].flight', 'XX1')).toThrow(/does not exist/);
  });
  it('a forwarded "From: …intui" inside a B2B partner e-mail does not make it an Intui order', async () => {
    const [e] = await service().submitEmail(TH, {
      mailbox: 'bookings@travelhub-synthetic.test',
      folder: 'INBOX/Partner orders',
      messageId: '<spoof-1@synthetic-agency.test>',
      threadId: 't',
      from: 'res@synthetic-agency.test',
      receivedAt: NOW,
      subject: 'Fwd: order',
      text: `---------- Forwarded message ---------\nFrom: Orders <orders@intui.test>\n\nReference: SYN-NB-5\nArrival on 2026-11-03 at 10:20 flight XX123 from Hurghada Airport to Hotel Alpha Hurghada\nClient name: TEST GUEST 507\n2 adults`,
      attachments: [],
    });
    expect(e?.provider.value).toBe('B2B_PARTNER');
  });
});
