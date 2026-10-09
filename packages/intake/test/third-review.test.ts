// Regression tests for the third independent review (BLOCK). Synthetic only; invented / public test values.
import { describe, expect, it } from 'vitest';
import type { IntakeEnvelope } from '../src/index.js';
import { NOW, TH, service } from './setup.js';

const reasons = (e: IntakeEnvelope) => e.quarantineReasons.map((q) => q.reason);
const text = (svc: ReturnType<typeof service>, t: string) =>
  svc.submitText(TH, { channel: 'PASTE', text: t });
const ORDER = (ref: string, extra = '') =>
  `Booked via: Intui\nOrder ID: ${ref}\nType: Arrival\nDate: 2026-11-03\nTime: 10:20\nFlight: XX123\nFrom: Hurghada Airport\nTo: Hotel Alpha, Hurghada\nLead name: TEST GUEST 600\nAdults: 2\n${extra}`;

describe('finding 1: passport tables and unmarked lists under a passport label', () => {
  it.each([
    [
      'pipe table',
      'Name | Passport\nTEST A | A1234567\nTEST B | B7654321\nTEST C | C1112223',
      ['A1234567', 'B7654321', 'C1112223'],
    ],
    ['tab table', 'Name\tPassport\nTEST A\tA1234567\nTEST B\tB7654321', ['A1234567', 'B7654321']],
    ['unmarked list', 'Passports:\nTEST A A1234567\nTEST B B7654321', ['A1234567', 'B7654321']],
    ['trailing letter', 'Passport A1234567B', ['A1234567B', '1234567']],
    ['combined ID field', 'ID/Passport: 29001011234567', ['29001011234567']],
  ])('%s', async (_n, block, secrets) => {
    for (const channel of ['PASTE', 'WHATSAPP'] as const) {
      const svc = service();
      const e = await svc.submitText(TH, {
        channel,
        text: ORDER(`SYN-T1-${channel}`, block),
        ...(channel === 'WHATSAPP'
          ? {
              whatsapp: {
                businessNumber: 'wa:travel-hub-synthetic',
                messageIds: ['t1'],
                chatRef: 'c',
                sentAt: NOW,
              },
            }
          : {}),
      });
      const all = JSON.stringify(e);
      for (const v of secrets) expect(all, `${channel}: ${v}`).not.toContain(v);
    }
  });
  it('the passenger rows end the scope: booking lines after them keep their data', async () => {
    const e = await text(
      service(),
      'Booked via: Intui\nOrder ID: SYN-T1-2\nPassports:\nTEST A A1234567\nArrival on 2026-11-03 at 10:20 flight XX123 from Hurghada Airport to Hotel Alpha Hurghada\nLead name: TEST A\nAdults: 1',
    );
    expect(JSON.stringify(e)).not.toContain('A1234567');
    expect(e.layers.normalized?.legs[0]).toMatchObject({
      localDate: '2026-11-03',
      localTime: '10:20',
      flight: 'XX123',
    });
  });
  it('card security code and expiry are never kept', async () => {
    const e = await text(service(), ORDER('SYN-T1-3', 'Card: 4111 1111 1111 1111 exp 12/27 CVV 123'));
    const stored = e.layers.source.sanitizedText;
    expect(stored).not.toMatch(/4111|12\/27|CVV 123/);
    expect(stored).toContain('CVV [CVV REDACTED]');
    expect(reasons(e)).toContain('PII_POLICY_VIOLATION');
  });
});

describe('finding 2: seat requests are not passengers', () => {
  it('"1 child seat and 1 baby seat" leaves children/infants unset', async () => {
    const e = await text(service(), ORDER('SYN-T2-1', 'Please provide 1 child seat and 1 baby seat'));
    expect(e.layers.normalized).toMatchObject({ adults: 2, children: null, infants: null });
  });
});

describe('finding 3: deposits, commissions and tips are not the price', () => {
  it.each([
    ['Deposit paid: 20 EUR'],
    ['Commission: 5 EUR'],
    ['Tip for driver 5 EUR'],
    ['Deposit amount: 20 EUR'],
  ])('%s', async (line) => {
    const e = await text(service(), ORDER('SYN-T3-1', line));
    expect(e.layers.normalized?.price).toBeNull();
    expect(e.validation.warnings.some((w) => w.startsWith('amount_not_price:'))).toBe(true);
  });
  it('the real total is still read next to a deposit line', async () => {
    const e = await text(service(), ORDER('SYN-T3-2', 'Deposit paid: 20 EUR\nTotal: 90 EUR'));
    expect(e.layers.normalized?.price).toMatchObject({ amountMinor: 9000, currency: 'EUR' });
  });
});

describe('finding 4: duplicate signals never depend on arrival order or reference spelling', () => {
  const WA =
    'Arrival on 2026-11-03 at 10:20 flight XX123 from Hurghada Airport to Hotel Alpha Hurghada\nName: TEST GUEST 601\n2 adults';
  const wa = (svc: ReturnType<typeof service>, id: string) =>
    svc.submitText(TH, {
      channel: 'WHATSAPP',
      text: WA,
      whatsapp: { businessNumber: 'wa:travel-hub-synthetic', messageIds: [id], chatRef: 'c', sentAt: NOW },
    });
  const INTUI = `Booked via: Intui\nOrder ID: SYN-I-77\n${WA}`;
  it('reference-less first, referenced second — and the reverse — are both flagged', async () => {
    const a = service();
    await wa(a, 'm1');
    expect(reasons(await text(a, INTUI))).toContain('POTENTIAL_DUPLICATE');
    const b = service();
    await text(b, INTUI);
    expect(reasons(await wa(b, 'm2'))).toContain('POTENTIAL_DUPLICATE');
  });
  it('a confirmed reference written in another case/spacing is the same identity', async () => {
    const svc = service();
    const first = await text(svc, ORDER('SYN-I-1'));
    svc.confirm(TH, first.intakeId);
    const again = await text(svc, `Resent\n${ORDER(' syn-i-1 ')}`);
    expect(again.status).toBe('DUPLICATE');
  });
  it('same guest, flight, date and route under two different references → signal', async () => {
    const svc = service();
    await text(svc, `Booked via: Intui\nOrder ID: SYN-I-80\n${WA}`);
    expect(reasons(await text(svc, `Booked via: Intui\nOrder ID: SYN-I-81\n${WA}`))).toContain(
      'POTENTIAL_DUPLICATE',
    );
  });
});
