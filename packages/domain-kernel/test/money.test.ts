import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  MoneyError,
  UnsafeJsonError,
  add,
  allocate,
  convert,
  divideHalfAwayFromZero,
  isValidMinorLiteral,
  money,
  parseJsonStrictMoney,
  subtract,
} from '../src/index.js';

interface LexicalCase {
  raw: string;
  valid: boolean;
}

const vectors = JSON.parse(
  readFileSync(new URL('../../../docs/contracts/tools/vectors/money-lexical.json', import.meta.url), 'utf8'),
) as { cases: LexicalCase[] };

describe('money lexical rule (contracts vectors/money-lexical.json)', () => {
  it.each(vectors.cases)('literal $raw → valid=$valid', ({ raw, valid }) => {
    expect(isValidMinorLiteral(raw)).toBe(valid);
    const parse = () => parseJsonStrictMoney(`{"amount_minor": ${raw}}`);
    if (valid) expect(parse()).toEqual({ amount_minor: Number(raw) });
    else expect(parse).toThrow();
  });

  it('applies to nested *_minor fields and leaves other fields alone', () => {
    expect(parseJsonStrictMoney('{"lines":[{"price_minor":100,"rate":"1.5","weight":2.5}]}')).toEqual({
      lines: [{ price_minor: 100, rate: '1.5', weight: 2.5 }],
    });
    expect(() => parseJsonStrictMoney('{"lines":[{"price_minor":100.0}]}')).toThrow(MoneyError);
    expect(() => parseJsonStrictMoney('{"price_minor":{"v":1}}')).toThrow(MoneyError);
  });

  it('refuses prototype-pollution keys, including escaped ones', () => {
    expect(() => parseJsonStrictMoney('{"__proto__":{"admin":true}}')).toThrow(UnsafeJsonError);
    expect(() => parseJsonStrictMoney('{"a":{"\\u005f_proto__":{}}}')).toThrow(UnsafeJsonError);
    expect(() => parseJsonStrictMoney('{"constructor":{"prototype":{"admin":true}}}')).toThrow(
      UnsafeJsonError,
    );
    expect(parseJsonStrictMoney('{"constructor":"x"}')).toEqual({ constructor: 'x' });
  });
});

describe('arithmetic', () => {
  it('adds and subtracts in one currency only', () => {
    expect(add(money(150, 'EUR'), money(250, 'EUR')).amountMinor).toBe(400);
    expect(subtract(money(150, 'EUR'), money(250, 'EUR')).amountMinor).toBe(-100);
    expect(() => add(money(1, 'EUR'), money(1, 'USD'))).toThrow(/≠/);
  });

  it('refuses fractions, unsafe integers, unknown currencies and overflow', () => {
    expect(() => money(1.5, 'EUR')).toThrow(MoneyError);
    expect(() => money(Number.MAX_SAFE_INTEGER + 1, 'EUR')).toThrow(MoneyError);
    expect(() => money(1, 'eur')).toThrow(MoneyError);
    expect(() => money(1, 'XXX')).toThrow(MoneyError);
    expect(() => add(money(Number.MAX_SAFE_INTEGER, 'EUR'), money(1, 'EUR'))).toThrow(/out of range/);
  });
});

describe('rounding and conversion (posting-rules §2.2)', () => {
  it('rounds half away from zero', () => {
    expect(divideHalfAwayFromZero(5n, 2n)).toBe(3n);
    expect(divideHalfAwayFromZero(-5n, 2n)).toBe(-3n);
    expect(divideHalfAwayFromZero(4n, 3n)).toBe(1n);
    expect(divideHalfAwayFromZero(-4n, 3n)).toBe(-1n);
    expect(divideHalfAwayFromZero(5n, -2n)).toBe(-3n);
  });

  it('converts with exponent shift and exact decimal rates', () => {
    expect(convert(money(10000, 'EUR'), '53.0000000000', 'EGP').amountMinor).toBe(530000);
    expect(convert(money(1, 'EUR'), '0.5', 'USD').amountMinor).toBe(1); // 0.5 → 1
    expect(convert(money(-1, 'EUR'), '0.5', 'USD').amountMinor).toBe(-1); // −0.5 → −1
    expect(convert(money(10000, 'USD'), '150.25', 'JPY').amountMinor).toBe(15025); // 100.00 USD → 15025 JPY
    expect(convert(money(15025, 'JPY'), '0.0066555740', 'USD').amountMinor).toBe(10000);
  });

  it('refuses invalid rates', () => {
    for (const r of ['0', '-1', '1e3', '1.', 'abc', '1.12345678901']) {
      expect(() => convert(money(1, 'EUR'), r, 'USD')).toThrow(MoneyError);
    }
  });
});

describe('allocation (posting-rules §2.3)', () => {
  it('sums exactly and gives ties to the earlier index', () => {
    expect(allocate(100, [1, 1, 1])).toEqual([34, 33, 33]);
    expect(allocate(10000, [3, 3, 4])).toEqual([3000, 3000, 4000]);
    expect(allocate(1, [1, 1])).toEqual([1, 0]);
    expect(allocate(0, [5, 7])).toEqual([0, 0]);
    expect(allocate(7, [0, 2, 1])).toEqual([0, 5, 2]);
  });

  it('is exact for large totals', () => {
    const shares = allocate(Number.MAX_SAFE_INTEGER, [1, 2, 3, 4, 5, 6, 7]);
    expect(shares.reduce((a, b) => a + BigInt(b), 0n)).toBe(BigInt(Number.MAX_SAFE_INTEGER));
  });

  it('refuses invalid inputs', () => {
    expect(() => allocate(-1, [1])).toThrow(MoneyError);
    expect(() => allocate(1, [])).toThrow(MoneyError);
    expect(() => allocate(1, [0, 0])).toThrow(MoneyError);
    expect(() => allocate(1, [0.5])).toThrow(MoneyError);
  });
});
