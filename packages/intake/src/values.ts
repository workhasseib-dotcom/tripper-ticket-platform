/** Deterministic value parsers (dates, times, flights, money, places). Pure; no guessing. */
import { CURRENCY_EXPONENT, parseMoneyText } from '@travel-os/domain-kernel';
import type { CatalogPlace, TenantIntakeConfig } from './config.js';
import { findPhrase } from './text.js';
import type { Place } from './types.js';

const MONTHS: Readonly<Record<string, number>> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
  يناير: 1,
  فبراير: 2,
  مارس: 3,
  أبريل: 4,
  ابريل: 4,
  مايو: 5,
  يونيو: 6,
  يوليو: 7,
  أغسطس: 8,
  اغسطس: 8,
  سبتمبر: 9,
  أكتوبر: 10,
  اكتوبر: 10,
  نوفمبر: 11,
  ديسمبر: 12,
};

export type DateResult =
  | { readonly ok: true; readonly date: string }
  | { readonly ok: false; readonly reason: 'ambiguous_day_month' | 'no_year' | 'invalid' };

const pad = (n: number) => String(n).padStart(2, '0');
function calendar(y: number, m: number, d: number): DateResult {
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (y < 1900 || y > 2999 || dt.getUTCMonth() + 1 !== m || dt.getUTCDate() !== d)
    return { ok: false, reason: 'invalid' };
  return { ok: true, date: `${y}-${pad(m)}-${pad(d)}` };
}

/** Numeric dates follow the tenant's owner-confirmed order; without it a day ≤ 12 with a month ≤ 12 is ambiguous. */
export function parseDate(raw: string, order: 'DMY' | 'MDY' | undefined): DateResult {
  const v = raw
    .trim()
    .replace(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?\s+/i, '')
    .replace(/(\d)(st|nd|rd|th)\b/i, '$1');
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v);
  if (m) return calendar(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(v);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    const y = Number(m[3]);
    if (a === b) return calendar(y, a, b);
    if (order === 'DMY' || (order === undefined && a > 12)) return calendar(y, b, a);
    if (order === 'MDY' || (order === undefined && b > 12)) return calendar(y, a, b);
    return { ok: false, reason: 'ambiguous_day_month' };
  }
  if (/^\d{1,2}[/.-]\d{1,2}$/.test(v)) return { ok: false, reason: 'no_year' };
  m = /^(\d{1,2})\s+([\p{L}]{3,9})\.?,?\s+(\d{4})$/u.exec(v);
  if (m) {
    const month = MONTHS[(m[2] ?? '').toLowerCase()];
    return month ? calendar(Number(m[3]), month, Number(m[1])) : { ok: false, reason: 'invalid' };
  }
  m = /^([\p{L}]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})$/u.exec(v);
  if (m) {
    const month = MONTHS[(m[1] ?? '').toLowerCase()];
    return month ? calendar(Number(m[3]), month, Number(m[2])) : { ok: false, reason: 'invalid' };
  }
  if (/^\d{1,2}\s+[\p{L}]{3,9}$/u.test(v) || /^[\p{L}]{3,9}\s+\d{1,2}$/u.test(v))
    return { ok: false, reason: 'no_year' };
  return { ok: false, reason: 'invalid' };
}

const MONTH_ALT = Object.keys(MONTHS)
  .sort((a, b) => b.length - a.length)
  .join('|');

/**
 * Date tokens inside free text (same formats as parseDate). Month-name forms only match real month names; numeric
 * forms never start or end inside another number.
 */
export const DATE_TOKEN = new RegExp(
  `(?:(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\\.?,?\\s+)?(?:(?<![\\d/.-])(?:\\d{4}-\\d{1,2}-\\d{1,2}|\\d{1,2}[/.-]\\d{1,2}(?:[/.-]\\d{4})?)(?![\\d/]|[.-]\\d)|(?<!\\d)\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${MONTH_ALT})\\.?(?:,?\\s+\\d{4})?(?!\\p{L})|(?<!\\p{L})(?:${MONTH_ALT})\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?(?!\\d))`,
  'giu',
);

export function parseTime(raw: string): string | null {
  const v = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  let m = /^(\d{1,2})[:.](\d{2})(?:\s*(am|pm|a\.m\.|p\.m\.|ص|م))?$/.exec(v);
  if (!m) {
    const n = /^(\d{1,2})\s*(am|pm|a\.m\.|p\.m\.)$/.exec(v);
    if (n) m = [n[0], n[1] ?? '', '00', n[2] ?? ''] as unknown as RegExpExecArray;
  }
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2]);
  const suffix = m[3];
  if (suffix) {
    if (h < 1 || h > 12) return null;
    const pm = suffix.startsWith('p') || suffix === 'م';
    if (pm && h !== 12) h += 12;
    if (!pm && h === 12) h = 0;
  }
  if (h > 23 || min > 59) return null;
  return `${pad(h)}:${pad(min)}`;
}

/** Flight designator: two-character airline code (at least one letter) + 1–4 digits (+ optional suffix). */
// Common words that look like airline designators in running text ("flight at 1430", "booking no 4521").
const NOT_AIRLINE = new Set([
  'AT',
  'ON',
  'IS',
  'IN',
  'TO',
  'BY',
  'NO',
  'OF',
  'OR',
  'AN',
  'AS',
  'IT',
  'BE',
  'IF',
  'UP',
  'SO',
  'DO',
  'GO',
  'MY',
  'WE',
  'US',
  'AM',
  'PM',
  'HR',
  'ID',
  'NR',
]);
export function parseFlight(raw: string): string | null {
  const m = /^([A-Z][A-Z0-9]|[0-9][A-Z])\s?-?(\d{1,4}[A-Z]?)$/.exec(raw.trim().toUpperCase());
  if (!m || NOT_AIRLINE.has(m[1] ?? '')) return null;
  return `${m[1]}${m[2]}`;
}

export type MoneyParse =
  | { readonly ok: true; readonly amountMinor: number; readonly currency: string; readonly original: string }
  | { readonly ok: false; readonly reason: 'missing_currency' | 'ambiguous_currency' | 'invalid_amount' };

/**
 * Amount + currency from one value. Separators are decided from the digits, never from a locale guess: with both
 * '.' and ',' the last one is the decimal separator; with one kind, a tail of exactly three digits is a thousands
 * group (no supported currency has three decimals) and one or two digits are decimals.
 */
export function parseMoney(raw: string, config: TenantIntakeConfig, currencyHint?: string): MoneyParse {
  const num = /\d[\d.,]*\d|\d/.exec(raw);
  if (!num) return { ok: false, reason: 'invalid_amount' };
  const before = raw.slice(0, num.index).replace(/[:=]/g, '').trim();
  const after = raw.slice(num.index + num[0].length).trim();
  const curText =
    (after.split(/\s+/)[0] ?? '').replace(/[.,;)]$/, '') || before.split(/\s+/).pop() || currencyHint || '';
  const n = num[0];
  const lastDot = n.lastIndexOf('.');
  const lastComma = n.lastIndexOf(',');
  let decimal: '.' | ',' = '.';
  let thousands: ',' | '.' | '' = '';
  if (lastDot >= 0 && lastComma >= 0) {
    decimal = lastDot > lastComma ? '.' : ',';
    thousands = decimal === '.' ? ',' : '.';
  } else if (lastDot >= 0 || lastComma >= 0) {
    const sep = lastDot >= 0 ? '.' : ',';
    const tail = n.length - Math.max(lastDot, lastComma) - 1;
    if (tail === 3) thousands = sep;
    else decimal = sep;
  }
  const iso = /^[A-Za-z]{3}$/.test(curText) && CURRENCY_EXPONENT[curText.toUpperCase()] !== undefined;
  const r = parseMoneyText(n, iso ? curText : curText || undefined, {
    decimalSeparator: decimal,
    thousandsSeparator: thousands,
    currencySymbols: config.currencySymbols,
  });
  if (!r.ok)
    return {
      ok: false,
      reason: r.issue === 'missing_currency' || r.issue === 'ambiguous_currency' ? r.issue : 'invalid_amount',
    };
  return { ok: true, amountMinor: r.amountMinor, currency: r.currency, original: raw.trim() };
}

function catalogMatch(text: string, places: readonly CatalogPlace[]): CatalogPlace | undefined {
  const upper = text.toUpperCase();
  const airports = places.filter((p) => p.kind === 'AIRPORT');
  for (const p of airports) if (p.code && new RegExp(`(^|[^A-Z])${p.code}([^A-Z]|$)`).test(upper)) return p;
  for (const p of airports) if (p.names.some((n) => findPhrase(text, n) >= 0)) return p;
  // longest city name first (e.g. "sharm el sheikh" before "sharm")
  const cities = places
    .filter((p) => p.kind === 'PLACE')
    .flatMap((p) => p.names.map((n) => ({ p, n })))
    .sort((a, b) => b.n.length - a.n.length);
  return cities.find((c) => findPhrase(text, c.n) >= 0)?.p;
}

export function classifyPlace(text: string, config: TenantIntakeConfig, hint?: 'HOTEL'): Place {
  const t = text.trim();
  const match = catalogMatch(t, config.places);
  const airportWord = /\bairport\b/i.test(t) || t.includes('مطار');
  const hotelWord = /\b(hotel|resort|inn|suites?|lodge)\b/i.test(t) || t.includes('فندق');
  const kind: Place['kind'] =
    match?.kind === 'AIRPORT' || (airportWord && !hotelWord)
      ? 'AIRPORT'
      : hint === 'HOTEL' || hotelWord
        ? 'HOTEL'
        : 'PLACE';
  return {
    text: t,
    kind,
    ...(match?.kind === 'AIRPORT' && match.code ? { code: match.code } : {}),
    ...(match ? { zone: match.zone } : {}),
  };
}
