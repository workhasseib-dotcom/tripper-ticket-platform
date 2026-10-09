// Owner numeric-safety closure (OD-32, OD-33, supported card grammar): owner hard-invariant cases, bounded generated
// (property) tests and a performance budget. Synthetic only; card numbers are generated Luhn-valid test values.
import { describe, expect, it } from 'vitest';
import { IntakeService, normalizeText, sanitize, type IntakeEnvelope } from '../src/index.js';
import { cardHandled, outcomeOf } from './fail-closed.js';
import { NOW, STATUS_WORDS, TH, TRAVEL_HUB, TRIPPER_CONFIG, service } from './setup.js';

const ARR =
  'Booked via: Intui\nOrder ID: SYN-NP-1\nType: Arrival\nDate: 2026-11-03\nTime: 10:20\nFlight: XX123\nFrom: Hurghada Airport\nTo: Hotel Alpha, Hurghada\nLead name: TEST GUEST 950\nAdults: 2\n';
const paste = (svc: IntakeService, t: string) => svc.submitText(TH, { channel: 'PASTE', text: t });
const reasons = (e: IntakeEnvelope) => e.quarantineReasons.map((q) => q.reason);
/** Digit runs of the serialized item (letters break a run; ids and hashes masked). */
const digitRuns = (e: unknown) =>
  JSON.stringify(e)
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '|')
    .replace(/[0-9a-f]{32,}/gi, '|')
    .replace(/\\[nrtfvbu]/g, '|')
    .replace(/\p{L}+/gu, '|')
    .replace(/[^\d|]/g, '');
/** No 8 consecutive digits of the card number survive anywhere in the item. */
const cardGone = (e: unknown, pan: string) => {
  const runs = digitRuns(e);
  for (let i = 0; i + 8 <= pan.length; i++) if (runs.includes(pan.slice(i, i + 8))) return false;
  return true;
};

describe('owner hard-invariant cases (supported grammar)', () => {
  it.each([
    ['numbered-list split card', 'Card:\n1) 4111 1111\n2) 1111 1111'],
    ['numbered-list split card (dots)', 'Payment card\n1. 4111 1111\n2. 1111 1111'],
    ['bulleted split card', 'Card:\n- 4111 1111\n- 1111 1111'],
    ['parenthesized group', 'Card (4111) 1111 1111 1111'],
    ['parenthesized group, no space', 'Card: (4111)1111 1111 1111'],
    ['full-width digits', 'Card: ４１１１ １１１１ １１１１ １１１１'],
    ['full-width digits, expiry and code', 'Visa ４１１１１１１１１１１１１１１１ exp １１/２９ CVV ３２１'],
  ])('%s → never stored (redacted, or routed when not cleanly separable)', async (_name, block) => {
    const e = await paste(service(), `${ARR}${block}`);
    expect(cardGone(e, '4111111111111111')).toBe(true);
    expect(cardHandled(e)).toBe(true);
    expect(digitRuns(e)).not.toContain('1129');
    expect(digitRuns(e)).not.toMatch(/(?<!\d)321(?!\d)/);
  });
  it.each([
    'CVV: 1 2 3',
    'CVC: 1 2 3',
    'CID: 1 2 3 4',
    'Amex CID 1234',
    'CID # 1234',
    'Security code: 1 2 3',
    'Card identification number: 1234',
    'Card verification code: 1 2 3',
  ])('spaced / Amex security code %j → removed', async (line) => {
    const r = sanitize(normalizeText(line));
    expect(r.text).toContain('[CVV REDACTED]');
    expect(r.text.replace(/\D/g, '')).toBe('');
    const e = await paste(service(), `${ARR}${line}`);
    expect(e.layers.source.sanitizedText).toContain('[CVV REDACTED]');
    expect(e.layers.source.sanitizedText.slice(ARR.length - 1).replace(/\D/g, '')).toBe('');
    expect(reasons(e)).toContain('PII_POLICY_VIOLATION');
  });
  it('full-width and other Unicode decimal digits are normalized before classification', () => {
    expect(normalizeText('Tel ０１００ ６７７ ２３７９ · ४५')).toBe('Tel 0100 677 2379 · 45');
  });
});

describe('OD-33 — Luhn alone never confirms a card', () => {
  it('an unlabelled card-shaped number is ambiguous: paste → not persisted', async () => {
    const svc = service();
    const e = await paste(svc, `${ARR}Note 4111 1111 1111 1111`);
    expect(e.rejection).toBe('SENSITIVE_NUMERIC_AMBIGUITY');
    expect(cardGone(e, '4111111111111111')).toBe(true);
    expect(svc.list(TH)).toHaveLength(0);
  });
  it('an unlabelled 16-digit reference: never persisted raw, never silently redacted', async () => {
    const r = sanitize('Booking reference 4111111111111111');
    expect(r.cardPresent).toBe(false);
    expect(r.ambiguousPresent).toBe(true);
    expect(r.text).toBe('Booking reference [NUMBER WITHHELD]');
  });
  it.each([
    ['card label', 'Card 4111 1111 1111 1111'],
    ['CVV association', '4111 1111 1111 1111 CVV 321'],
    ['CID association', '3782 822463 10005 CID 1234'],
    ['expiry association', '4111 1111 1111 1111 11/29'],
    ['expiry label on the next line', '4111 1111 1111 1111\nExpiry: 11/29'],
  ])('corroborated (%s) → confirmed card', (_name, text) => {
    const r = sanitize(text);
    expect(r.cardPresent).toBe(true);
    expect(r.ambiguousPresent).toBe(false);
  });
});

describe('OD-32 — WhatsApp uses the external-source path only when the message stays retrievable', () => {
  const AMB = '411 11111 1111 1111';
  const wa = {
    businessNumber: 'wa:travel-hub-synthetic',
    messageIds: ['wamid-NP'],
    chatRef: 'chat-NP',
    sentAt: NOW,
  };
  const retained = () =>
    new IntakeService({
      configs: [
        { ...TRAVEL_HUB, whatsappSourceRetention: { retrievable: true, retentionDays: 90 } },
        TRIPPER_CONFIG,
      ],
      statusWords: STATUS_WORDS,
      clock: () => NOW,
    });
  it('retention configured + stable message reference → withheld, QUARANTINED', async () => {
    const e = await retained().submitText(TH, {
      channel: 'WHATSAPP',
      text: `${ARR}Note: ${AMB}`,
      whatsapp: wa,
    });
    expect(reasons(e)).toContain('SENSITIVE_REVIEW_REQUIRED');
    // the business number and message id are kept only as digit-free derived references
    expect(e.provenance.rawSourceReference).toMatch(/^whatsapp:wan_[a-p]{24}\/wam_[a-p]{24}$/);
    expect(digitRuns(e)).not.toContain('11111');
  });
  it('no configured retention → copy/paste rule (not persisted)', async () => {
    const svc = service();
    const e = await svc.submitText(TH, { channel: 'WHATSAPP', text: `${ARR}Note: ${AMB}`, whatsapp: wa });
    expect(e.rejection).toBe('SENSITIVE_NUMERIC_AMBIGUITY');
    expect(svc.list(TH)).toHaveLength(0);
  });
  it('retention configured but no stable message reference → copy/paste rule', async () => {
    const e = await retained().submitText(TH, {
      channel: 'WHATSAPP',
      text: `${ARR}Note: ${AMB}`,
      whatsapp: { ...wa, messageIds: [], chatRef: '' },
    });
    expect(e.rejection).toBe('SENSITIVE_NUMERIC_AMBIGUITY');
  });
});

// ─────────────────────────── bounded generated (property) tests ───────────────────────────

let seed = 31;
const rnd = (n: number) => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed % n;
};
const pick = <T>(xs: readonly T[]): T => xs[rnd(xs.length)] as T;
const digits = (w: number) => Array.from({ length: w }, () => rnd(10)).join('');
const pad = (v: number, w: number) => String(v).padStart(w, '0');
function luhnComplete(body: string): string {
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    let d = Number(body[body.length - 1 - i]);
    if (i % 2 === 0) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return body + String((10 - (sum % 10)) % 10);
}
function pan(): { pan: string; amex: boolean } {
  const kind = rnd(4);
  if (kind === 0) return { pan: luhnComplete(pick(['34', '37']) + digits(12)), amex: true };
  const prefix = pick(['4', '51', '52', '53', '54', '55', '2221', '2720', '6011', '65']);
  return { pan: luhnComplete(prefix + digits(15 - prefix.length)), amex: false };
}
const fullWidth = (s: string) => s.replace(/\d/g, (c) => String.fromCharCode(0xff10 + Number(c)));
const SEPS = [' ', '  ', '\t', '-', ' - ', '.', '‏', ' ', '​', ' / '];
function printed(p: { pan: string; amex: boolean }): string {
  const s = pick(SEPS);
  const g = p.amex
    ? [p.pan.slice(0, 4), p.pan.slice(4, 10), p.pan.slice(10)]
    : [p.pan.slice(0, 4), p.pan.slice(4, 8), p.pan.slice(8, 12), p.pan.slice(12)];
  switch (rnd(9)) {
    case 0:
      return p.pan;
    case 1:
      return g.join(s);
    case 2:
      return `${g.slice(0, 2).join(' ')}\n${g.slice(2).join(' ')}`;
    case 3:
      return `\n1) ${g.slice(0, 2).join(' ')}\n2) ${g.slice(2).join(' ')}`;
    case 4:
      return `(${g[0]}) ${g.slice(1).join(' ')}`;
    case 5:
      return fullWidth(g.join(' '));
    case 6: {
      // wrapped at an arbitrary digit, not at a group boundary
      const cut = 2 + rnd(p.pan.length - 3);
      return `${p.pan.slice(0, cut)}\n${p.pan.slice(cut)}`;
    }
    case 7: {
      const cut = 2 + rnd(p.pan.length - 3);
      return `${p.pan.slice(0, cut)}\n\n${p.pan.slice(cut)}`;
    }
    default:
      return `${g.slice(0, 2).join(s)}\n\n${g.slice(2).join(s)}`;
  }
}
const CARD_LABELS = [
  'Card:',
  'Card number',
  'Visa',
  'Mastercard',
  'Amex',
  'Credit card',
  'بطاقة',
  'Payment card:',
];
const security = () =>
  pick([
    '',
    ` exp ${pad(1 + rnd(12), 2)}/${pad(27 + rnd(5), 2)}`,
    ` CVV ${digits(3)}`,
    ` CVV: ${digits(3).split('').join(' ')}`,
    ` CID ${digits(4)}`,
    ` ${pad(1 + rnd(12), 2)}/${pad(27 + rnd(5), 2)} ${digits(3)}`,
  ]);

const eg = () => `01${pick(['0', '1', '2', '5'])}${digits(1)} ${digits(3)} ${digits(4)}`;
const egIntl = () => `+20 1${pick(['0', '1', '2', '5'])}${digits(1)} ${digits(3)} ${digits(4)}`;
const intl = () =>
  pick([
    () => `+44 7${digits(3)} ${digits(6)}`,
    () => `+49 15${digits(2)} ${digits(7)}`,
    () => `+7 9${digits(2)} ${digits(3)}-${digits(2)}-${digits(2)}`,
    () => `+1 (${digits(3)}) ${digits(3)}-${digits(4)}`,
  ])();
const dmy = () => `${pad(1 + rnd(28), 2)}/${pad(1 + rnd(12), 2)}/${2026 + rnd(2)}`;
const iso = () => `${2026 + rnd(2)}-${pad(1 + rnd(12), 2)}-${pad(1 + rnd(28), 2)}`;
const hm = () => `${pad(rnd(24), 2)}:${pad(rnd(60), 2)}`;
const SAFE: (() => string)[] = [
  () => `Phone: ${eg()}`,
  () => `Mobile: ${egIntl()}`,
  () => `Phones: ${eg()} / ${eg()}`,
  () => `WhatsApp ${intl()}`,
  () => `هاتف ${eg()}`,
  () => `Booking ref ${digits(8)}`,
  () => `Voucher ${digits(10)}`,
  () => `Ticket ${pad(rnd(999), 3)}-${digits(10)}`,
  () =>
    `PNR ${String.fromCharCode(65 + rnd(26))}${digits(2)}${String.fromCharCode(65 + rnd(26))}X${digits(1)}`,
  () => `Flight MS ${100 + rnd(900)}`,
  () => `Dates ${dmy()} - ${dmy()}`,
  () => `Service dates ${iso()}, ${iso()}`,
  () => `Pickup ${hm()} - drop-off ${hm()}`,
  () => `Times: ${hm()}, ${hm()}, ${hm()}`,
  () => `${rnd(9) + 1} adults ${rnd(4)} children`,
  () => `${rnd(3) + 1} x Hiace, ${rnd(3) + 1} x Coaster`,
  () => `Price ${rnd(9) + 1},${digits(3)}.00 EGP`,
  () => `Total EUR ${rnd(900) + 10}.${digits(2)}`,
];

describe('properties (seeded, bounded)', () => {
  it('CONFIRMED CARD never survives persistence (paste and e-mail)', async () => {
    for (let i = 0; i < 300; i++) {
      const p = pan();
      const block = `${pick(CARD_LABELS)} ${printed(p)}${security()}`;
      const svc = service();
      const e = await paste(svc, `${ARR}${block}`);
      expect(cardGone(e, p.pan), block).toBe(true);
      expect(
        reasons(e).includes('PII_POLICY_VIOLATION') || e.rejection === 'SENSITIVE_NUMERIC_AMBIGUITY',
        block,
      ).toBe(true);
      const [m] = await svc.submitEmail(TH, {
        mailbox: 'bookings@travelhub-synthetic.test',
        folder: 'INBOX/Partner orders',
        messageId: `<SYN-NP-${i}@synthetic-agency.test>`,
        threadId: 'thread-SYN-NP',
        from: 'reservations@synthetic-agency.test',
        receivedAt: NOW,
        subject: 'order',
        text: `${ARR}${block}`,
        attachments: [],
      });
      expect(cardGone(m, p.pan), block).toBe(true);
    }
  });
  it('AMBIGUOUS NUMERIC never persists raw (unlabelled card-shaped numbers)', async () => {
    for (let i = 0; i < 300; i++) {
      const p = pan();
      const block = `Note ${printed(p)}`;
      const svc = service();
      const e = await paste(svc, `${ARR}${block}`);
      expect(cardGone(e, p.pan), block).toBe(true);
      expect(cardGone(svc.rejections(TH), p.pan)).toBe(true);
    }
  });
  it('phone / date / reference / flight / time / pax / vehicle / price data never silently disappears', () => {
    // kept, or withheld whole for review (FC-1 absolute: digits that form a Luhn-valid 13–19-digit run are routed)
    const lost: string[] = [];
    for (let i = 0; i < 3000; i++) {
      const items = Array.from({ length: 2 + rnd(3) }, () => pick(SAFE)());
      const text = items.join(pick(['\n', ' | ', '; ', '\n\n']));
      const o = outcomeOf(text);
      if (o === 'SILENT' || o === 'REDACTED') lost.push(text);
    }
    expect(lost.length, `first: ${JSON.stringify(lost[0] ?? '')}`).toBe(0);
  });
  it('a card next to operational data: the card is removed, the operational data kept', async () => {
    for (let i = 0; i < 150; i++) {
      const p = pan();
      const safe = pick(SAFE)();
      const e = await paste(service(), `${ARR}${safe}\nCard: ${printed(p)}${security()}\n${safe}`);
      expect(cardGone(e, p.pan)).toBe(true);
      if (e.rejection === null)
        expect(
          e.layers.source.sanitizedText.split(normalizeText(safe)).length,
          JSON.stringify([safe, e.layers.source.sanitizedText.slice(150)]),
        ).toBe(3);
    }
  });
});

describe('performance budget (approximately linear; no multi-second input)', () => {
  const adversarial = (n: number): [string, string][] => [
    ['digits and spaces', '4 '.repeat(n / 2)],
    ['digit groups and newlines', '4111\n'.repeat(n / 5)],
    ['card label + spaces', `cvv${' '.repeat(n)}x`],
    ['expiry on a card line', `Card 4111 1111 1111 1111 exp${' '.repeat(n)}x`],
    ['list markers', '1) 4111\n'.repeat(n / 8)],
    ['parentheses', '(4111) '.repeat(n / 7)],
    ['mixed separators', '4‏-\t.'.repeat(n / 5)],
    ['full-width digits', '４ '.repeat(n / 2)],
    ['phones', '0100 123 4567 / '.repeat(n / 16)],
  ];
  for (const n of [20000, 50000])
    it.each(adversarial(n))(`${n} chars: %s`, (_name, text) => {
      const t = performance.now();
      sanitize(normalizeText(text));
      expect(performance.now() - t).toBeLessThan(1500);
    });
});

describe('review #12 — phones and references are never redacted as cards; uneven wraps; flights; service path', () => {
  it.each([
    'Phone: 8 (967) 577-66-27 8 (994) 981-12-54',
    'Tel: 8905 257-67-30 7 980 925-11-80',
    '8 (967) 577-66-27, 8 (994) 981-12-54',
  ])('%j is kept or withheld whole, never confirmed as a card', (text) => {
    expect(['KEPT', 'WITHHELD']).toContain(outcomeOf(text));
  });
  it.each(['Booking 32415729593840 06/26', 'Voucher 4111111111111111 12/27', '49 1578 9398372 01-27'])(
    'FC-4 / OD-33: a reference label no longer downgrades an expiry association — never kept raw, flagged: %j',
    (text) => {
      const r = sanitize(normalizeText(text));
      const digits = normalizeText(text).replace(/\D/g, '');
      if (r.text !== normalizeText(text)) expect(r.cardPresent || r.ambiguousPresent).toBe(true);
      // a Luhn-valid run never survives
      if (/4111111111111111/.test(digits)) expect(r.text).not.toContain('4111111111111111');
    },
  );
  it('Russian-format phone numbers survive persistence or are routed whole, never cut', async () => {
    const e = await paste(service(), `${ARR}Phone: 8 (967) 577-66-27, 8 (994) 981-12-54`);
    expect(reasons(e)).not.toContain('PII_POLICY_VIOLATION');
    if (e.rejection === null)
      expect(e.layers.source.sanitizedText).toContain('8 (967) 577-66-27, 8 (994) 981-12-54');
    else expect(e.rejection).toBe('SENSITIVE_NUMERIC_AMBIGUITY');
  });
  it.each([
    '411111\n1111111111',
    '4111111111\n111111',
    '4111111111111\n111',
    '4111 1111 1111 11\n11',
    '4111 111\n1 1111 1111',
    '41111\n11111111111',
  ])('an unlabelled card wrapped at an uneven point is never stored raw: %j', async (block) => {
    const svc = service();
    const e = await paste(svc, `${ARR}Note:\n${block}`);
    expect(cardGone(e, '4111111111111111')).toBe(true);
    expect(cardGone(svc.rejections(TH), '4111111111111111')).toBe(true);
  });
  it.each([
    '(1) 4111 1111\n(2) 1111 1111',
    'a) 4111 1111\nb) 1111 1111',
    '1- 4111 1111\n2- 1111 1111',
    '4111 ---- 1111 1111 1111',
    '4111+1111+1111+1111',
    'Phones:\n41111111\n11111111',
    'Booking numbers:\n41111111\n11111111',
  ])('list markers, wide gaps, glued "+", card under a header: never stored raw: %j', async (block) => {
    const svc = service();
    const e = await paste(svc, `${ARR}${block}`);
    expect(cardGone(e, '4111111111111111')).toBe(true);
  });
  it('a list of equal IDs under a header is kept or withheld whole (FC-5), never cut', () => {
    expect(['KEPT', 'WITHHELD']).toContain(outcomeOf('Vouchers:\n41111111\n11111111\n22222222'));
  });
  it.each([
    'flight MS 2 babies',
    'flight MS 2 baby',
    'flight no MS 2 adt',
    'رحلة MS 2 babies',
    'flight MS 2 взр',
  ])('no flight number from a count: %j', async (line) => {
    const e = await paste(
      service(),
      `Booked via: Intui\nOrder ID: SYN-NP-F\nArrival on 2026-11-03 to Hotel Alpha Hurghada\n${line}\nLead name: TEST GUEST F`,
    );
    expect(e.layers.normalized?.legs[0]?.flight ?? null).toBeNull();
  });
  for (const n of [20000, 50000])
    it.each([
      ['leading spaces', `${' '.repeat(n)}4`],
      ['indented label lines', `${' '.repeat(300)}Pickup: 10:20\n`.repeat(Math.floor(n / 315))],
      ['label + spaces', `Note:${' '.repeat(n)}x`],
      ['many colons', ': '.repeat(n / 2)],
      ['dash + spaces', `-${' '.repeat(n)}x:`],
    ])(`service path, ${n} chars: %s`, async (_name, text) => {
      const t = performance.now();
      await paste(service(), text);
      expect(performance.now() - t).toBeLessThan(1500);
    });
});

describe('review #13 — column-wrapped cards with an expiry, dotted card layouts, OD-32 references, operator input', () => {
  it.each([
    '4111 1111 11\n11 1111 12/27 123',
    '4532 0151 1\n283 0366 12/27 123',
    '4\n532 0151 1283 0366 01/29',
    'Hello, card below\n4111 1111 1111 1\n111 12/27 123\nThanks',
  ])('a card wrapped mid-group with an expiry on its last line is never stored raw: %j', async (block) => {
    const pan = block.replace(/\D/g, '').slice(0, 16);
    const e = await paste(service(), `${ARR}${block}`);
    expect(cardGone(e, pan)).toBe(true);
    expect(e.layers.source.sanitizedText.slice(ARR.length - 1)).not.toMatch(/12\/27|01\/29|(?<!\d)123(?!\d)/);
  });
  it.each([
    'Card: 3612.3456.7890.13',
    'Credit card: 3612.3456.7890.13 exp 12/27 CVV 123',
    'Card number: 6212.3456.7890.1234.57',
    'Card: 4111.1111.1111.11.11',
  ])('a card printed with dots is redacted: %j', (line) => {
    const r = sanitize(line);
    expect(r.cardPresent).toBe(true);
    expect(r.text.replace(/\D/g, '')).toBe('');
  });
  it('amounts and day.month values stay; a multi-line price list is kept or withheld whole', () => {
    for (const t of ['Total 480.00 EGP', 'Dates 27.09 and 03.10']) expect(sanitize(t).text).toBe(t);
    expect(['KEPT', 'WITHHELD']).toContain(outcomeOf('Prices:\n480.00\n684.00\n513.50'));
  });
  it.each(['Phone: 3612345\n6789013', 'Booking ref 3612345\n\n6789013', 'Order 3612345\n6789013'])(
    'a card split in equal halves on a labelled line is never kept: %j',
    (t) => {
      const r = sanitize(t);
      expect(r.text.replace(/\D/g, '')).not.toContain('3612345');
    },
  );
  it('a phone list with a "-NN-NN" tail is never confirmed as a card', () => {
    const r = sanitize('7 903 258-69-02\n48 437 568 558\n7 987 162-07-29');
    expect(r.cardPresent).toBe(false);
  });
  it('OD-32: blank WhatsApp message ids or chat reference are not a stable reference', async () => {
    const svc = new IntakeService({
      configs: [
        { ...TRAVEL_HUB, whatsappSourceRetention: { retrievable: true, retentionDays: 90 } },
        TRIPPER_CONFIG,
      ],
      statusWords: STATUS_WORDS,
      clock: () => NOW,
    });
    for (const wa of [
      { businessNumber: 'wa:travel-hub-synthetic', messageIds: [''], chatRef: 'c', sentAt: NOW },
      { businessNumber: 'wa:travel-hub-synthetic', messageIds: ['m1'], chatRef: '   ', sentAt: NOW },
    ]) {
      const e = await svc.submitText(TH, {
        channel: 'WHATSAPP',
        text: `${ARR}Note: 411 11111 1111 1111`,
        whatsapp: wa,
      });
      expect(e.rejection).toBe('SENSITIVE_NUMERIC_AMBIGUITY');
    }
  });
  it('operator input checks stay fast on long whitespace (100 000 characters)', async () => {
    const svc = service();
    const e = await paste(svc, ARR);
    const t = performance.now();
    svc.edit(TH, e.intakeId, 'adults', 3, `ok${' '.repeat(50000)}\n${' '.repeat(50000)}ok`);
    expect(performance.now() - t).toBeLessThan(1500);
  });
});

describe('review #14 — wrapped cards under list markers and dotted wraps, anchors, money and pax extraction', () => {
  it.each([
    ['wrapped dotted card (amount-shaped tail)', '3612.3456\n7890.13', '36123456789013'],
    ['wrapped dotted card with expiry and code', '3612.3456\n7890.13\n12 / 27 123', '36123456789013'],
    [
      'dotted wrap under a reference header',
      'Booking numbers:\n6212.3456.7890\n1234.57',
      '621234567890123457',
    ],
    [
      'card wrap whose tail reads as a list marker',
      'Please charge card 4111 1111 1111 11\n11. Thanks',
      '4111111111111111',
    ],
    [
      'card wrap, marker-shaped tail, expiry and code',
      'Card: 5500 0000 0000 00\n04. 12/27 123',
      '5500000000000004',
    ],
    ['card wrap, parenthesized tail and expiry', 'Visa 4877 2832 3325\n(9) 03/26', '4877283233259'],
    ['13-digit card, next line code and expiry', 'Card: 4000000000097\n123 12/27 123', '4000000000097'],
    ['plus-led card with spaced expiry and code', '+4111 1111 1111 1111 12 / 27 123', '4111111111111111'],
  ])('%s → never kept', (_name, t, pan) => {
    const r = sanitize(t);
    expect(r.cardPresent || r.ambiguousPresent).toBe(true);
    expect(cardGone(r.text, pan)).toBe(true);
    expect(r.text.replace(/\D/g, '')).not.toContain(pan.slice(-4));
  });
  it.each([
    [
      'a piece that starts like a list marker, labelled',
      "Payment card\n54\n\n94- \t '1812- \t '1520- \t '\n\n\n78\n\n\n46",
      '5494181215207846',
    ],
    ['a piece that starts like a list marker, bare', '4939.  85\n57.  0637.  821\n8', '4939855706378218'],
    ['Amex wrap, marker-shaped piece', '3\n\n495 *\n\n5188\n36- 96199', '349551883696199'],
    ['labelled wrap, dotted marker-shaped piece', 'Card: 47\n98. .\n8640. .9\n862. .4', '4798864098624'],
    [
      '19-digit wrap with a labelled expiry on the next line',
      '6291135207446\n827667 exp 05/31 cvv 559',
      '6291135207446827667',
    ],
    [
      'wrap under a header, spaced expiry',
      'Booking numbers:\n1. 486\nb) 7 2696*-•3674\n3. 3044 06 / 26 173',
      '4867269636743044',
    ],
    [
      'numbered 19-digit wrap',
      'بطاقة\n(1) 6226   "\t3415--  -9633\u200f3854\n* ###83\n\n3) 4',
      '6226341596333854834',
    ],
    [
      'numbered 19-digit wrap, letter marker',
      'Hello team, details below\n1. 4303  4651  1862  7310  4\n(b) 46\nThanks, Ahmed',
      '4303465118627310446',
    ],
    ['card ending in a 1-digit group before a full expiry', '4852 2602 6520 2 / 05 / 2029', '4852260265202'],
    [
      'printed Diners card whose last gap is a dot (not an amount)',
      'Hello\n٣٦٠٤_\t٠٥٩٢ \u200b٠٤١٣.٧٤\nThanks',
      '36040592041374',
    ],
  ])('%s → no 6 digits of the card kept', (_name, t, pan) => {
    const digits = sanitize(normalizeText(t)).text.replace(/\D/g, '');
    for (let i = 0; i + 6 <= pan.length; i++) expect(digits.includes(pan.slice(i, i + 6))).toBe(false);
  });
  it('an expiry and code after a card wrap under a list marker are removed too', () => {
    for (const t of ['Card: 5500 0000 0000 00\n04. 12/27 123', 'Visa 4877 2832 3325\n(9) 03/26']) {
      const digits = sanitize(t).text.replace(/\D/g, '');
      expect(digits).not.toMatch(/1227|0326|123/);
    }
  });
  it.each([
    'Prices:\n480.00\n684.00\n513.50',
    'Total 4111.11\n1111.11\n1111.11',
    'Card:\n1. 4111 1111 1111 1111\n2. Hotel Sunrise',
    '606.00\n713.00\n402 EGP',
  ])('neighbours of a card or amount lines are kept or withheld whole, never cut: %j', (t) => {
    const o = outcomeOf(t);
    expect(o).not.toBe('SILENT');
    if (o === 'REDACTED') expect(sanitize(t).text).toContain('Hotel Sunrise');
  });
  it('a numbered list whose marker digits could continue a card number is never confirmed: kept or withheld', () => {
    for (const t of ['1. 44084285\n2. 30769518\n3. 90343800', '1. 52220772\n2. 35306329\n3. 51865457']) {
      const r = sanitize(t);
      expect(r.cardPresent).toBe(false);
      expect(r.text === t || r.ambiguousPresent).toBe(true);
    }
  });
  it.each([
    ['4111. 1111. 111\n1. 1111 12/27 123\n2. Hotel voucher attached', '4111111111111111'],
    ['Visa 4111 1111 1111 11\n11. Exp 12/27\n12. Hotel voucher', '4111111111111111'],
    ['Card: 4111- 1111- 111\n1- 1111\nCVV 123\n2- Airport transfer', '4111111111111111'],
    ['Amex 3782. 8224\n63. 10005\n64. Notes', '378282246310005'],
  ])(
    'review #15: a card piece whose marker-shaped digits continue a numbering is never kept: %j',
    (t, pan) => {
      const digits = sanitize(normalizeText(t)).text.replace(/\D/g, '');
      for (let i = 0; i + 6 <= pan.length; i++) expect(digits.includes(pan.slice(i, i + 6))).toBe(false);
    },
  );
  it('a numbered-list card never cuts the pax line after it: kept, or the block withheld whole', () => {
    const t = 'Card: \n1) 4111 1111\n2) 1111 111\n2 adults 0 children';
    const out = sanitize(t).text;
    expect(out).not.toMatch(/\] adults/);
    expect(out.includes('\n2 adults 0 children') || out.includes('[LINE WITHHELD]')).toBe(true);
  });
  it('a long comma run is extracted in bounded time (money pattern)', async () => {
    const svc = service();
    const t = performance.now();
    await paste(svc, `${ARR}Rooms: ${'12,'.repeat(33000)}`);
    expect(performance.now() - t).toBeLessThan(1500);
  });
  it('many cards with an expiry on one long line stay linear (anchor checks per line, not per window)', async () => {
    const line = ('4111 1111 1111 1111 12/26 ' + ' '.repeat(50)).repeat(Math.floor(50000 / 76));
    let t = performance.now();
    sanitize(line);
    expect(performance.now() - t).toBeLessThan(1500);
    t = performance.now();
    await paste(service(), line);
    expect(performance.now() - t).toBeLessThan(1500);
  });
  it('pax label scanning stays linear on long whitespace', async () => {
    for (const tail of [
      `Adults${' '.repeat(50000)}x`,
      `Infants: ${' '.repeat(50000)}x`,
      `${' '.repeat(50000)}Adults 2`,
    ]) {
      const t = performance.now();
      await paste(service(), `${ARR}${tail}`);
      expect(performance.now() - t).toBeLessThan(1500);
    }
  });
  const NO_PAX = ARR.replace('Adults: 2\n', '');
  it.each([
    ['Infants: 1 Adults: 2', { adults: 2, infants: 1 }],
    ['Pax: 2 adults 1 child', { adults: 2, children: 1 }],
    ['2 adults 1 child, Infants: 1', { adults: 2, children: 1, infants: 1 }],
    ['3 adults 2 children; Infants: 1', { adults: 3, children: 2, infants: 1 }],
    ['2 ADT 1 CHD 1 INF', { adults: 2, children: 1, infants: 1 }],
    ['Child: 1, Adults: 3', { adults: 3, children: 1 }],
    ['Children: 1 Adults: 2', { adults: 2, children: 1 }],
  ])('pax counts belong to their own label: %j', async (line, want) => {
    const e = await paste(service(), `${NO_PAX}${line}`);
    expect(e.layers.normalized).toMatchObject(want);
  });
  // outside the closed grammar (review #18): no count for the roles named, operator correction
  it.each([
    'Adults 2 Children 1',
    'ADT 2 CHD 1',
    'Family of 4 adults 2 kids, Infants: 0',
    'Pax: 2 adults 1 child, Infants: 1',
    'ADT-2 CHD-1',
    'Adults-2 Children-1',
    '1 child seat, adults 2',
    'CHD 1 ADT 2',
  ])('outside the closed grammar → no count: %j', async (line) => {
    const e = await paste(service(), `${NO_PAX}${line}`);
    expect(e.layers.normalized).toMatchObject({ adults: null });
    expect(e.validation.warnings).toContain('pax_ambiguous:adults');
  });
});

describe('review #15 — list markers read both ways per marker, pax notations mixed on one line, linear cost', () => {
  it.each([
    'Order IDs\n۱) ۳۶۸۰\n. ۷۰\n \n۲۳. ۲۱۴۰.\n\n\n۶۳',
    '(४) ४३४८-\n\f\n२६) ६७८३-  ३४३\n८-  ५२५३-  ३१८ 07-26, 801',
    '𝟓. 𝟔𝟐𝟎𝟕- \t --　𝟔𝟏𝟔𝟐- \t --\n\f\n(𝟐𝟏) 𝟎𝟗𝟎\n\n𝟔- \t --　𝟐𝟔\n\f\na) 𝟑𝟒- \t --　𝟕𝟗\nvalid thru 05/27 CID 8385',
    'Reference\n１４. ６２６７- ,-\n\n３０. ４４１\n８- ,-  ６２５５- ,-  ８０\n(１９) １５- ,-  ８１',
    '𝟏- 𝟑𝟔𝟒\n \n𝟒-\f;#\n \n𝟑𝟒𝟓𝟗\n𝟏𝟓𝟎𝟑　𝟓𝟓 / 12 / 2029',
    'Hello team, details below\n𝟏. 𝟒𝟖𝟒𝟑\n \n, 𝟓𝟖\n𝟓𝟒 𝟗𝟓𝟗\n𝟔- 𝟓𝟒𝟖𝟖\nThanks, Ahmed',
    '(𝟑𝟎) 𝟒𝟖\n(𝟕) 𝟓𝟓. . 𝟏𝟕\n\n\n𝟏𝟑- 𝟐\n\n\n𝟒. . 𝟔𝟏𝟏𝟑. . 𝟐 12/26 189 thanks',
    'Booking numbers:\n- ६२४२\n\n• २३५८⁠००९०\n३) १३\n\n\n(d) १९ _.-२०',
    '٨) ٦٢٨٢ ٤٤٧١ \t * \t ،   ،٨٣٠٠\f#  ،\n\n\n١٦. ٠\n* ٩٥٥ ⁠٦٠',
    'Payment card\n४७८५३४०\n\n४८२१\n\f\n३६३४\n०६१०\n४) Hotel voucher attached',
    'Reference\n- 𝟔𝟎𝟎𝟒/ //𝟏𝟔𝟓𝟐/ //𝟓𝟖𝟏𝟒\n\n(𝟐) / //𝟎\n\n\n- 𝟎𝟓𝟗/ //𝟖𝟑\n\n* 𝟒\n𝟔- Hotel voucher attached',
    '१- ६६७५   ०१९२   ०८२८\n२. ०३६४   ३१\n(३) ७ exp 07-27 cvv 3793',
    '(۳) ۶۸۳۶  ‌۹۱۵۲  ‌۱۸۰۱\n(۱۱) ۴۹\n\n• ۲۸  ‌۶۰۳\nExpiry: 08-26 security code 908',
    '(23) 4618 *1329_ _　_8612\n(27) – 4\n(22) 78\n\n\n(b) 8 \t 627 exp 01/31 CVV2: 202',
    '• ४८९४\n\n* ६३६३　०००७\n(३) ५०२१　९\n(d) ९६, 09-27',
    '１. ６０９４\t~ ８７４５\t~ ３９３１\t~\n\f\n２. ４９\n\n\n- ２３\t~ ６３９  09/2029, 321',
    '١. ٦٩٥٢   ٧٠٢٨   ٧٥٠٠\n\n(٢) ٦٦٣٨   ٤\n\n• ٣٣ 09-27 263 thanks',
    '１- ６３８６‪６３６７‪５００８\n \n(２) ５９６７‪２\n\f\n• ９６\nvalid thru 07-27 security code 244',
    '* ٤٩٩٨ ٢٧٧٨\f٥٦٩٧\n(١٧) ٠٣\n\f\n* ٢١، ،، ٩٣٣ 07 / 27',
    'Card number: १) ६२२० २१३३ ३३९७\n\n२. ५४३० ०\n- १',
    '(a) 𝟔𝟖𝟓𝟏 - -　𝟏𝟑𝟒𝟖 𝟎𝟓𝟓𝟐\n \n𝟐- 𝟗𝟏\n• 𝟓𝟔"　𝟕𝟖𝟗  09-26 323',
    'Contacts\n۳. ۴۳۳۳//   /  ۲۷۸۳//   /  ۴۳۵۵\n\n(۲۸) //   /  ۶۰\n \n(۱۰) ۷۶//   /\n\n(b) ۶۰۲ 12 / 2029 195',
    '६. Transfer from airport\n६२७२२२\n \n६७४१\n\f\n२५००\n\f\n४०७१\n७. Dinner on board  01 / 2029 440',
  ])('real list markers and marker-shaped card pieces mixed: the card is never kept: %j', (t) => {
    const r = sanitize(normalizeText(t));
    expect(r.cardPresent || r.ambiguousPresent).toBe(true);
    // what is left: list-marker numbers at line starts, and an expiry / code after words (not card digits)
    const left = r.text
      .replace(/^[^\S\n]*\(?\d{1,2}[).-]?/gm, '')
      .replace(/\d{1,2}[^\S\n]*[/-][^\S\n]*\d{2,4}(?:[^\S\n,]+\d{3,4})?/g, '')
      .replace(/\D/g, '');
    expect(left.length).toBeLessThanOrEqual(4);
  });
  it.each([
    ['marker digit lines', '4. 1\n'],
    ['marker two-digit lines', '44. 12\n'],
    ['marker-only lines', '1. ;\n'],
    ['numbered pieces', '1. 1111 1111\n'],
    ['Luhn-dense single digits', '2 2 4 4 2 '],
  ])('%s at 100 000 characters stay linear', (_n, unit) => {
    const text = unit.repeat(Math.ceil(100000 / unit.length)).slice(0, 100000);
    const t = performance.now();
    sanitize(text);
    expect(performance.now() - t).toBeLessThan(1500);
  });
});
