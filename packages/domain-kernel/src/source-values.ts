/**
 * Parsing of values as written by external sources (exports, partner payloads, pasted text). The single
 * implementation used by migration-kit, connectors and intake — currency-rules.md and timezone-rules.md apply:
 * the original text is kept, a missing currency is never filled in, `$` is never assumed, nothing is rounded.
 */
import { CURRENCY_EXPONENT } from './money.js';

export interface MoneyTextOptions {
  readonly decimalSeparator: '.' | ',';
  readonly thousandsSeparator: ',' | '.' | ' ' | '';
  /** A currency for the whole source, allowed only with the owner's written confirmation. */
  readonly fixedCurrency?: string;
  /** Owner-confirmed symbol table; symbols not listed here are ambiguous. */
  readonly currencySymbols?: Readonly<Record<string, string>>;
}

export interface MoneyText {
  readonly amountMinor: number;
  readonly currency: string;
  readonly originalAmount: string;
  readonly originalCurrency: string;
}

export type MoneyTextIssue =
  'missing_currency' | 'ambiguous_currency' | 'invalid_amount' | 'too_many_decimals';

export type MoneyTextResult =
  | ({ readonly ok: true } & MoneyText)
  | { readonly ok: false; readonly issue: MoneyTextIssue; readonly detail: string };

export function parseMoneyText(
  rawAmount: string,
  rawCurrency: string | undefined,
  opts: MoneyTextOptions,
): MoneyTextResult {
  const originalCurrency = (rawCurrency ?? '').trim();
  let currency: string | undefined;
  if (originalCurrency === '') {
    if (!opts.fixedCurrency)
      return {
        ok: false,
        issue: 'missing_currency',
        detail: 'no currency on the value and none confirmed for the source',
      };
    currency = opts.fixedCurrency;
  } else if (/^[A-Za-z]{3}$/.test(originalCurrency)) {
    currency = originalCurrency.toUpperCase();
  } else {
    currency = opts.currencySymbols?.[originalCurrency];
    if (!currency)
      return {
        ok: false,
        issue: 'ambiguous_currency',
        detail: `currency "${originalCurrency}" is not an ISO code and has no confirmed mapping`,
      };
  }
  const exponent = CURRENCY_EXPONENT[currency];
  if (exponent === undefined)
    return { ok: false, issue: 'ambiguous_currency', detail: `currency ${currency} is not supported` };

  let text = rawAmount.trim();
  if (opts.thousandsSeparator) text = text.split(opts.thousandsSeparator).join('');
  if (opts.decimalSeparator === ',') text = text.replace(',', '.');
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(text);
  if (!m) return { ok: false, issue: 'invalid_amount', detail: 'amount is not a number' };
  const frac = m[3] ?? '';
  if (frac.length > exponent)
    return { ok: false, issue: 'too_many_decimals', detail: `${currency} allows ${exponent} decimals` };
  const minor = BigInt((m[2] ?? '0') + frac.padEnd(exponent, '0')) * (m[1] === '-' ? -1n : 1n);
  if (minor > BigInt(Number.MAX_SAFE_INTEGER) || minor < -BigInt(Number.MAX_SAFE_INTEGER))
    return { ok: false, issue: 'invalid_amount', detail: 'amount out of range' };
  return { ok: true, amountMinor: Number(minor), currency, originalAmount: rawAmount, originalCurrency };
}

/** Local calendar date and wall-clock time of an instant at a place (IANA zone). */
export function localPartsAt(instant: Date, zone: string): { localDate: string; localTime: string } {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
  const p = Object.fromEntries(f.formatToParts(instant).map((x) => [x.type, x.value]));
  return { localDate: `${p['year']}-${p['month']}-${p['day']}`, localTime: `${p['hour']}:${p['minute']}` };
}
