import { describe, expect, it } from 'vitest';
import { TravelTimeError, isValidTimeZone, toInstant } from '../src/index.js';

describe('travel time → instant (ADR-0020)', () => {
  it('converts a normal Cairo winter and summer time', () => {
    expect(toInstant({ localDate: '2026-01-15', localTime: '10:00', tz: 'Africa/Cairo' }).toISOString()).toBe(
      '2026-01-15T08:00:00.000Z',
    );
    expect(toInstant({ localDate: '2026-07-15', localTime: '10:00', tz: 'Africa/Cairo' }).toISOString()).toBe(
      '2026-07-15T07:00:00.000Z',
    );
  });

  it('resolves a time in the spring-forward gap to after the gap (Cairo 2026-04-24 00:00 → 01:00)', () => {
    expect(toInstant({ localDate: '2026-04-24', localTime: '00:00', tz: 'Africa/Cairo' }).toISOString()).toBe(
      '2026-04-23T22:00:00.000Z',
    );
    expect(toInstant({ localDate: '2026-04-24', localTime: '01:00', tz: 'Africa/Cairo' }).toISOString()).toBe(
      '2026-04-23T22:00:00.000Z',
    );
    expect(toInstant({ localDate: '2026-04-24', localTime: '00:30', tz: 'Africa/Cairo' }).toISOString()).toBe(
      '2026-04-23T22:30:00.000Z',
    );
  });

  it('resolves an ambiguous fall-back time to the earlier instant (Cairo 2026-10-29 23:30 occurs twice)', () => {
    expect(toInstant({ localDate: '2026-10-29', localTime: '23:30', tz: 'Africa/Cairo' }).toISOString()).toBe(
      '2026-10-29T20:30:00.000Z',
    );
    expect(toInstant({ localDate: '2026-10-29', localTime: '22:59', tz: 'Africa/Cairo' }).toISOString()).toBe(
      '2026-10-29T19:59:00.000Z',
    );
    expect(toInstant({ localDate: '2026-10-30', localTime: '00:00', tz: 'Africa/Cairo' }).toISOString()).toBe(
      '2026-10-29T22:00:00.000Z',
    );
    // the same rule in another zone (Europe/Berlin 2026-10-25 02:30 occurs twice)
    expect(
      toInstant({ localDate: '2026-10-25', localTime: '02:30', tz: 'Europe/Berlin' }).toISOString(),
    ).toBe('2026-10-25T00:30:00.000Z');
  });

  it('uses local midnight for a date-only travel time', () => {
    expect(toInstant({ localDate: '2026-03-01', tz: 'Europe/Berlin' }).toISOString()).toBe(
      '2026-02-28T23:00:00.000Z',
    );
  });

  it('refuses invalid zones, dates and times', () => {
    expect(isValidTimeZone('Africa/Cairo')).toBe(true);
    expect(isValidTimeZone('Mars/Olympus')).toBe(false);
    expect(isValidTimeZone('+02:00')).toBe(false);
    expect(isValidTimeZone('africa/cairo')).toBe(false);
    expect(isValidTimeZone('Asia/Kolkata')).toBe(true);
    expect(() => toInstant({ localDate: '0026-01-01', localTime: '10:00', tz: 'Africa/Cairo' })).toThrow(
      TravelTimeError,
    );
    expect(() => toInstant({ localDate: '2026-02-30', localTime: '10:00', tz: 'Africa/Cairo' })).toThrow(
      TravelTimeError,
    );
    expect(() => toInstant({ localDate: '2026-02-01', localTime: '24:00', tz: 'Africa/Cairo' })).toThrow(
      TravelTimeError,
    );
    expect(() => toInstant({ localDate: '2026-02-01', localTime: '10:00', tz: 'Nowhere/City' })).toThrow(
      TravelTimeError,
    );
  });
});
