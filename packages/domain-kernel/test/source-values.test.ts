import { describe, expect, it } from 'vitest';
import { localPartsAt, parseMoneyText } from '../src/index.js';

const dot = { decimalSeparator: '.', thousandsSeparator: ',' } as const;

describe('parseMoneyText', () => {
  it('keeps the original text and converts to minor units without rounding', () => {
    expect(parseMoneyText('1,234.50', 'eur', dot)).toEqual({
      ok: true,
      amountMinor: 123450,
      currency: 'EUR',
      originalAmount: '1,234.50',
      originalCurrency: 'eur',
    });
    expect(parseMoneyText('45,5', 'EUR', { decimalSeparator: ',', thousandsSeparator: '' })).toMatchObject({
      amountMinor: 4550,
    });
    expect(parseMoneyText('1.005', 'EUR', dot)).toMatchObject({ ok: false, issue: 'too_many_decimals' });
  });

  it('never fills in or guesses a currency', () => {
    expect(parseMoneyText('10', undefined, dot)).toMatchObject({ ok: false, issue: 'missing_currency' });
    expect(parseMoneyText('10', '$', dot)).toMatchObject({ ok: false, issue: 'ambiguous_currency' });
    expect(parseMoneyText('10', '$', { ...dot, currencySymbols: { $: 'USD' } })).toMatchObject({
      currency: 'USD',
    });
    expect(parseMoneyText('10', '', { ...dot, fixedCurrency: 'EGP' })).toMatchObject({ currency: 'EGP' });
    expect(parseMoneyText('10', 'XYZ', dot)).toMatchObject({ ok: false, issue: 'ambiguous_currency' });
  });

  it('rejects non-numbers and out-of-range amounts', () => {
    expect(parseMoneyText('abc', 'EUR', dot)).toMatchObject({ ok: false, issue: 'invalid_amount' });
    expect(parseMoneyText('99999999999999999', 'EUR', dot)).toMatchObject({
      ok: false,
      issue: 'invalid_amount',
    });
  });
});

describe('localPartsAt', () => {
  it('gives the wall-clock time at the place', () => {
    expect(localPartsAt(new Date('2026-11-03T08:20:00Z'), 'Africa/Cairo')).toEqual({
      localDate: '2026-11-03',
      localTime: '10:20',
    });
  });
});
