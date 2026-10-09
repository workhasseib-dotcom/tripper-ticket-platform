// Review #17 regressions under the fail-closed model (DECISIONS.md "Fail-closed card detection"; owner decision on
// review #17): B1 a card span sharing a line with a separately withheld chain, the IBAN policy, B5 the IBAN path
// performance, B6 pax totals only through the FC-7 parser. Review #16 B2–B4 stay in review16.test.ts. Synthetic only;
// seeded generators.
import { describe, expect, it } from 'vitest';
import { IntakeService, normalizeText, readPax, sanitize } from '../src/index.js';
import { NOW, STATUS_WORDS, TH, TRAVEL_HUB, TRIPPER_CONFIG, service } from './setup.js';

const ARR =
  'Booked via: Intui\nOrder ID: SYN-R17-1\nType: Arrival\nDate: 2026-11-03\nTime: 10:20\nFlight: XX123\nFrom: Hurghada Airport\nTo: Hotel Alpha, Hurghada\nLead name: TEST GUEST 917\n';
const paste = (svc: IntakeService, t: string) => svc.submitText(TH, { channel: 'PASTE', text: t });
const san = (t: string) => sanitize(normalizeText(t));
/** WhatsApp counts as a retrievable external source only with configured retention (OD-32). */
const withRetention = () =>
  new IntakeService({
    configs: [
      { ...TRAVEL_HUB, whatsappSourceRetention: { retrievable: true, retentionDays: 30 } } as never,
      TRIPPER_CONFIG,
    ],
    statusWords: STATUS_WORDS,
    clock: () => NOW,
  });
const email = (svc: IntakeService, text: string, id: string) =>
  svc.submitEmail(TH, {
    mailbox: 'bookings@travelhub-synthetic.test',
    folder: 'INBOX/Partner orders',
    messageId: `<r17-${id}@x>`,
    threadId: 't',
    from: 'reservations@synthetic-agency.test',
    receivedAt: NOW,
    subject: 'order',
    text,
    attachments: [],
  });

function prng(seed: number) {
  let a = seed >>> 0;
  return (n: number) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
  };
}
const luhnOk = (s: string) => {
  let sum = 0;
  for (let i = 0; i < s.length; i++) {
    let d = Number(s[s.length - 1 - i]);
    if (i % 2) d = d * 2 > 9 ? d * 2 - 9 : d * 2;
    sum += d;
  }
  return sum % 10 === 0;
};
const pan = (r: (n: number) => number, len: number) => {
  let s = String(1 + r(9));
  while (s.length < len - 1) s += String(r(10));
  for (let c = 0; c < 10; c++) if (luhnOk(s + c)) return s + c;
  return s + '0';
};
const digitsOf = (n: number, r: (n: number) => number) => Array.from({ length: n }, () => r(10)).join('');
const windows = (d: string) => {
  const w = new Set<string>();
  for (let i = 0; i + 4 <= d.length; i++) w.add(d.slice(i, i + 4));
  return w;
};
/**
 * Card digits kept in part or in full: a 4-digit window of the card number found in the text's digit runs (markers
 * removed) that is not also a window of the legitimate data written next to it.
 */
const leaked = (card: string, text: string, legit = '') => {
  const own = windows(card);
  const safe = new Set<string>();
  for (const run of normalizeText(legit).match(/\d+/g) ?? []) for (const w of windows(run)) safe.add(w);
  for (const w of windows(normalizeText(legit).replace(/\D/g, ''))) safe.add(w);
  const runs = text.replace(/\[[A-Z ]+\]/g, ' ').match(/\d[\d \-\t.\n]*\d|\d/g) ?? [];
  return runs.some((run) => [...windows(run.replace(/\D/g, ''))].some((w) => own.has(w) && !safe.has(w)));
};

describe('Review #17 B1 — a card span sharing a line with a withheld chain is withheld, never skipped', () => {
  const CARD = '4111111111111111';
  it.each([
    [
      'Visa 4111 1111 1111 1111\n3) +20 100 123 4567\n4) 0122 765 4321\n5) 0111 222 3334',
      '+20 100 123 4567 0122 765 4321 0111 222 3334',
    ],
    [
      'Card 4111 1111\n1111 1111 tel 0100 123 4567 / 0122 765 4321 / 0111 222 3334',
      '0100 123 4567 0122 765 4321 0111 222 3334',
    ],
    ['4111 1111\n1111 1111 ab 4111 1111 1111 1111 99', ''],
    ['4111 1111 1111 1111 99 ab 4111 1111\n1111 1111', ''],
    ['Ref 4111 1111\n1111 1111 x 5555555555554444 17/08/2026', '17/08/2026'],
  ])('%j', async (t, legit) => {
    const r = san(t);
    expect(r.ambiguousPresent || r.cardPresent).toBe(true);
    expect(leaked(CARD, r.text, legit)).toBe(false);
    const svc = withRetention();
    const body = `Transfer 2026-11-03 2 adults\n${t}`;
    const [e1] = await email(svc, body, 'b1');
    const e2 = await svc.submitText(TH, {
      channel: 'WHATSAPP',
      text: body,
      whatsapp: {
        businessNumber: 'wa:travel-hub-synthetic',
        messageIds: ['m1'],
        chatRef: 'chat1',
        sentAt: NOW,
      },
    });
    for (const e of [e1, e2]) {
      if (!e) throw new Error('no item');
      expect(leaked(CARD, e.layers.source.sanitizedText, `${legit} 2026-11-03 2`)).toBe(false);
      expect(leaked(CARD, e.layers.extracted.unparsed.join('\n'), `${legit} 2026-11-03 2`)).toBe(false);
    }
  });
  it('generated: a wrapped card sharing its first or last line with another numeric chain — 0 card digits kept', () => {
    const r = prng(1701);
    const eg = () => `01${['0', '1', '2', '5'][r(4)] ?? '0'} ${digitsOf(3, r)} ${digitsOf(4, r)}`;
    const neighbours = [
      () => `${eg()} / ${eg()}`,
      () => `${eg()}, ${eg()}, ${eg()}`,
      () => `${digitsOf(4, r)} ${digitsOf(4, r)} ${digitsOf(4, r)} ${digitsOf(4, r)} ${digitsOf(2, r)}`,
      () => `${digitsOf(8, r)} - ${digitsOf(10, r)}`,
      () => `${pan(r, 16)} ${digitsOf(2, r)}`,
    ];
    let bad = 0;
    for (let i = 0; i < 3000; i++) {
      const card = pan(r, 13 + r(7));
      const cuts = [3 + r(4), 8 + r(4)].filter((c) => c < card.length - 1);
      const pieces = [
        card.slice(0, cuts[0]),
        card.slice(cuts[0], cuts[1]),
        card.slice(cuts[1] ?? card.length),
      ].filter(Boolean);
      const nb = neighbours[r(neighbours.length)]?.() ?? '';
      const lines = [...pieces];
      lines[0] = `${['', 'Card: ', 'Visa ', 'Ref ', 'Booking '][r(5)] ?? ''}${lines[0] ?? ''}`;
      if (r(2)) lines[lines.length - 1] += ` ${['tel', 'Order', '/ ref', 'ت'][r(4)] ?? ''} ${nb}`;
      else lines[0] = `${nb} ${['tel', 'Order', '/ ref'][r(3)] ?? ''} ${lines[0] ?? ''}`;
      const out = san(lines.join(r(2) ? '\n' : '\n\n'));
      if (leaked(card, out.text, nb) || !(out.ambiguousPresent || out.cardPresent)) bad++;
    }
    expect(bad).toBe(0);
  });
  it('generated: a card line followed by a numbered contact / date / ID list — 0 card digits kept', () => {
    const r = prng(1741);
    const pad = (v: number) => String(v).padStart(2, '0');
    const items = [
      () => `01${['0', '1', '2', '5'][r(4)] ?? '0'}${r(10)} ${digitsOf(3, r)} ${digitsOf(4, r)}`,
      () => `+20 10${r(10)} ${digitsOf(3, r)} ${digitsOf(4, r)}`,
      () => `${pad(1 + r(28))}/${pad(1 + r(12))}/2026`,
      () => `${1 + r(9)}${digitsOf(9, r)}`,
    ];
    let bad = 0;
    for (let i = 0; i < 3000; i++) {
      const card = pan(r, [13, 15, 16, 16, 19][r(5)] ?? 16);
      const printed = r(2) ? card.replace(/(\d{4})(?=\d)/g, `$1${[' ', '-'][r(2)] ?? ' '}`) : card;
      const kind = r(items.length);
      const marker = [') ', '. ', '- '][r(3)] ?? ') ';
      const k0 = 1 + r(3);
      const list = [0, 1, 2].map((j) => `${k0 + j}${marker}${(j === 0 ? items[1] : items[kind])?.() ?? ''}`);
      const tail = ['', '', ` exp ${pad(1 + r(12))}/2${7 + r(3)}`][r(3)] ?? '';
      const t = `${['Card: ', 'Visa ', 'Credit card ', 'Ref ', ''][r(5)] ?? ''}${printed}${tail}\n${list.join('\n')}`;
      const out = san(t);
      if (leaked(card, out.text, list.join('\n'))) bad++;
    }
    expect(bad).toBe(0);
  });
});

describe('IBAN policy (owner decision on review #17) — a valid IBAN never overrides FC-1', () => {
  // DE95 4111 1111 1111 1111 00 is mod-97 valid and holds a Luhn-valid 16-digit run in its BBAN
  it.each([
    'IBAN: DE95 4111 1111 1111 1111 00',
    'IBAN: DE95411111111111111100',
    'Bank details IBAN DE95 4111 1111 1111 1111 00, BIC XXXXDEXX',
  ])('%j → the whole IBAN withheld, no card digits kept', async (t) => {
    const r = san(t);
    expect(r.ambiguousPresent).toBe(true);
    expect(r.cardPresent).toBe(false);
    expect(r.text).toContain('[NUMBER WITHHELD]');
    expect(r.text).not.toMatch(/DE95/);
    expect(leaked('4111111111111111', r.text)).toBe(false);
    expect((await paste(service(), `${ARR}${t}`)).rejection).toBe('SENSITIVE_NUMERIC_AMBIGUITY');
    const [e] = await email(withRetention(), `${ARR}${t}`, 'iban');
    expect(e?.quarantineReasons.map((q) => q.reason)).toContain('SENSITIVE_REVIEW_REQUIRED');
    expect(leaked('4111111111111111', e?.layers.source.sanitizedText ?? '', ARR)).toBe(false);
  });
  it('an IBAN without a 13–19-digit Luhn run is kept as written', () => {
    for (const t of ['IBAN: GB29 NWBK 6016 1331 9268 19', 'IBAN: NO93 8601 1117 947']) {
      const r = san(t);
      expect(r.text).toBe(t);
      expect(r.ambiguousPresent || r.cardPresent).toBe(false);
    }
  });
});

describe('Review #17 B5 — IBAN-dense 100 000-character input stays under the 1.5 s gate, linear', () => {
  const N = 100000;
  it.each(['NO93 8 6 0 1 1 1 1 7 9 4 7 ', 'DE89 3704 0044 0532 0130 00 ', 'NO93 8601 1117 947 '])(
    '%j on sanitize, paste, edit and reject',
    async (unit) => {
      const raw = unit.repeat(Math.ceil(N / unit.length)).slice(0, N);
      let t = performance.now();
      san(raw);
      expect(performance.now() - t).toBeLessThan(1500);
      t = performance.now();
      await paste(service(), `${ARR}${raw}`);
      expect(performance.now() - t).toBeLessThan(1500);
      const svc = service();
      const e = await paste(svc, `${ARR}Adults: 2`);
      t = performance.now();
      try {
        svc.edit(TH, e.intakeId, 'leadName', raw);
      } catch {
        // refused or accepted — only the time matters here
      }
      expect(performance.now() - t).toBeLessThan(1500);
      t = performance.now();
      try {
        svc.reject(TH, e.intakeId, raw);
      } catch {
        // refused or accepted — only the time matters here
      }
      expect(performance.now() - t).toBeLessThan(1500);
    },
  );
});

describe('Review #17 B6 — every pax count, totals included, comes from the FC-7 parser', () => {
  it.each([
    'Private car for 1-3 persons',
    'Group of 10-12 people',
    'Transfer 2.5 persons',
    'Room for 2 persons each, 3 rooms',
    '2 rooms x 2 persons',
    'max 4 persons per car',
    'Bus capacity 50 passengers',
    'Transfer for 3 people, return for 2 people',
    'up to 6 pax',
    // a sum or a total next to role counts is outside the closed grammar (review #18)
    '2+1 pax',
    'Total 4 pax',
    '2 adults 1 child = 3 pax',
  ])('%j → no total, pax_ambiguous, operator correction required', async (line) => {
    const e = await paste(service(), `${ARR}${line}`);
    expect(e.layers.normalized?.paxTotal ?? null).toBeNull();
    expect(e.validation.warnings).toContain('pax_ambiguous:paxTotal');
    expect(
      e.quarantineReasons.some((q) => q.field === 'pax' && /not stated unambiguously/.test(q.detail)),
    ).toBe(true);
  });
  it.each([
    ['Passengers: 3', { paxTotal: 3 }],
    ['3 أفراد', { paxTotal: 3 }],
    ['Pax: 2 adults, 2 children', { adults: 2, children: 2 }],
  ])('deterministic: %j', async (line, want) => {
    const e = await paste(service(), `${ARR}${line}`);
    expect(e.layers.normalized).toMatchObject(want);
    expect(e.validation.warnings.some((w) => w.startsWith('pax_ambiguous'))).toBe(false);
  });
  it('a sum before a role unit is ambiguous for that role', () => {
    expect(readPax('2+1 adults')).toEqual({ counts: [], ambiguous: ['adults'] });
  });
});

describe('Review #17 B4 residue — legitimate dates and phone tails are never read as a card expiry', () => {
  it.each([
    'IBAN GB52NWBK70654692383356\n1. 053 736 6867\n2) 8 998 790-05-45\n3. +7 915 742-69-58',
    'Arrival 05-09-2026\n8 955 141-10-28, thanks',
    '1. 13-03/2026\n2. 07.11-2026\n3. 21/05.2026',
  ])('%j → never CONFIRMED (withheld and routed instead of a persisted destruction)', async (t) => {
    const r = san(t);
    expect(r.cardPresent).toBe(false);
    expect(r.text).not.toContain('[CARD REDACTED]');
    expect((await paste(service(), `${ARR}${t}`)).rejection).toBe('SENSITIVE_NUMERIC_AMBIGUITY');
  });
  it.each([
    '4111 1111 1111 1111 12/27 123',
    'Booking 3241572959384000 06/26',
    '4111 1111 1111 1111\n12/27',
    'Card: 4111 1111 1111 1111 exp 12/27',
  ])('a card with a written-apart expiry stays CONFIRMED: %j', (t) => {
    expect(san(t).cardPresent).toBe(true);
  });
  it('generated: numbered mixed-separator dates — never CONFIRMED', () => {
    const r = prng(1771);
    const pad = (v: number) => String(v).padStart(2, '0');
    const sep = () => ['/', '.', '-'][r(3)] ?? '/';
    let bad = 0;
    for (let i = 0; i < 3000; i++) {
      const lines = [1, 2, 3].map(
        (k) =>
          `${k}${[') ', '. ', '- '][r(3)] ?? ') '}${pad(1 + r(28))}${sep()}${pad(1 + r(12))}${sep()}2026`,
      );
      if (san(lines.join('\n')).cardPresent) bad++;
    }
    expect(bad).toBe(0);
  });
});
