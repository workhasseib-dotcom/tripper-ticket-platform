import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { CURRENCY_EXPONENT, isValidTimeZone, toInstant } from '@travel-os/domain-kernel';
import type { Price, QuarantineReason, ServiceDateTime, Verified } from './types.js';

export type Step<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly reason: QuarantineReason; readonly detail: string };
export const pass = <T>(value: T): Step<T> => ({ ok: true, value });
export const stop = (reason: QuarantineReason, detail: string) => ({ ok: false, reason, detail }) as const;

export const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');
export const hmacHex = (secret: string, message: string) =>
  createHmac('sha256', secret).update(message).digest('hex');

/** HMAC-SHA256 over `${timestamp}.${body}` with a ±5 minute window; any of the active secrets (rotation) may match. */
export function verifyTimestampedHmac(
  signature: string | undefined,
  timestamp: string | undefined,
  body: string,
  secrets: readonly string[],
  now: string,
  windowMs = 5 * 60 * 1000,
): Verified {
  if (!signature || !timestamp || !/^\d+$/.test(timestamp)) return { ok: false, reason: 'malformed' };
  const signedAtMs = Number(timestamp) * 1000;
  if (Math.abs(Date.parse(now) - signedAtMs) > windowMs) return { ok: false, reason: 'outside_time_window' };
  if (secrets.length === 0) return { ok: false, reason: 'unknown_key' };
  const given = Buffer.from(signature, 'hex');
  const okAny = secrets.some((s) => {
    const expected = Buffer.from(hmacHex(s, `${timestamp}.${body}`), 'hex');
    return expected.length === given.length && timingSafeEqual(expected, given);
  });
  return okAny
    ? { ok: true, eventId: null, signedAt: new Date(signedAtMs).toISOString() }
    : { ok: false, reason: 'bad_signature' };
}

function localParts(instant: Date, zone: string): { local_date: string; local_time: string } {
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
  return { local_date: `${p['year']}-${p['month']}-${p['day']}`, local_time: `${p['hour']}:${p['minute']}` };
}

/** Local date/time without a zone, interpreted in the zone of the service place (declared per partner field). */
export function fromLocal(raw: string, placeZone: string | undefined): Step<ServiceDateTime> {
  if (!placeZone || !isValidTimeZone(placeZone))
    return stop('unknown_timezone', 'zone of the service place is unknown');
  const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::\d{2})?$/.exec(raw.trim());
  if (!m) return stop('invalid_time', `not a local date-time: ${raw}`);
  const local_date = m[1] ?? '';
  const local_time = m[2] ?? '';
  try {
    const instant = toInstant({ localDate: local_date, localTime: local_time, tz: placeZone }).toISOString();
    return pass({
      original: raw,
      source_timezone: placeZone,
      local_date,
      local_time,
      timezone: placeZone,
      instant,
    });
  } catch (e) {
    return stop('invalid_time', e instanceof Error ? e.message : 'invalid time');
  }
}

/** A UTC instant (or a value with its own offset) converted into local time at the service place. */
export function fromInstant(
  raw: string,
  declared: 'UTC' | 'OFFSET_IN_VALUE',
  placeZone: string | undefined,
): Step<ServiceDateTime> {
  if (!placeZone || !isValidTimeZone(placeZone))
    return stop('unknown_timezone', 'zone of the service place is unknown');
  const v = raw.trim();
  const valid =
    declared === 'UTC'
      ? /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?Z$/.test(v)
      : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?([+-]\d{2}:\d{2}|Z)$/.test(v);
  const d = new Date(v);
  if (!valid || Number.isNaN(d.getTime())) return stop('invalid_time', `not a ${declared} timestamp: ${raw}`);
  return pass({
    original: raw,
    source_timezone: declared,
    ...localParts(d, placeZone),
    timezone: placeZone,
    instant: d.toISOString(),
  });
}

/** Original amount and currency kept; missing → quarantine; symbols only through an owner-confirmed table. */
export function toPrice(
  rawAmount: string | undefined,
  rawCurrency: string | undefined,
  symbols: Readonly<Record<string, string>> | undefined,
  decimalSeparator: '.' | ',',
  basis: Price['basis'],
): Step<Price | undefined> {
  if (rawAmount === undefined || rawAmount.trim() === '') return pass(undefined);
  const originalCurrency = (rawCurrency ?? '').trim();
  if (!originalCurrency) return stop('missing_currency', 'amount without a currency');
  const currency = /^[A-Za-z]{3}$/.test(originalCurrency)
    ? originalCurrency.toUpperCase()
    : symbols?.[originalCurrency];
  if (!currency)
    return stop(
      'ambiguous_currency',
      `currency "${originalCurrency}" is not an ISO code and has no confirmed mapping`,
    );
  const exponent = CURRENCY_EXPONENT[currency];
  if (exponent === undefined) return stop('ambiguous_currency', `unsupported currency ${currency}`);
  const text = decimalSeparator === ',' ? rawAmount.trim().replace(',', '.') : rawAmount.trim();
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(text);
  if (!m || (m[3] ?? '').length > exponent)
    return stop('invalid_amount', `invalid amount for ${currency}: ${rawAmount}`);
  const minor = Number(BigInt((m[2] ?? '0') + (m[3] ?? '').padEnd(exponent, '0'))) * (m[1] === '-' ? -1 : 1);
  return pass({
    original_amount: rawAmount,
    original_currency: originalCurrency,
    amount_minor: minor,
    currency,
    basis,
  });
}
