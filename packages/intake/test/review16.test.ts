// Review #16 B1–B5 under the fail-closed model (DECISIONS.md "Fail-closed card detection" FC-1 … FC-10): no card
// digits are ever stored raw or in part, and legitimate data next to a card is kept unchanged or explicitly withheld —
// never silently altered. B6 (pax) is in pax-fc7.test.ts. Synthetic only; seeded generators.
import { describe, expect, it } from 'vitest';
import { normalizeText, sanitize, type IntakeService } from '../src/index.js';
import { cardHandled } from './fail-closed.js';
import { TH, service } from './setup.js';

const ARR =
  'Booked via: Intui\nOrder ID: SYN-R16-1\nType: Arrival\nDate: 2026-11-03\nTime: 10:20\nFlight: XX123\nFrom: Hurghada Airport\nTo: Hotel Alpha, Hurghada\nLead name: TEST GUEST 916\nAdults: 2\n';
const paste = (svc: IntakeService, t: string) => svc.submitText(TH, { channel: 'PASTE', text: t });

/** Seeded PRNG (mulberry32): the same samples on every run. */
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
/** A Luhn-valid card number of `len` digits (no IIN filter — FC-1). */
const pan = (r: (n: number) => number, len: number) => {
  let s = String(1 + r(9));
  while (s.length < len - 1) s += String(r(10));
  for (let c = 0; c < 10; c++) if (luhnOk(s + c)) return s + c;
  return s + '0';
};
const groups4 = (p: string) => p.replace(/(\d{4})(?=\d)/g, '$1 ');

/** 4-digit windows of a digit string. */
const windows = (d: string) => {
  const w = new Set<string>();
  for (let i = 0; i + 4 <= d.length; i++) w.add(d.slice(i, i + 4));
  return w;
};
/**
 * Card digits stored in part or in full (FC-1, FC-6): a 4-digit window of the card number that appears in the stored
 * text read as digit runs (runs joined across spaces and dashes), and is not also a window of the legitimate data.
 */
function leaked(stored: string, card: string, legit: string): boolean {
  const own = windows(card);
  const safe = windows(legit.replace(/\D/g, ''));
  for (const legitRun of legit.match(/\d+/g) ?? []) for (const w of windows(legitRun)) safe.add(w);
  for (const run of stored.match(/\d[\d \-\t]*\d|\d/g) ?? []) {
    const d = run.replace(/\D/g, '');
    for (const w of windows(d)) if (own.has(w) && !safe.has(w)) return true;
  }
  return false;
}
const san = (t: string) => sanitize(normalizeText(t));
/** A line of legitimate data is kept as written or explicitly withheld — never silently altered (FC-5, FC-6). */
const MARKED = (l: string) => l.includes('[LINE WITHHELD]') || l.includes('[NUMBER WITHHELD]');
/**
 * Output line `n` (original `line`) is unchanged, carries a withheld marker, or was cut back to a prefix of itself by a
 * withheld multi-line number whose marker stands on a later line of the same chain (≤ 4 lines; FC-5: one unit, line
 * breaks kept, the marker on its last line).
 */
const explicit = (line: string, out: readonly string[], n: number) => {
  const o = out[n] ?? '';
  if (o === line || MARKED(o)) return true;
  return line.startsWith(o.trimEnd()) && out.slice(n + 1, n + 4).some(MARKED);
};
const keptOrWithheld = (out: string, line: string) =>
  out.split('\n').some((l) => l === line) ||
  out.split('\n').some((l) => l.includes('[LINE WITHHELD]') || l.includes('[NUMBER WITHHELD]'));

describe('Review #16 B1 — a count word after the card never hides it', () => {
  const words = [
    'room 12',
    'rooms 2',
    'pax 2',
    'people 3',
    'guests: 2',
    'nights 3',
    'adults 2',
    'bags 2',
    'غرف 2',
  ];
  it.each(words.flatMap((w) => [`Card: 4000 3074 1852 9630 741 ${w}`, `4000 3074 1852 9630 741 ${w}`]))(
    '%j',
    async (line) => {
      const r = san(line);
      expect(r.cardPresent || r.ambiguousPresent).toBe(true);
      expect(leaked(r.text, '4000307418529630741', line.replace(/^.*741/, ''))).toBe(false);
      expect(cardHandled(await paste(service(), `${ARR}${line}`))).toBe(true);
    },
  );
  it('card, expiry and code before a count word are all removed', () => {
    const r = san('4000 3074 1852 9630 741 room 12 exp 12/27 cvv 123');
    expect(r.text).not.toMatch(/12\/27|\b123\b/);
    expect(leaked(r.text, '4000307418529630741', 'room 12')).toBe(false);
  });
  it('generated: 13–19-digit cards followed by a count word — 0 stored in full or in part', () => {
    const r = prng(1601);
    let bad = 0;
    for (let i = 0; i < 1500; i++) {
      const p = pan(r, 13 + r(7));
      const w = words[r(words.length)] ?? 'room 12';
      const line = `${r(2) ? 'Card: ' : ''}${groups4(p)} ${w}`;
      const out = san(line);
      if (leaked(out.text, p, w) || !(out.cardPresent || out.ambiguousPresent)) bad++;
    }
    expect(bad).toBe(0);
  });
});

describe('Review #16 B2 — a wrapped card never keeps its tail (no anchor truncation)', () => {
  it('repro', async () => {
    const r = san('Card: 4802910509277\n290312 thanks');
    expect(r.text).not.toContain('290312');
    expect(leaked(r.text, '4802910509277290312', 'thanks')).toBe(false);
    expect(cardHandled(await paste(service(), `${ARR}Card: 4802910509277\n290312 thanks`))).toBe(true);
  });
  it('generated: cards wrapped after a Luhn-valid prefix, text after the rest — 0 stored in full or in part', () => {
    const r = prng(1602);
    let bad = 0;
    let n = 0;
    for (let i = 0; n < 1000 && i < 200000; i++) {
      const len = 15 + r(5);
      const p = pan(r, len);
      const cut = 13 + r(len - 13);
      if (cut >= len || !luhnOk(p.slice(0, 13))) continue;
      n++;
      const tail = [' thanks', ' see you', ', 2 adults', ' arrival 10:20', ' room 12'][r(5)] ?? '';
      const text = `${r(2) ? 'Card: ' : ''}${p.slice(0, cut)}\n${p.slice(cut)}${tail}`;
      const out = san(text);
      if (leaked(out.text, p, tail) || !(out.cardPresent || out.ambiguousPresent)) bad++;
    }
    expect(n).toBeGreaterThan(500);
    expect(bad).toBe(0);
  });
});

describe('Review #16 B3 — a wrapped card whose last line carries other data is never SAFE', () => {
  it('repro', () => {
    const t = '6566\n5149 0\n\n702 0688 171, thank you  06-31';
    const r = san(t);
    expect(r.ambiguousPresent || r.cardPresent).toBe(true);
    expect(leaked(r.text, '65665149070206881710'.slice(0, 19), '06-31')).toBe(false);
  });
  it('generated: wrapped cards followed by a pax count, words + expiry, expiry + code — 0 stored', () => {
    const r = prng(1603);
    let bad = 0;
    for (let i = 0; i < 1500; i++) {
      const p = pan(r, 13 + r(7));
      const a = 2 + r(6);
      const b = a + 2 + r(Math.max(1, p.length - a - 3));
      const parts = [p.slice(0, a), p.slice(a, b), p.slice(b)].filter(Boolean);
      const tail = [', 2 adults', ', thank you  06-31', ' thanks 08/27 123', ' 3 pax', ' room 4'][r(5)] ?? '';
      const text = parts.map((x) => x.replace(/(\d{4})(?=\d)/g, '$1 ')).join(r(2) ? '\n' : '\n\n') + tail;
      const out = san(text);
      if (leaked(out.text, p, tail) || !(out.cardPresent || out.ambiguousPresent)) bad++;
    }
    expect(bad).toBe(0);
  });
});

describe('Review #16 B4 — legitimate data next to a card is kept or explicitly withheld, never altered', () => {
  it.each([
    ['Card: 4724981453358483852\n1- 25.10.2026 arrival', '4724981453358483852', '1- 25.10.2026 arrival'],
    ['Credit card 4439251804850842\n1- 0116 8830845', '4439251804850842', '1- 0116 8830845'],
    ['CC: 375035709274909\n1) 0158 831 6204', '375035709274909', '1) 0158 831 6204'],
  ])('%j', (text, card, legit) => {
    const r = san(text);
    expect(leaked(r.text, card, legit)).toBe(false);
    expect(keptOrWithheld(r.text, legit)).toBe(true);
    expect(r.text).not.toMatch(/\[EXPIRY REDACTED\][.\d]|\] \d{3} \d{4}|\] 8830845/);
  });
  it('generated: a card then numbered dates or phone numbers — 0 card digits stored, 0 silent changes', () => {
    const r = prng(1604);
    let bad = 0;
    for (let i = 0; i < 1500; i++) {
      const p = pan(r, 13 + r(7));
      const lines = Array.from({ length: 1 + r(3) }, (_, k) => {
        const mark = [`${k + 1}- `, `${k + 1}) `, `${k + 1}. `][r(3)] ?? '';
        return r(2)
          ? `${mark}${String(1 + r(28)).padStart(2, '0')}.${String(1 + r(12)).padStart(2, '0')}.2026 arrival`
          : `${mark}01${r(3)}${r(10)} ${100 + r(900)} ${1000 + r(9000)}`;
      });
      const text = `${['Card: ', 'Credit card ', 'CC: ', ''][r(4)] ?? ''}${r(2) ? groups4(p) : p}\n${lines.join('\n')}`;
      const out = san(text);
      const outLines = out.text.split('\n');
      const silent = lines.some((l, k) => !explicit(l, outLines, k + 1));
      if (leaked(out.text, p, lines.join(' ')) || silent || outLines.length !== lines.length + 1) bad++;
    }
    expect(bad).toBe(0);
  });
});

describe('Review #16 B5 — marker-dense 100 000-character input stays under the 1.5 s gate (FC-8)', () => {
  const nl = (n: number, f: (i: number) => string) => {
    let s = '';
    for (let i = 0; s.length < n; i++) s += f(i);
    return s.slice(0, n);
  };
  const rep = (s: string, n: number) => s.repeat(Math.ceil(n / s.length)).slice(0, n);
  const N = 100000;
  it.each([
    ['const 1. 22442', rep('1. 2 2 4 4 2\n', N)],
    ['1. 55555', rep('1. 5 5 5 5 5\n', N)],
    ['1. dotted 22442', rep('1. 2.2.4.4.2\n', N)],
    ['ideographic marker-only x3 + 22442', nl(N, (i) => (i % 4 ? '1.　\n' : '1. 2 2 4 4 2\n'))],
    ['alt 22442 + ideographic marker-only', nl(N, (i) => (i % 2 ? '1.　\n' : '1. 2 2 4 4 2\n'))],
    ['22442 + form-feed marker-only', rep('1. 2 2 4 4 2\n1.\f\n\n', N)],
    ['numbered marker + Luhn singles', nl(N, (i) => `${1 + (i % 9)}. 2 2 4 4 2\n`)],
  ])('%s', async (_name, raw) => {
    let t = performance.now();
    san(`${ARR}${raw}`);
    expect(performance.now() - t).toBeLessThan(1500);
    t = performance.now();
    await paste(service(), `${ARR}${raw}`);
    expect(performance.now() - t).toBeLessThan(1500);
  });
});

describe('fail-closed check — a written date is never read as a card expiry (FC-3)', () => {
  it('repro: numbered IDs then a date — the date is never consumed by a card reading', () => {
    const t = '1. 03154603\n2- 04589440\n3) 17/08/2026\n4- MS 132';
    const r = san(t);
    expect(r.cardPresent).toBe(false);
    const out = r.text.split('\n');
    t.split('\n').forEach((l, k) => expect(explicit(l, out, k)).toBe(true));
  });
  it('generated: numbered lists of mixed IDs, dates, phones and flights — every line kept or explicitly withheld', () => {
    const r = prng(1605);
    const d = (w: number) => Array.from({ length: w }, () => r(10)).join('');
    const pick = () =>
      [
        d(6),
        d(8),
        `MS ${d(3)}`,
        `${String(1 + r(28)).padStart(2, '0')}/${String(1 + r(12)).padStart(2, '0')}/2026`,
        `01${r(3)}${d(1)} ${d(3)} ${d(4)}`,
        `${d(4)} ${d(4)}`,
      ][r(6)] ?? '';
    let bad = 0;
    for (let i = 0; i < 3000; i++) {
      const lines = [1, 2, 3, 4].map((k) => `${k}${['. ', '- ', ') '][r(3)] ?? ''}${pick()}`);
      const s = san(lines.join('\n'));
      const out = s.text.split('\n');
      if (s.cardPresent || lines.some((l, k) => !explicit(l, out, k))) bad++;
    }
    expect(bad).toBe(0);
  });
});
