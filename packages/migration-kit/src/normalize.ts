import { CURRENCY_EXPONENT, isValidTimeZone, toInstant } from '@travel-os/domain-kernel';
import type {
  MappingConfig,
  MoneyValue,
  NormalizedTime,
  QuarantineReason,
  RejectReason,
  TimezoneSpec,
} from './types.js';

export type Outcome<T> =
  | { readonly ok: true; readonly value: T }
  | {
      readonly ok: false;
      readonly kind: 'quarantine';
      readonly reason: QuarantineReason;
      readonly detail: string;
    }
  | { readonly ok: false; readonly kind: 'reject'; readonly reason: RejectReason; readonly detail: string };

const ok = <T>(value: T): Outcome<T> => ({ ok: true, value });
const quarantine = (reason: QuarantineReason, detail: string) =>
  ({ ok: false, kind: 'quarantine', reason, detail }) as const;
const reject = (reason: RejectReason, detail: string) =>
  ({ ok: false, kind: 'reject', reason, detail }) as const;

/** currency-rules.md: original amount and currency kept; missing → quarantine; `$` never assumed; no rounding. */
export function normalizeMoney(
  rawAmount: string,
  rawCurrency: string | undefined,
  config: MappingConfig,
): Outcome<MoneyValue> {
  const originalCurrency = (rawCurrency ?? '').trim();
  let currency: string | undefined;
  if (originalCurrency === '') {
    if (!config.fixedCurrency)
      return quarantine('missing_currency', 'no currency on the row and none confirmed for the export');
    currency = config.fixedCurrency.code;
  } else if (/^[A-Za-z]{3}$/.test(originalCurrency)) {
    currency = originalCurrency.toUpperCase();
  } else {
    currency = config.currencySymbols?.[originalCurrency];
    if (!currency)
      return quarantine(
        'ambiguous_currency',
        `currency "${originalCurrency}" is not an ISO code and has no confirmed mapping`,
      );
  }
  const exponent = CURRENCY_EXPONENT[currency];
  if (exponent === undefined)
    return quarantine('ambiguous_currency', `currency ${currency} is not supported`);

  let text = rawAmount.trim();
  if (config.thousandsSeparator) text = text.split(config.thousandsSeparator).join('');
  if (config.decimalSeparator === ',') text = text.replace(',', '.');
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(text);
  if (!m) return reject('invalid_amount', 'amount is not a number');
  const frac = m[3] ?? '';
  if (frac.length > exponent) return reject('too_many_decimals', `${currency} allows ${exponent} decimals`);
  const minor = BigInt((m[2] ?? '0') + frac.padEnd(exponent, '0')) * (m[1] === '-' ? -1n : 1n);
  if (minor > BigInt(Number.MAX_SAFE_INTEGER) || minor < -BigInt(Number.MAX_SAFE_INTEGER))
    return reject('invalid_amount', 'amount out of range');
  return ok({ amountMinor: Number(minor), currency, originalAmount: rawAmount, originalCurrency });
}

function parseLocalDate(raw: string, format: MappingConfig['dateFormat']): string | null {
  const v = raw.trim();
  if (format === 'YYYY-MM-DD') return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(v);
  return m ? `${m[3]}-${(m[2] ?? '').padStart(2, '0')}-${(m[1] ?? '').padStart(2, '0')}` : null;
}

function localPartsIn(instant: Date, zone: string): { localDate: string; localTime: string } {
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

function parseInstant(raw: string, spec: TimezoneSpec): Date | null {
  const v = raw.trim();
  if (spec.kind === 'utc') {
    const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2})?)Z?$/.exec(v);
    if (!m) return null;
    const d = new Date(`${m[1]}T${m[2]}Z`);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (spec.kind === 'offset_in_value') {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.test(v)) return null;
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function zoneName(spec: TimezoneSpec): string {
  return spec.kind === 'iana'
    ? spec.zone
    : spec.kind === 'utc'
      ? 'UTC'
      : spec.kind === 'offset_in_value'
        ? 'OFFSET_IN_VALUE'
        : 'UNKNOWN';
}

/**
 * Travel facts (timezone-rules.md §1): local date + local time + the zone of the place. A source that exports
 * instants is converted into the service place's zone; an unknown source zone is quarantined, never assumed.
 */
export function normalizeServiceTime(
  rawDate: string,
  rawTime: string | undefined,
  rawInstant: string | undefined,
  config: MappingConfig,
): Outcome<NormalizedTime> {
  const spec = config.serviceTime;
  if (spec.kind === 'unknown')
    return quarantine('unknown_timezone', 'service time zone of the source is unknown');
  if (spec.kind === 'iana') {
    if (!isValidTimeZone(spec.zone)) return quarantine('unknown_timezone', `invalid zone ${spec.zone}`);
    const localDate = parseLocalDate(rawDate, config.dateFormat);
    const localTime = rawTime?.trim() ? rawTime.trim() : null;
    if (!localDate || (localTime !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(localTime))) {
      return quarantine('invalid_time', 'unparseable service date or time');
    }
    try {
      const instant = toInstant({ localDate, tz: spec.zone, ...(localTime ? { localTime } : {}) });
      const original = [rawDate, rawTime].filter(Boolean).join(' ');
      return ok({
        original,
        sourceTimezone: spec.zone,
        localDate,
        localTime,
        tz: spec.zone,
        instant: instant.toISOString(),
      });
    } catch (e) {
      return quarantine('invalid_time', e instanceof Error ? e.message : 'invalid time');
    }
  }
  const zone = config.serviceZone;
  if (!zone || !isValidTimeZone(zone))
    return quarantine('unknown_timezone', 'the service place zone is unknown');
  const raw = rawInstant ?? '';
  const instant = parseInstant(raw, spec);
  if (!instant) return quarantine('invalid_time', `value is not a ${zoneName(spec)} timestamp`);
  const local = localPartsIn(instant, zone);
  return ok({
    original: raw,
    sourceTimezone: zoneName(spec),
    ...local,
    tz: zone,
    instant: instant.toISOString(),
  });
}

/** Record timestamps (timezone-rules.md §2): stored as instants; unknown zone → quarantine. */
export function normalizeRecordTime(raw: string, spec: TimezoneSpec | undefined): Outcome<NormalizedTime> {
  if (!spec || spec.kind === 'unknown')
    return quarantine('unknown_timezone', 'record timestamp zone is unknown');
  if (spec.kind === 'iana') {
    const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::\d{2})?$/.exec(raw.trim());
    if (!m || !isValidTimeZone(spec.zone)) return quarantine('invalid_time', 'unparseable local timestamp');
    const instant = toInstant({ localDate: m[1] ?? '', localTime: m[2] ?? '', tz: spec.zone });
    return ok({
      original: raw,
      sourceTimezone: spec.zone,
      localDate: m[1] ?? '',
      localTime: m[2] ?? '',
      tz: spec.zone,
      instant: instant.toISOString(),
    });
  }
  const instant = parseInstant(raw, spec);
  if (!instant) return quarantine('invalid_time', `value is not a ${zoneName(spec)} timestamp`);
  const local = localPartsIn(instant, 'UTC');
  return ok({
    original: raw,
    sourceTimezone: zoneName(spec),
    ...local,
    tz: 'UTC',
    instant: instant.toISOString(),
  });
}
