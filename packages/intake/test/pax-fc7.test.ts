// FC-7 (DECISIONS.md "Fail-closed card detection"): pax counts are deterministic or absent. Review #16 B6 and the
// pax notations of Reviews #7–#15. Synthetic only.
import { describe, expect, it } from 'vitest';
import { followUpQuestions, readPax, type IntakeService } from '../src/index.js';
import { TH, service } from './setup.js';

const BASE =
  'Booked via: Intui\nOrder ID: SYN-PX7-1\nType: Arrival\nDate: 2026-11-03\nTime: 10:20\nFlight: XX123\nFrom: Hurghada Airport\nTo: Hotel Alpha, Hurghada\nLead name: TEST GUEST 970\n';
const paste = (svc: IntakeService, t: string) => svc.submitText(TH, { channel: 'PASTE', text: t });
const pax = (e: Awaited<ReturnType<typeof paste>>) => {
  const n = e.layers.normalized;
  return { adults: n?.adults ?? null, children: n?.children ?? null, infants: n?.infants ?? null };
};

describe('FC-7 — Review #16 B6: mixed label notation is read deterministically', () => {
  it.each([
    ['Adults: 3 children 1', { adults: 3, children: 1, infants: null }],
    ['Children: 1 adults 3', { adults: 3, children: 1, infants: null }],
    ['Infants: 1 adults 2', { adults: 2, children: null, infants: 1 }],
    ['Child: 1 adult 2', { adults: 2, children: 1, infants: null }],
    ['Children: 2 Adults 1', { adults: 1, children: 2, infants: null }],
  ])('%j', async (line, want) => {
    const e = await paste(service(), `${BASE}${line}`);
    expect(pax(e)).toEqual(want);
    expect(e.validation.warnings.some((w) => w.startsWith('pax_ambiguous'))).toBe(false);
  });
});

describe('FC-7 — no deterministic reading: no count, pax_ambiguous, operator correction required', () => {
  it.each([
    ['Room 1: 2 adults; Room 2: 1 adult 1 child', ['adults', 'children']],
    ['Room 1: 2 adults\nRoom 2: 2 adults', ['adults']],
    ['2 adults each', ['adults']],
    ['Adults: 2 1 infant', ['adults', 'infants']],
    ['adults 2 children', ['adults', 'children']],
    ['ADT 2 1 CHD', ['adults', 'children']],
    ['2 adults; 3 adults', ['adults']],
    ['Adults: 2\n3 adults', ['adults']],
    ['2 adults 2 adults', ['adults']],
  ])('%j', async (line, roles) => {
    const e = await paste(service(), `${BASE}${line}`);
    const n = e.layers.normalized;
    for (const r of roles) {
      expect(n?.[r as 'adults']).toBeNull();
      expect(e.validation.warnings).toContain(`pax_ambiguous:${r}`);
    }
    expect(
      e.quarantineReasons.some((q) => q.field === 'pax' && /not stated unambiguously/.test(q.detail)),
    ).toBe(true);
  });
  it('an operator correction resolves the ambiguity for that role', async () => {
    const svc = service();
    const e = await paste(svc, `${BASE}adults 2 children`);
    svc.edit(TH, e.intakeId, 'adults', 2);
    const after = svc.edit(TH, e.intakeId, 'children', 0);
    expect(after.quarantineReasons.some((q) => /not stated unambiguously/.test(q.detail))).toBe(false);
    expect(after.layers.normalized).toMatchObject({ adults: 2, children: 0 });
  });
  it('the follow-up asks for the split', async () => {
    const svc = service();
    const e = await paste(svc, `${BASE}adults 2 children`);
    expect(followUpQuestions(e, 'en')).toContain(
      'Of the passengers, how many are adults, children and infants?',
    );
  });
});

describe('FC-7 — deterministic notations keep working', () => {
  it.each([
    ['Adults: 2\nChildren: 1', { adults: 2, children: 1, infants: null }],
    ['2 adults 1 child', { adults: 2, children: 1, infants: null }],
    ['2 ADT 1 CHD 1 INF', { adults: 2, children: 1, infants: 1 }],
    ['ADT 2 CHD 1', { adults: 2, children: 1, infants: null }],
    ['ADT-2 CHD-1', { adults: 2, children: 1, infants: null }],
    ['Adults = 2, Children = 1', { adults: 2, children: 1, infants: null }],
    ['Pax: 2 adults, 2 children', { adults: 2, children: 2, infants: null }],
    ['٢ بالغين و ١ طفل', { adults: 2, children: 1, infants: null }],
    ['2 adults and 1 child aged 5', { adults: 2, children: 1, infants: null }],
    ['2 adults, 1 child (5 years)', { adults: 2, children: 1, infants: null }],
    ['2 adults + 1 child', { adults: 2, children: 1, infants: null }],
    ['Adults: 2\n2 adults', { adults: 2, children: null, infants: null }],
    ['2 adults, please provide 1 child seat and 1 baby seat', { adults: 2, children: null, infants: null }],
    ['Pickup from room 214, 2 adults', { adults: 2, children: null, infants: null }],
    ['Arrival at 10:20, 2 adults', { adults: 2, children: null, infants: null }],
  ])('%j', async (line, want) => {
    const e = await paste(service(), `${BASE}${line}`);
    expect(pax(e)).toEqual(want);
    expect(e.validation.warnings.some((w) => w.startsWith('pax_ambiguous'))).toBe(false);
  });
});

describe('FC-7 — readPax unit cases', () => {
  it('numbers that are not pax numbers are ignored: ages, times, dates, codes, ranges, sums', () => {
    for (const line of [
      'Child 5 years',
      'aged 5 child',
      'flight XX123 at 10:20',
      'on 2026-11-03',
      '1 child seat',
      'كرسي اطفال 1',
    ])
      expect(readPax(line)).toEqual({ counts: [], ambiguous: [] });
  });
  it("a range, decimal or sum next to a role is that role's ambiguity, never a count (review #17)", () => {
    expect(readPax('2-3 adults')).toEqual({ counts: [], ambiguous: ['adults'] });
    expect(readPax('2+1 adults')).toEqual({ counts: [], ambiguous: ['adults'] });
    expect(readPax('Private car for 1-3 persons')).toEqual({ counts: [], ambiguous: ['paxTotal'] });
    expect(readPax('Transfer 2.5 persons')).toEqual({ counts: [], ambiguous: ['paxTotal'] });
  });
  it('a total word binds a count only through a separator; a leading-zero number is an identifier', () => {
    expect(readPax('Transfer for TEST GUEST 018')).toEqual({ counts: [], ambiguous: [] });
    expect(readPax('Guests: 4').counts).toEqual([{ role: 'paxTotal', value: 4, start: 0, end: 9 }]);
  });
  it('a pax number is never paired across a segment boundary', () => {
    expect(readPax('adults, 2 children').counts).toEqual([{ role: 'children', value: 2, start: 8, end: 18 }]);
  });
  it('is linear on long lines', () => {
    for (const line of [
      `${'2 adults '.repeat(10000)}`,
      `${'Room '.repeat(20000)}2 adults`,
      `adults${' '.repeat(100000)}2`,
      `${'1:'.repeat(50000)}`,
    ]) {
      const t = performance.now();
      readPax(line);
      expect(performance.now() - t).toBeLessThan(500);
    }
  });
});
