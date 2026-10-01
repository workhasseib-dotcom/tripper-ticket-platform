/**
 * Travel facts are local (ADR-0020): a local date/time plus an IANA zone is authoritative; the instant is
 * derived and recomputed when tzdata changes (Egypt changed DST rules at short notice).
 */
export interface TravelTime {
  readonly localDate: string; // YYYY-MM-DD
  readonly localTime?: string; // HH:MM
  readonly tz: string; // IANA zone
}

export class TravelTimeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TravelTimeError';
  }
}

export function isValidTimeZone(tz: string): boolean {
  if (!/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){0,2}$/.test(tz)) return false;
  try {
    // Intl accepts any letter case ('africa/cairo'); only the exact IANA spelling is stored. Links that ICU
    // renames (Asia/Kolkata → Asia/Calcutta) are valid IANA names and stay accepted.
    const resolved = new Intl.DateTimeFormat('en-US', { timeZone: tz }).resolvedOptions().timeZone;
    return resolved === tz || resolved.toLowerCase() !== tz.toLowerCase();
  } catch {
    return false;
  }
}

function parts(localDate: string, localTime: string): number[] {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(localDate);
  const t = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(localTime);
  if (!d || !t) throw new TravelTimeError('invalid local date or time');
  const out = [Number(d[1]), Number(d[2]), Number(d[3]), Number(t[1]), Number(t[2])];
  // Travel dates are modern; also avoids Date.UTC mapping years 0–99 to 1900–1999.
  if ((out[0] ?? 0) < 1900 || (out[0] ?? 0) > 2999) throw new TravelTimeError('year out of range');
  const check = new Date(Date.UTC(out[0] ?? 0, (out[1] ?? 1) - 1, out[2] ?? 1));
  if (check.getUTCMonth() + 1 !== out[1] || check.getUTCDate() !== out[2])
    throw new TravelTimeError('invalid calendar date');
  return out;
}

const DAY_MS = 86_400_000;

/** Offset (ms) of `tz` at a given UTC instant. */
function offsetAt(utcMs: number, tz: string): number {
  const f = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const p = Object.fromEntries(f.formatToParts(new Date(utcMs)).map((x) => [x.type, x.value]));
  const asUtc = Date.UTC(
    Number(p['year']),
    Number(p['month']) - 1,
    Number(p['day']),
    Number(p['hour']),
    Number(p['minute']),
    Number(p['second']),
  );
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

/**
 * Derived instant for a travel time. A local time that does not exist (spring-forward gap) resolves to the
 * instant after the gap; an ambiguous one (fall-back) resolves to the earlier instant.
 */
export function toInstant(t: TravelTime): Date {
  if (!isValidTimeZone(t.tz)) throw new TravelTimeError(`unknown time zone ${t.tz}`);
  const [y, mo, d, h, mi] = parts(t.localDate, t.localTime ?? '00:00');
  const naive = Date.UTC(y ?? 0, (mo ?? 1) - 1, d ?? 1, h ?? 0, mi ?? 0);
  // Offsets in force a day before, at, and a day after the wall-clock reading cover any single transition.
  const before = offsetAt(naive - DAY_MS, t.tz);
  const offsets = new Set([before, offsetAt(naive, t.tz), offsetAt(naive + DAY_MS, t.tz)]);
  const candidates = [...offsets]
    .map((o) => naive - o)
    .filter((c) => c + offsetAt(c, t.tz) === naive)
    .sort((a, b) => a - b);
  // Ambiguous (fall-back): the earlier instant. Gap (spring-forward): read with the offset before the gap,
  // which lands after the gap by the gap's length (00:30 in a 00:00→01:00 gap becomes 01:30).
  return new Date(candidates[0] ?? naive - before);
}
