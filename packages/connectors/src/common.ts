import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { isValidTimeZone, localPartsAt, parseMoneyText, toInstant } from '@travel-os/domain-kernel';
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
  const local = localPartsAt(d, placeZone);
  return pass({
    original: raw,
    source_timezone: declared,
    local_date: local.localDate,
    local_time: local.localTime,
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
  const m = parseMoneyText(rawAmount, rawCurrency, {
    decimalSeparator,
    thousandsSeparator: '',
    ...(symbols ? { currencySymbols: symbols } : {}),
  });
  if (!m.ok)
    return stop(
      m.issue === 'too_many_decimals' ? 'invalid_amount' : m.issue,
      m.issue === 'missing_currency' ? 'amount without a currency' : m.detail,
    );
  return pass({
    original_amount: m.originalAmount,
    original_currency: m.originalCurrency,
    amount_minor: m.amountMinor,
    currency: m.currency,
    basis,
  });
}
