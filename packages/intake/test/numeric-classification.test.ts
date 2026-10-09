// Owner data-integrity gate (review #10): three-way classification of numeric chains — CONFIRMED_SENSITIVE (redacted),
// SAFE_NON_SENSITIVE (kept), AMBIGUOUS_NUMERIC_CHAIN (never persisted as such, never silently destroyed).
// Synthetic only; card numbers are public test numbers, phone numbers are generated.
import { describe, expect, it } from 'vitest';
import { sanitize, type IntakeEnvelope } from '../src/index.js';
import { cardHandled, outcomeOf } from './fail-closed.js';
import { buildPdfPages } from './pdf-builder.js';
import { NOW, TH, service } from './setup.js';

const ARR =
  'Booked via: Intui\nOrder ID: SYN-NC-1\nType: Arrival\nDate: 2026-11-03\nTime: 10:20\nFlight: XX123\nFrom: Hurghada Airport\nTo: Hotel Alpha, Hurghada\nLead name: TEST GUEST 900\nAdults: 2\n';
const paste = (svc: ReturnType<typeof service>, t: string) =>
  svc.submitText(TH, { channel: 'PASTE', text: t });
const reasons = (e: IntakeEnvelope) => e.quarantineReasons.map((q) => q.reason);
/** Serialized item with random identifiers and hashes masked (they may contain short digit runs). */
const serialized = (e: unknown) =>
  JSON.stringify(e)
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<id>')
    .replace(/[0-9a-f]{32,}/gi, '<hash>');

// Deterministic generator (seeded) for the false-positive sweeps.
let seed = 20261003;
const rnd = (n: number) => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed % n;
};
const d = (w: number) => Array.from({ length: w }, () => rnd(10)).join('');
const pad = (v: number, w: number) => String(v).padStart(w, '0');
const eg = () => `01${[0, 1, 2, 5][rnd(4)]}${d(1)} ${d(3)} ${d(4)}`;
const egIntl = () => `+20 1${[0, 1, 2, 5][rnd(4)]}${d(1)} ${d(3)} ${d(4)}`;
const intl = () =>
  [
    `+44 7${d(3)} ${d(6)}`,
    `+49 15${d(2)} ${d(7)}`,
    `+7 9${d(2)} ${d(3)}-${d(2)}-${d(2)}`,
    `+48 ${d(3)} ${d(3)} ${d(3)}`,
    `+1 (${d(3)}) ${d(3)}-${d(4)}`,
  ][rnd(5)] ?? '';
const arabic = (s: string) => s.replace(/\d/g, (c) => '٠١٢٣٤٥٦٧٨٩'[Number(c)] ?? c);
const dmy = () => `${pad(1 + rnd(28), 2)}/${pad(1 + rnd(12), 2)}/${2026 + rnd(2)}`;
const iso = () => `${2026 + rnd(2)}-${pad(1 + rnd(12), 2)}-${pad(1 + rnd(28), 2)}`;

describe('operational data is never silently lost — kept, or withheld whole for review (fail-closed, seeded sweeps)', () => {
  const sweeps: [string, () => string][] = [
    ['single international phone', () => `Phone: ${intl()}`],
    ['single Egyptian phone (+20)', () => `Mobile: ${egIntl()}`],
    ['two phones (local / +20)', () => `Phone: ${eg()} / ${egIntl()}`],
    ['two phones (local / local)', () => `Tel: ${eg()} / ${eg()}`],
    ['two phones, no label, space only', () => `${eg()} ${eg()}`],
    ['two international phones', () => `Phone: ${intl()} / ${intl()}`],
    ['phone list, one per line', () => `Contacts:\n${eg()}\n${eg()}\n${eg()}`],
    ['phone list, no label', () => `${eg()}\n${eg()}`],
    ['Arabic phone formatting', () => `رقم الهاتف: ${arabic(eg())} / ${arabic(eg())}`],
    ['date range DD/MM/YYYY', () => `${dmy()} - ${dmy()}`],
    ['date range ISO', () => `${iso()} - ${iso()}`],
    ['service dates', () => `Dates: ${dmy()}, ${dmy()}, ${dmy()}`],
    [
      'date + time + flight',
      () => `Arrival ${iso()} ${pad(rnd(24), 2)}:${pad(rnd(60), 2)} flight MS${100 + rnd(900)}`,
    ],
    ['numeric booking IDs', () => `Order ID: ${d(8)} ref ${d(10)}`],
    ['e-ticket numbers', () => `Ticket: ${d(3)}-${d(10)}`],
    ['pax counts', () => `Adults: ${rnd(9)} Children: ${rnd(5)} Infants: ${rnd(3)}`],
  ];
  it.each(sweeps)('%s', (_name, gen) => {
    // FC-1 is absolute: a value whose digits form a 13–19-digit Luhn-valid run is withheld (routed), never kept and
    // never cut silently; without card evidence it is never confirmed as a card
    const bad: string[] = [];
    for (let i = 0; i < 1000; i++) {
      const t = gen();
      const o = outcomeOf(t);
      if (o === 'SILENT' || o === 'REDACTED') bad.push(t);
    }
    expect(bad.length, `first: ${bad[0] ?? ''}`).toBe(0);
  });
  it('phone numbers, dates, IDs, flights and pax survive persistence (paste)', async () => {
    const e = await paste(
      service(),
      `${ARR}Phone: 0100 677 2379 / +20 122 345 6789\nWhatsApp: +44 7911 123456\nDates: 03/11/2026 - 10/11/2026\nTicket: 077-2345678901\nFlight MS986\nAdults: 2 Children: 1`,
    );
    expect(e.status).not.toBe('REJECTED');
    for (const v of [
      '0100 677 2379',
      '+20 122 345 6789',
      '+44 7911 123456',
      '03/11/2026 - 10/11/2026',
      '077-2345678901',
    ])
      expect(e.layers.source.sanitizedText).toContain(v);
    expect(reasons(e)).not.toContain('PII_POLICY_VIOLATION');
    expect(e.sensitiveReview).toEqual([]);
  });
  it('operator input with phone numbers is accepted', async () => {
    const svc = service();
    const e = await paste(svc, ARR);
    expect(() =>
      svc.edit(TH, e.intakeId, 'adults', 3, 'guest called from 0100 677 2379 / 0122 345 6789'),
    ).not.toThrow();
  });
});

describe('CONFIRMED_SENSITIVE — no confirmed card survives persistence', () => {
  it.each([
    ['one card', 'Card: 4111 1111 1111 1111'],
    ['two chained cards', 'Payment by card 4111 1111 1111\n1111; second card 5555 5555 5555\n4444'],
    ['split card', 'Visa 4539 1488\n0343 6467'],
    ['card + CVV + expiry', 'Card 4111 1111 1111 1111 11/29 321'],
    [
      'card next to a phone in a table (mixed: the whole block is routed)',
      'TEST GUEST | 0100 677 2379 | 5555 5555 5555 4444 | 11/29 | 321',
    ],
    ['split card, no keyword, expiry after', '4111 1111\n1111 1111 exp 11/29 321'],
    ['Amex', 'Amex 3782 822463 10005'],
  ])('%s', async (_name, block) => {
    const e = await paste(service(), `${ARR}${block}`);
    const json = serialized(e);
    for (const piece of ['4111', '5555', '4539', '3782', '11/29']) expect(json).not.toContain(piece);
    expect(json).not.toMatch(/(?<!\d)321(?!\d)/);
    // FC-5 / FC-6: redacted and quarantined when the card separates cleanly, otherwise not persisted for review —
    // the phone next to it is never cut silently
    expect(cardHandled(e)).toBe(true);
    if (e.rejection === null && block.includes('0100 677 2379'))
      expect(e.layers.source.sanitizedText).toContain('0100 677 2379');
  });
  it('a card linked to an order reference: never stored, the reference never cut — the block is routed', async () => {
    const e = await paste(service(), `${ARR}Order 5783306, 4111 1111 1111 1111 | 11/29 | 321`);
    const json = serialized(e);
    for (const piece of ['4111', '11/29']) expect(json).not.toContain(piece);
    expect(json).not.toMatch(/(?<!\d)321(?!\d)/);
    expect(cardHandled(e)).toBe(true);
    if (e.rejection === null) expect(e.layers.source.sanitizedText).toContain('Order 5783306,');
  });
  it('passport values are redacted', async () => {
    const e = await paste(service(), `${ARR}Passport: A12345678`);
    expect(serialized(e)).not.toContain('A12345678');
  });
});

describe('AMBIGUOUS_NUMERIC_CHAIN — COPY / PASTE: INTAKE_NOT_PERSISTED', () => {
  const AMB = '411 11111 1111 1111'; // Luhn-valid, no card evidence, no evidence of other data
  it('not persisted; the operator gets the line, never the digits', async () => {
    const svc = service();
    const e = await paste(svc, `${ARR}Note: ${AMB}`);
    expect(e).toMatchObject({ status: 'REJECTED', rejection: 'SENSITIVE_NUMERIC_AMBIGUITY' });
    expect(e.sensitiveReview).toEqual([
      {
        fieldType: 'AMBIGUOUS_NUMERIC_CHAIN',
        reason: 'SENSITIVE_NUMERIC_AMBIGUITY',
        line: 11,
        label: 'Note',
      },
    ]);
    expect(e.layers.source.sanitizedText).toBe('');
    expect(serialized(e)).not.toMatch(/1111|11111/);
    expect(svc.list(TH)).toHaveLength(0);
    expect(svc.rejections(TH)).toMatchObject([{ reason: 'SENSITIVE_NUMERIC_AMBIGUITY' }]);
    expect(serialized(svc.rejections(TH))).not.toMatch(/1111/);
  });
  it('a long reference that looks exactly like a card is not silently destroyed', async () => {
    const svc = service();
    const e = await paste(svc, `${ARR}Order ID: 4111111111111111`);
    expect(e.rejection).toBe('SENSITIVE_NUMERIC_AMBIGUITY');
    expect(svc.list(TH)).toHaveLength(0);
  });
  it('corrected resubmission is ingested', async () => {
    const svc = service();
    await paste(svc, `${ARR}Note: ${AMB}`);
    const e = await paste(svc, `${ARR}Note: see partner portal`);
    expect(e.status).not.toBe('REJECTED');
    expect(svc.list(TH)).toHaveLength(1);
  });
  it('uploaded PDF: HOLD (UNSUPPORTED_INPUT_TYPE), not persisted', async () => {
    const svc = service();
    const e = await svc.submitPdf(TH, {
      fileName: 'order.pdf',
      bytes: buildPdfPages([[...ARR.trim().split('\n'), `Note: ${AMB}`]]),
    });
    expect(e.rejection).toBe('UNSUPPORTED_INPUT_TYPE');
    expect(svc.list(TH)).toHaveLength(0);
    expect(serialized(e)).not.toMatch(/11111/);
  });
  it('CSV upload: HOLD (UNSUPPORTED_INPUT_TYPE) — no row is persisted', async () => {
    const svc = service();
    const csv = [
      'Booking Ref,Type,Arrival date,Pickup Time,Flight,From,To,Lead Name,Adults,Note',
      'SYN-NC-A,Arrival,2026-11-03,10:20,XX123,Hurghada Airport,Hotel Alpha Hurghada,TEST GUEST 901,2,',
      `SYN-NC-B,Arrival,2026-11-04,11:20,XX124,Hurghada Airport,Hotel Alpha Hurghada,TEST GUEST 902,2,${AMB}`,
    ].join('\n');
    const { items } = await svc.submitCsv(TH, { fileName: 'synthetic.csv', text: csv });
    expect(items.map((i) => i.rejection)).toEqual(['UNSUPPORTED_INPUT_TYPE']);
    expect(svc.list(TH)).toHaveLength(0);
    expect(serialized(items)).not.toMatch(/11111/);
  });
  it('operator input with a possible card number is refused without echoing it', async () => {
    const svc = service();
    const e = await paste(svc, ARR);
    let message = '';
    try {
      svc.edit(TH, e.intakeId, 'adults', 3, `note ${AMB}`);
    } catch (err) {
      message = (err as Error).message;
    }
    expect(message).toMatch(/not stored/);
    expect(message).not.toMatch(/\d{3}/);
  });
});

describe('AMBIGUOUS_NUMERIC_CHAIN — external sources: QUARANTINED / SENSITIVE_REVIEW_REQUIRED', () => {
  const AMB = '411 11111 1111 1111';
  const mail = {
    mailbox: 'bookings@travelhub-synthetic.test',
    folder: 'INBOX/Partner orders',
    messageId: '<SYN-NC@synthetic-agency.test>',
    threadId: 'thread-SYN-NC',
    from: 'reservations@synthetic-agency.test',
    receivedAt: NOW,
    subject: 'order',
    attachments: [],
  };
  it('e-mail: persisted with the number withheld, reviewed against the mailbox', async () => {
    const svc = service();
    const [e] = await svc.submitEmail(TH, { ...mail, text: `${ARR}Note: ${AMB}` });
    expect(e?.reviewState).toBe('QUARANTINED');
    expect(e && reasons(e)).toContain('SENSITIVE_REVIEW_REQUIRED');
    expect(e?.layers.source.sanitizedText).toContain('[NUMBER WITHHELD]');
    expect(e?.layers.source.sensitiveDetections).toContainEqual(
      expect.objectContaining({ fieldType: 'AMBIGUOUS_NUMERIC_CHAIN', action: 'WITHHELD' }),
    );
    expect(e?.sensitiveReview).toMatchObject([{ fieldType: 'AMBIGUOUS_NUMERIC_CHAIN', label: 'Note' }]);
    expect(e?.provenance.rawSourceReference).toMatch(/^mail:/);
    expect(serialized(e)).not.toMatch(/11111/);
    // sticky: an acknowledgement cannot clear it
    expect(() => svc.confirm(TH, e?.intakeId ?? '', { acknowledgeConflict: true })).toThrow();
  });
  it('e-mail PDF attachment: HOLD (UNSUPPORTED_INPUT_TYPE), nothing of it kept', async () => {
    const svc = service();
    const items = await svc.submitEmail(TH, {
      ...mail,
      text: 'Please see the attached order.',
      attachments: [
        {
          fileName: 'order.pdf',
          contentType: 'application/pdf',
          bytes: buildPdfPages([[...ARR.trim().split('\n'), `Note: ${AMB}`]]),
        },
      ],
    });
    const e = items.find((i) => i.inputChannel === 'EMAIL_ATTACHMENT');
    expect(e?.rejection).toBe('UNSUPPORTED_INPUT_TYPE');
    expect(svc.list(TH)).toHaveLength(0);
    expect(serialized(items)).not.toMatch(/11111|order\.pdf/);
  });
  it('WhatsApp without a configured retention (OD-32): copy/paste rule, not persisted', async () => {
    const e = await service().submitText(TH, {
      channel: 'WHATSAPP',
      text: `${ARR}Note: ${AMB}`,
      whatsapp: {
        businessNumber: 'wa:travel-hub-synthetic',
        messageIds: ['wamid-NC'],
        chatRef: 'c',
        sentAt: NOW,
      },
    });
    expect(e.rejection).toBe('SENSITIVE_NUMERIC_AMBIGUITY');
    expect(serialized(e)).not.toMatch(/11111/);
  });
});

describe('review #10 — bounded matching (no catastrophic backtracking)', () => {
  it.each([
    ['cvv + spaces', `cvv${' '.repeat(20000)}x`],
    ['cvv + quotes', `cvv${' " '.repeat(7000)}x`],
    ['expiry on a card line', `Card 4111 1111 1111 1111 exp${' '.repeat(20000)}x`],
    ['security code', `security${' '.repeat(20000)}code${' '.repeat(20000)}x`],
    ['digits and spaces', `${'4 '.repeat(25000)}x`],
  ])('%s', (_name, text) => {
    const t = performance.now();
    sanitize(text);
    expect(performance.now() - t).toBeLessThan(1000);
  });
});
