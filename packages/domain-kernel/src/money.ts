/**
 * Money primitives — contracts/CONVENTIONS.md §7 and finance/posting-rules.v1.md §2.
 * Amounts are integer minor units within ±(2^53 − 1); arithmetic that can exceed that uses bigint.
 */

export type CurrencyCode = string & { readonly __currency: unique symbol };

/** ISO 4217 minor-unit exponents for currencies Travel OS supports (data, extended by migration). */
export const CURRENCY_EXPONENT: Readonly<Record<string, number>> = Object.freeze({
  EUR: 2,
  USD: 2,
  GBP: 2,
  EGP: 2,
  JPY: 0,
});

export const MAX_MINOR = Number.MAX_SAFE_INTEGER;

export class MoneyError extends Error {
  constructor(
    readonly code:
      'non_integer_minor_units' | 'currency_not_allowed' | 'currency_mismatch' | 'overflow' | 'invalid_rate',
    message: string,
  ) {
    super(message);
    this.name = 'MoneyError';
  }
}

export function asCurrency(code: string): CurrencyCode {
  if (!/^[A-Z]{3}$/.test(code) || CURRENCY_EXPONENT[code] === undefined) {
    throw new MoneyError('currency_not_allowed', `unsupported currency ${code}`);
  }
  return code as CurrencyCode;
}

export function exponentOf(currency: CurrencyCode): number {
  const e = CURRENCY_EXPONENT[currency];
  if (e === undefined) throw new MoneyError('currency_not_allowed', `unsupported currency ${currency}`);
  return e;
}

/** Lexical rule for *_minor values (CONVENTIONS §7): a JSON integer literal within ±(2^53 − 1). */
export function isValidMinorLiteral(raw: string): boolean {
  if (!/^-?(0|[1-9][0-9]*)$/.test(raw)) return false;
  return Number.isSafeInteger(Number(raw));
}

export class UnsafeJsonError extends Error {
  readonly code = 'malformed_request';
  constructor(message: string) {
    super(message);
    this.name = 'UnsafeJsonError';
  }
}

/**
 * JSON.parse for request bodies: refuses non-integer literals in any property named `*_minor` (e.g. `12.0`,
 * `1e3`, `"123"`) using the source text of the literal — a plain parser would accept `12.0` as 12 — and refuses
 * prototype-pollution keys (`__proto__`, `constructor.prototype`), however they are escaped.
 */
export function parseJsonStrictMoney(text: string): unknown {
  return JSON.parse(text, function (
    this: unknown,
    key: string,
    value: unknown,
    context?: { source?: string },
  ) {
    if (
      key === '__proto__' ||
      (key === 'constructor' && typeof value === 'object' && value !== null && 'prototype' in value)
    ) {
      throw new UnsafeJsonError(`forbidden key ${key}`);
    }
    if (key.endsWith('_minor')) {
      const source = context?.source;
      if (source === undefined || !isValidMinorLiteral(source)) {
        throw new MoneyError('non_integer_minor_units', `${key} must be an integer number of minor units`);
      }
    }
    return value;
  } as (key: string, value: unknown) => unknown);
}

export interface Money {
  readonly amountMinor: number;
  readonly currency: CurrencyCode;
}

export function money(amountMinor: number, currency: string): Money {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new MoneyError('non_integer_minor_units', 'amount must be a safe integer of minor units');
  }
  return Object.freeze({ amountMinor, currency: asCurrency(currency) });
}

function checked(value: bigint): number {
  if (value > BigInt(MAX_MINOR) || value < -BigInt(MAX_MINOR))
    throw new MoneyError('overflow', 'amount out of range');
  return Number(value);
}

export function add(a: Money, b: Money): Money {
  if (a.currency !== b.currency) throw new MoneyError('currency_mismatch', `${a.currency} ≠ ${b.currency}`);
  return money(checked(BigInt(a.amountMinor) + BigInt(b.amountMinor)), a.currency);
}

export function subtract(a: Money, b: Money): Money {
  if (a.currency !== b.currency) throw new MoneyError('currency_mismatch', `${a.currency} ≠ ${b.currency}`);
  return money(checked(BigInt(a.amountMinor) - BigInt(b.amountMinor)), a.currency);
}

/** Integer division rounded half away from zero (posting-rules §2.2). */
export function divideHalfAwayFromZero(numerator: bigint, denominator: bigint): bigint {
  if (denominator === 0n) throw new MoneyError('invalid_rate', 'division by zero');
  const negative = numerator < 0n !== denominator < 0n;
  const n = numerator < 0n ? -numerator : numerator;
  const d = denominator < 0n ? -denominator : denominator;
  let q = n / d;
  if ((n % d) * 2n >= d) q += 1n;
  return negative ? -q : q;
}

/** Parses a decimal rate string (numeric(20,10)) into an exact fraction. */
export function parseRate(rate: string): { numerator: bigint; denominator: bigint } {
  const m = /^([0-9]{1,10})(?:\.([0-9]{1,10}))?$/.exec(rate);
  if (!m) throw new MoneyError('invalid_rate', `invalid rate ${rate}`);
  const frac = m[2] ?? '';
  const numerator = BigInt((m[1] ?? '0') + frac);
  if (numerator === 0n) throw new MoneyError('invalid_rate', 'rate must be positive');
  return { numerator, denominator: 10n ** BigInt(frac.length) };
}

/**
 * convert(x) = round(x × r × 10^(e_t − e_s)) — posting-rules §2.2. `rate` = units of `to` per unit of `from`.
 */
export function convert(amount: Money, rate: string, to: string): Money {
  const target = asCurrency(to);
  const { numerator, denominator } = parseRate(rate);
  const shift = exponentOf(target) - exponentOf(amount.currency);
  let num = BigInt(amount.amountMinor) * numerator;
  let den = denominator;
  if (shift >= 0) num *= 10n ** BigInt(shift);
  else den *= 10n ** BigInt(-shift);
  return money(checked(divideHalfAwayFromZero(num, den)), target);
}

/**
 * Largest-remainder allocation of a non-negative total over non-negative integer weights (posting-rules §2.3).
 * Ties go to the earlier index; the result always sums exactly to the total.
 */
export function allocate(total: number, weights: readonly number[]): number[] {
  if (!Number.isSafeInteger(total) || total < 0)
    throw new MoneyError('non_integer_minor_units', 'total must be a non-negative integer');
  if (weights.length === 0) throw new MoneyError('invalid_rate', 'no weights');
  if (weights.some((w) => !Number.isSafeInteger(w) || w < 0))
    throw new MoneyError('invalid_rate', 'weights must be non-negative integers');
  const sum = weights.reduce((a, b) => a + BigInt(b), 0n);
  if (sum === 0n) throw new MoneyError('invalid_rate', 'weights must not all be zero');
  const t = BigInt(total);
  const shares = weights.map((w) => (t * BigInt(w)) / sum);
  const remainders = weights.map((w, i) => ({ i, r: (t * BigInt(w)) % sum }));
  let left = t - shares.reduce((a, b) => a + b, 0n);
  remainders.sort((a, b) => (a.r === b.r ? a.i - b.i : a.r > b.r ? -1 : 1));
  for (const { i } of remainders) {
    if (left === 0n) break;
    shares[i] = (shares[i] ?? 0n) + 1n;
    left -= 1n;
  }
  return shares.map(Number);
}
