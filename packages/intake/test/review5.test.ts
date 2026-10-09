// Regression tests for independent review #5 (BLOCK) and the sensitive-data gaps closed under the owner hard
// invariants. Synthetic only; card numbers are public test numbers.
import { describe, expect, it } from 'vitest';
import type { IntakeEnvelope } from '../src/index.js';
import { TH, service } from './setup.js';

const reasons = (e: IntakeEnvelope) => e.quarantineReasons.map((q) => q.reason);
/** A card was handled: redacted (PII quarantine), or — without corroborating card context (OD-33) — not persisted. */
const cardHandled = (e: IntakeEnvelope) =>
  reasons(e).includes('PII_POLICY_VIOLATION') || e.rejection === 'SENSITIVE_NUMERIC_AMBIGUITY';
/** Serialized item with random identifiers and hashes masked (they may contain short digit runs such as "321"). */
const serialized = (e: unknown) =>
  JSON.stringify(e)
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<id>')
    .replace(/[0-9a-f]{32,}/gi, '<hash>');
const text = (svc: ReturnType<typeof service>, t: string) =>
  svc.submitText(TH, { channel: 'PASTE', text: t });
const BASE = 'Booked via: Intui\nOrder ID: SYN-R5-1\nLead name: TEST GUEST 800\n';
const ARR =
  'Booked via: Intui\nOrder ID: SYN-R5-2\nType: Arrival\nDate: 2026-11-03\nTime: 10:20\nFlight: XX123\nFrom: Hurghada Airport\nTo: Hotel Alpha, Hurghada\nLead name: TEST GUEST 801\nAdults: 2\n';

describe('finding 1 — counts never complete a flight code', () => {
  it.each([
    'Type: Arrival\nDate: 2026-11-03\nTime: 10:20\nArrival flight MS 2+1 pax\nFrom: Hurghada Airport\nTo: Hotel Alpha, Hurghada',
    'Arrival on 2026-11-03 at 10:20 رحلة MS 2 بالغين from Hurghada Airport to Hotel Alpha Hurghada',
    'وصول يوم 2026-11-03 الساعة 10:20 رحلة MS 2 أفراد من مطار الغردقة إلى فندق الفا الغردقة',
    'Arrival on 2026-11-03 at 10:20 flight MS 2 and 1 child from Hurghada Airport to Hotel Alpha Hurghada',
    'Arrival on 2026-11-03 at 10:20 flight MS 2, 2 adults from Hurghada Airport to Hotel Alpha Hurghada',
    'Arrival on 2026-11-03 at 10:20 flight MS 2 travellers from Hurghada Airport to Hotel Alpha Hurghada',
    'Arrival on 2026-11-03 at 10:20 flight MS 2 pers from Hurghada Airport to Hotel Alpha Hurghada',
    'Arrival on 2026-11-03 at 10:20 flight MS 2 ppl from Hurghada Airport to Hotel Alpha Hurghada',
    'Arrival on 2026-11-03 at 10:20 flight MS 2 Adl from Hurghada Airport to Hotel Alpha Hurghada',
    'Arrival on 2026-11-03 flight MS 18 45 from Hurghada Airport to Hotel Alpha Hurghada',
  ])('%s', async (body) => {
    const e = await text(service(), `${BASE}${body}`);
    expect(e.layers.normalized?.legs[0]?.flight ?? null).toBeNull();
    expect(e.validation.missing.join(';')).toMatch(/arrival flight number/);
  });
  it('a real flight number followed by a comma and a count is still read', async () => {
    const e = await text(
      service(),
      `${BASE}Arrival on 2026-11-03 at 10:20 flight MS 985, 2 adults from Hurghada Airport to Hotel Alpha Hurghada`,
    );
    expect(e.layers.normalized?.legs[0]?.flight).toBe('MS985');
  });
});

describe('finding 2 — AMBIGUOUS_TIME is resolved by stating the time', () => {
  const DEP =
    'Booked via: Intui\nOrder ID: SYN-R5-3\nType: Departure\nDate: 2026-11-10\nTime: 18:45\nFlight: MS985\nFrom: Hotel Alpha, Hurghada\nTo: Hurghada Airport\nLead name: TEST GUEST 802\nAdults: 2';
  it('operator states pickup (and flight) time → ready → confirm', async () => {
    const svc = service();
    const e = await text(svc, DEP);
    expect(e.reviewState).toBe('QUARANTINED');
    expect(e.layers.extracted.legs[0]?.ambiguousTime?.value).toBe('18:45');
    svc.edit(TH, e.intakeId, 'legs[0].time', '15:00');
    svc.edit(TH, e.intakeId, 'legs[0].flightTime', '18:45');
    expect(e.reviewState).toBe('READY_FOR_REVIEW');
    expect(e.layers.normalized?.legs[0]).toMatchObject({ localTime: '15:00', flightTime: '18:45' });
    expect(() => svc.confirm(TH, e.intakeId)).not.toThrow();
  });
  it('stating only the flight time resolves the ambiguity but still asks for the pickup time', async () => {
    const svc = service();
    const e = await text(svc, DEP);
    svc.edit(TH, e.intakeId, 'legs[0].flightTime', '18:45');
    expect(e.quarantineReasons.some((q) => q.detail.startsWith('AMBIGUOUS_TIME'))).toBe(false);
    expect(e.validation.missing).toContain('pickup time');
  });
});

describe('sensitive-data gaps closed under the hard invariants', () => {
  it.each([
    ['blank line after passport label', 'Passport number:\n\nA1234567', ['A1234567']],
    ['card split by blank line', 'Card no 4111 1111\n\n1111 1111', ['4111']],
    ['card split by page break', 'card 4111 1111\n\f\n1111 1111', ['4111']],
    ['card with slash separators', 'Card: 4111 1111 / 1111 1111', ['4111']],
    ['expiry with dotted label', 'Card: 4111 1111 1111 1111 Exp. date 11/2028', ['11/2028']],
    ['CVV is …', 'Card: 4111 1111 1111 1111 CVV is 123', ['CVV is 123']],
    ['Arabic security code', 'كارت 4111 1111 1111 1111 رمز الأمان 123', ['الأمان 123']],
  ])('%s', async (_n, block, secrets) => {
    const e = await text(service(), `${ARR}${block}`);
    const all = serialized(e);
    for (const v of secrets) expect(all).not.toContain(v);
  });
  it('operator input in Arabic-Indic digits is checked like any other text', async () => {
    const svc = service();
    const e = await text(svc, ARR);
    expect(() => svc.edit(TH, e.intakeId, 'leadName', 'TEST ٤١١١ ١١١١ ١١١١ ١١١١')).toThrow(/not stored/);
    expect(reasons(e)).toEqual([]);
  });
});

describe('review #6 — CVV labels with qualifiers (blocking) and hard-invariant follow-ups', () => {
  it.each([
    'Card: 4111 1111 1111 1111\nCVV code: 321',
    'Card: 4111 1111 1111 1111\nCVV no. 321',
    'Card: 4111 1111 1111 1111\nCVV number: 321',
    'Card: 4111 1111 1111 1111\nCVV2 code 321',
    'Card: 4111 1111 1111 1111\ncvv-321',
    'كارت 4111 1111 1111 1111\nرمز الأمان هو 321',
    'CVC code: 321',
  ])('%s', async (block) => {
    const e = await text(service(), `${ARR}${block}`);
    expect(serialized(e)).not.toMatch(/(?<!\d)321(?!\d)/);
  });
  it('operator input with a qualified CVV is refused', async () => {
    const svc = service();
    const e = await text(svc, ARR);
    expect(() => svc.edit(TH, e.intakeId, 'adults', 3, 'CVV code 321')).toThrow(/not stored/);
  });
  it.each([
    'Arrival on 2026-11-03 at 10:20 flight MS 2 نفر from Hurghada Airport to Hotel Alpha Hurghada',
    'Arrival on 2026-11-03 at 10:20 flight MS 2 / 1 pax from Hurghada Airport to Hotel Alpha Hurghada',
    'Arrival on 2026-11-03 at 10:20 flight MS 2 (adults) from Hurghada Airport to Hotel Alpha Hurghada',
  ])('no flight from counts: %s', async (body) => {
    const e = await text(service(), `${BASE}${body}`);
    expect(e.layers.normalized?.legs[0]?.flight ?? null).toBeNull();
  });
  it('a digit-only split card across a blank line is redacted', async () => {
    const e = await text(service(), `${ARR}4111 1111\n\n1111 1111`);
    expect(serialized(e)).not.toContain('4111');
  });
});

describe('review #7 — card followed by more digits, blank-line splits, CVV wordings (blocking)', () => {
  it.each([
    'Card: 4111 1111 1111 1111 11/29 321',
    '4111 1111 1111 1111 11/29 321',
    'Visa 4111 1111 1111 1111 11/29',
    'Card: 4111 1111 1111 1111 / 11/29 / 321',
    'Card: 4111 1111\n1111 1111 11/29 321',
    '4111\n\n1111\n\n1111\n\n1111',
    'Card: 4111\n\n1111\n\n1111\n\n1111',
    'Payment: 4111 1111\n\n\n1111 1111',
  ])('card, expiry and code are all removed: %j', async (block) => {
    const e = await text(service(), `${ARR}${block}`);
    const json = serialized(e);
    expect(json).not.toContain('4111');
    expect(json).not.toContain('11/29');
    expect(json).not.toMatch(/(?<!\d)321(?!\d)/);
    expect(cardHandled(e)).toBe(true);
  });
  it('a pax count linked to a card number is never cut: the card is removed with the count kept, or the line routed', async () => {
    const e = await text(service(), `${ARR}Card: 4111 1111 1111 1111 2 adults`);
    expect(serialized(e)).not.toContain('4111');
    expect(cardHandled(e)).toBe(true);
    if (e.rejection === null) expect(e.layers.source.sanitizedText).toContain('[CARD REDACTED] 2 adults');
  });
  it.each([
    'CVV is: 321',
    'CVV code is: 321',
    'Security Code (CVV): 321',
    'CVV — 321',
    'CVV (321)',
    'CVV/CVC: 321',
    'Card verification code: 321',
    'رمز التحقق 321',
  ])('CVV wording %j is removed', async (line) => {
    const e = await text(service(), `${ARR}${line}`);
    expect(serialized(e)).not.toMatch(/(?<!\d)321(?!\d)/);
    expect(cardHandled(e)).toBe(true);
  });
  it('a non-card long reference is not redacted', async () => {
    const e = await text(service(), `${ARR}Ref: 1234 5678 9012 3456 7`);
    expect(e.layers.source.sanitizedText).toContain('1234 5678 9012 3456 7');
  });
});

describe('review #8 — any horizontal separator between card groups (blocking) and card neighbours', () => {
  it.each([
    'Card number:   4111   1111   1111   1111',
    'Card:\t4111\t1111\t1111\t1111',
    'Card 4111 – 1111 – 1111 – 1111',
    'Card 4111 — 1111 — 1111 — 1111',
    'Card 4111−1111−1111−1111',
    'Card: 4111 1111\f\n1111 1111',
    'Card: 4111 1111 1111\f1111',
    '4111 1111 1111 1111',
    '4111​1111​1111​1111',
    '4111­1111­1111­1111',
    '4111\v1111\v1111\v1111',
    '4111　1111　1111　1111',
    '4111,1111,1111,1111',
    '4111\t\n\t1111\n1111\n1111',
    'Card: 4111 1111' + ' '.repeat(300) + '\n1111 1111',
  ])('card removed and item quarantined: %j', async (block) => {
    const e = await text(service(), `${ARR}${block}`);
    expect(serialized(e)).not.toContain('4111');
    expect(cardHandled(e)).toBe(true);
  });
  it('e-mail body with a tab-separated card', async () => {
    const [e] = await service().submitEmail(TH, {
      mailbox: 'bookings@travelhub-synthetic.test',
      folder: 'INBOX/Partner orders',
      messageId: '<SYN-R8@synthetic-agency.test>',
      threadId: 'thread-SYN-R8',
      from: 'reservations@synthetic-agency.test',
      receivedAt: '2026-10-01T08:00:00Z',
      subject: 'order',
      text: `${ARR}Card:\t4111\t1111\t1111\t1111`,
      attachments: [],
    });
    expect(e?.status).not.toBe('REJECTED');
    expect(serialized(e)).not.toContain('4111');
    expect(e?.quarantineReasons.map((q) => q.reason)).toContain('PII_POLICY_VIOLATION');
  });
  it.each([
    [
      'second card on a line keeps no expiry/code',
      'Card 4111 1111 1111 1111 11/29 321 / 5500 0000 0000 0004 01/30 987',
    ],
    ['card next to a passport label is a card', 'passport A1234567 card 4111 1111 1111 1111 11/29 321'],
    ['expiry/code on the line after a card', 'Card: 4111 1111 1111 1111\n11/29 321'],
    ['expiry/code on the line after a split card', 'Card: 4111 1111\n1111 1111\n11/29 321'],
    ['CCV wording', 'Card: 4111 1111 1111 1111\nCCV: 321'],
    ['Sec code wording', 'Card: 4111 1111 1111 1111\nSec code 321'],
  ])('%s', async (_name, block) => {
    const e = await text(service(), `${ARR}${block}`);
    const json = serialized(e);
    expect(json).not.toContain('4111');
    expect(json).not.toContain('11/29');
    expect(json).not.toMatch(/(?<!\d)(?:321|987)(?!\d)/);
    expect(cardHandled(e)).toBe(true);
  });
});

describe('review #9 — chained split cards, invisible marks, wide gaps (blocking)', () => {
  it.each([
    'Payment by card 4111 1111 1111\n1111; guest 2 pays with card 5555 5555 5555\n4444 exp 11/29',
    'Card numbers: 4539 1488\n0343 6467 / 5555 5555\n5555 4444',
    'بطاقة 4111 1111 1111\n1111 وبطاقة 5555 5555\n5555 4444',
    'Amex 3782 822463\n10005 and visa 5555 5555 5555\n4444',
    'Cards on file: 4111 1111 1111\n1111 and 5555 5555 5555\n4444',
  ])('both cards removed: %j', async (block) => {
    const e = await text(service(), `${ARR}${block}`);
    const json = serialized(e);
    for (const piece of ['4111', '5555', '4539', '3782']) expect(json).not.toContain(piece);
    expect(json).not.toContain('11/29');
    expect(cardHandled(e)).toBe(true);
  });
  it.each([
    'بطاقة: ‏4539 ‏1488 ‏0343 ‏6467',
    'Card: ‎4539‎ 1488‎ 0343‎ 6467',
    'Card: ⁦4539⁩ ⁦1488⁩ ⁦0343⁩ ⁦6467⁩',
    'Card: ‪4539 1488 0343 6467‬',
    'Card: 4539؜1488؜0343؜6467',
    'Card: 4539       1488       0343       6467 exp 11/29',
    'Card: 4539\t\t\t\t\t\t\t\t1488\t\t\t\t\t\t\t\t0343\t\t\t\t\t\t\t\t6467',
    'Card 4539·1488·0343·6467',
    'Card 4539 • 1488 • 0343 • 6467',
    'Card 4539*1488*0343*6467',
    'Card 4539|1488|0343|6467',
    'Card 4539_1488_0343_6467',
  ])('invisible marks / wide gaps / punctuation: %j', async (block) => {
    const e = await text(service(), `${ARR}${block}`);
    const json = serialized(e);
    expect(json).not.toMatch(/4539|1488 ?0343|6467/);
    expect(json).not.toContain('11/29');
    expect(cardHandled(e)).toBe(true);
  });
  it('JSON-style card, code and expiry', async () => {
    const e = await text(service(), `${ARR}{"card":"4111 1111 1111 1111","cvv":"321","exp":"11/29"}`);
    const json = serialized(e);
    expect(json).not.toContain('4111');
    expect(json).not.toContain('11/29');
    expect(json).not.toMatch(/(?<!\d)321(?!\d)/);
  });
  it('international phone numbers joined by "+" are not a card', async () => {
    const e = await text(service(), `${ARR}Phone: +44 7911 123456 / +49 1512 3456789`);
    expect(e.layers.source.sanitizedText).toContain('+44 7911 123456 / +49 1512 3456789');
  });
});
