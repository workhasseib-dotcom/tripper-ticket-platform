import { describe, expect, it } from 'vitest';
import { ImportStore, identityKey, importBatch, reconcile, type BatchResult } from '../src/index.js';
import { T_A, T_B, channelConfig, opts, row, sheetConfig } from './fixtures.js';

const run = (
  records: Parameters<typeof importBatch>[0],
  store = new ImportStore(),
  tenant = T_A,
  config = sheetConfig,
  batch = 'batch-1',
) => importBatch(records, config, store, opts(tenant, batch));

describe('normalization', () => {
  it('produces a booking draft with minor units, local travel time, raw status and full provenance', () => {
    const r = row({ 'Booking No': 'TH-1', Price: '1,250.50', Currency: 'egp' });
    const res = run([r]);
    expect(res.quarantined).toEqual([]);
    const leg = res.imported[0]?.legs[0];
    expect(leg?.price).toEqual({
      amountMinor: 125050,
      currency: 'EGP',
      originalAmount: '1,250.50',
      originalCurrency: 'egp',
    });
    expect(leg?.service).toMatchObject({
      localDate: '2026-11-03',
      localTime: '10:20',
      tz: 'Africa/Cairo',
      sourceTimezone: 'Africa/Cairo',
      instant: '2026-11-03T08:20:00.000Z',
      original: '03/11/2026 10:20',
    });
    expect(leg?.statusRaw).toBe('Confirmed');
    expect(leg?.statusFact).toBe('CONFIRMED');
    expect(leg?.provenance).toMatchObject({
      tenantId: T_A,
      sourceSystem: 'synthetic_sheet',
      sourceExportId: 'export-001',
      sourceRecordId: r.recordId,
      externalBookingId: 'TH-1',
      mappingVersion: 'synthetic-sheet-v1',
      importBatchId: 'batch-1',
      importedAt: '2026-10-02T12:00:00.000Z',
      sourceTimestamp: { original: '2026-10-01 09:00', sourceTimezone: 'Africa/Cairo' },
    });
    expect(leg?.provenance.payloadHash).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('currency rules', () => {
  const outcome = (fields: Record<string, string>, config = sheetConfig) =>
    run([row(fields)], new ImportStore(), T_A, config);

  it('quarantines a missing currency and never infers one from "$"', () => {
    expect(outcome({ Currency: '' }).quarantined[0]?.reason).toBe('missing_currency');
    expect(outcome({ Currency: '$' }).quarantined[0]?.reason).toBe('ambiguous_currency');
    expect(outcome({ Currency: 'LE' }).quarantined[0]?.reason).toBe('ambiguous_currency');
  });

  it('accepts a symbol or a whole-export currency only when the owner confirmed it', () => {
    const confirmed = { ...sheetConfig, currencySymbols: { LE: 'EGP' } };
    expect(outcome({ Currency: 'LE', Price: '100' }, confirmed).imported[0]?.legs[0]?.price?.currency).toBe(
      'EGP',
    );
    const fixed = { ...sheetConfig, fixedCurrency: { code: 'EUR', confirmedBy: 'owner, synthetic test' } };
    expect(outcome({ Currency: '' }, fixed).imported[0]?.legs[0]?.price).toMatchObject({
      currency: 'EUR',
      amountMinor: 2500,
    });
  });

  it('rejects amounts with too many decimals or that are not numbers', () => {
    expect(outcome({ Price: '10.005' }).rejected[0]?.reason).toBe('too_many_decimals');
    expect(outcome({ Price: '10.5', Currency: 'JPY' }).rejected[0]?.reason).toBe('too_many_decimals');
    expect(outcome({ Price: 'ten' }).rejected[0]?.reason).toBe('invalid_amount');
  });
});

describe('timezone rules', () => {
  it('converts a UTC channel timestamp to local time at the service place and keeps the original', () => {
    const res = run([row({ 'Pickup UTC': '2026-11-03T08:20:00Z' })], new ImportStore(), T_A, channelConfig);
    expect(res.imported[0]?.legs[0]?.service).toMatchObject({
      original: '2026-11-03T08:20:00Z',
      sourceTimezone: 'UTC',
      localDate: '2026-11-03',
      localTime: '10:20',
      tz: 'Africa/Cairo',
      instant: '2026-11-03T08:20:00.000Z',
    });
  });

  it('reads an explicit offset when the source supplies one', () => {
    const cfg = { ...channelConfig, serviceTime: { kind: 'offset_in_value' } as const };
    const res = run([row({ 'Pickup UTC': '2026-07-15T10:00:00+03:00' })], new ImportStore(), T_A, cfg);
    expect(res.imported[0]?.legs[0]?.service).toMatchObject({
      localTime: '10:00',
      instant: '2026-07-15T07:00:00.000Z',
    });
  });

  it('quarantines an unknown source zone instead of assuming Cairo', () => {
    const unknownService = { ...sheetConfig, serviceTime: { kind: 'unknown' } as const };
    expect(run([row({})], new ImportStore(), T_A, unknownService).quarantined[0]?.reason).toBe(
      'unknown_timezone',
    );
    const unknownCreated = { ...sheetConfig, createdAtTime: { kind: 'unknown' } as const };
    expect(run([row({})], new ImportStore(), T_A, unknownCreated).quarantined[0]?.reason).toBe(
      'unknown_timezone',
    );
    const noPlace = { ...channelConfig, serviceZone: undefined as never };
    expect(
      run([row({ 'Pickup UTC': '2026-11-03T08:20:00Z' })], new ImportStore(), T_A, noPlace).quarantined[0]
        ?.reason,
    ).toBe('unknown_timezone');
  });
});

describe('status mapping', () => {
  it('quarantines an unknown status and keeps SOURCE_STATUS_RAW on accepted records', () => {
    const res = run([row({ Status: 'confirmed-ish' }), row({ Status: 'No Show' })]);
    expect(res.quarantined.map((q) => [q.reason, q.field])).toEqual([['unknown_status', 'Status']]);
    expect(res.imported[0]?.legs[0]).toMatchObject({ statusRaw: 'No Show', statusFact: 'NO_SHOW' });
  });
});

describe('identity: tenant + source system + external booking id', () => {
  it('re-importing the same record is idempotent; different content is a conflict, never an overwrite', () => {
    const store = new ImportStore();
    const r = row({ 'Booking No': 'TH-77' });
    run([r], store);
    const again = run([r], store, T_A, sheetConfig, 'batch-2');
    expect(again.unchanged).toBe(1);
    const changed = run(
      [{ ...r, recordId: 'row-x', fields: { ...r.fields, Price: '99.00' } }],
      store,
      T_A,
      sheetConfig,
      'batch-3',
    );
    expect(changed.conflicted).toBe(1);
    expect(changed.review[0]?.kind).toBe('identity_conflict');
    expect(store.get(identityKey(T_A, 'synthetic_sheet', 'TH-77'))?.draft.legs[0]?.price?.amountMinor).toBe(
      2500,
    );
  });

  it('keeps the same external id from two source systems apart', () => {
    const store = new ImportStore();
    run([row({ 'Booking No': 'X-1' })], store, T_A, sheetConfig);
    run([row({ 'Booking No': 'X-1', 'Pickup UTC': '2026-11-03T08:20:00Z' })], store, T_A, channelConfig);
    expect(store.tenantBookings(T_A).map((b) => b.identity)).toEqual([
      { sourceSystem: 'synthetic_sheet', externalBookingId: 'X-1' },
      { sourceSystem: 'synthetic_channel', externalBookingId: 'X-1' },
    ]);
  });

  it('isolates tenants: same source and id in two tenants are two bookings, and review never crosses tenants', () => {
    const store = new ImportStore();
    const fields = { 'Booking No': 'TH-5', Guest: 'TEST GUEST SAME', Phone: '+999 0000 9999' };
    run([row(fields)], store, T_A);
    const b = run([row(fields)], store, T_B);
    expect(store.tenantBookings(T_A)).toHaveLength(1);
    expect(store.tenantBookings(T_B)).toHaveLength(1);
    expect(b.unchanged).toBe(0);
    expect(b.review).toEqual([]);
    expect(store.resolve(T_A, 'synthetic_sheet', 'TH-5')).not.toBe(
      store.resolve(T_B, 'synthetic_sheet', 'TH-5'),
    );
  });
});

describe('duplicate detection (signals only)', () => {
  it('flags two ids with the same person and date for review and keeps both bookings', () => {
    const store = new ImportStore();
    const person = { Guest: 'TEST GUEST DUP', Phone: '+999 0000 1234', Date: '05/11/2026' };
    const res = run(
      [
        row({ ...person, 'Booking No': 'D-1' }),
        row({ ...person, 'Booking No': 'D-2', To: 'Hotel Beta', Price: '40.00' }),
      ],
      store,
    );
    expect(res.imported).toHaveLength(2);
    expect(res.review).toEqual([
      {
        kind: 'possible_duplicate',
        bookings: [identityKey(T_A, 'synthetic_sheet', 'D-1'), identityKey(T_A, 'synthetic_sheet', 'D-2')],
        signals: ['same_name', 'same_phone', 'same_date'],
      },
    ]);
  });

  it('a single signal (same name only) does not even open a candidate', () => {
    const res = run([
      row({ Guest: 'TEST GUEST ONE', 'Booking No': 'N-1', Date: '01/12/2026' }),
      row({
        Guest: 'TEST GUEST ONE',
        'Booking No': 'N-2',
        Date: '02/12/2026',
        From: 'Port Y',
        Price: '60.00',
      }),
    ]);
    expect(res.review).toEqual([]);
    expect(res.imported).toHaveLength(2);
  });
});

describe('round trips: one canonical booking with separate legs', () => {
  it('groups legs that share the booking id, keeping each source leg reference', () => {
    const res = run([
      row({ 'Booking No': 'RT-1', Leg: 'RT-1/A', Direction: 'ARR' }),
      row({
        'Booking No': 'RT-1',
        Leg: 'RT-1/D',
        Direction: 'DEP',
        Date: '10/11/2026',
        From: 'Hotel Alpha',
        To: 'Airport X',
      }),
    ]);
    expect(res.imported).toHaveLength(1);
    expect(res.imported[0]?.legs.map((l) => [l.legRef, l.kind])).toEqual([
      ['RT-1/A', 'ARRIVAL'],
      ['RT-1/D', 'DEPARTURE'],
    ]);
  });

  it('groups two ids linked explicitly, recording the alias', () => {
    const store = new ImportStore();
    const res = run(
      [
        row({ 'Booking No': 'RT-2' }),
        row({
          'Booking No': 'RT-3',
          'Return Of': 'RT-2',
          Direction: 'DEP',
          From: 'Hotel Alpha',
          To: 'Airport X',
        }),
      ],
      store,
    );
    expect(res.imported).toHaveLength(1);
    expect(res.imported[0]?.identity.externalBookingId).toBe('RT-2');
    expect(res.imported[0]?.aliases).toEqual(['RT-3']);
    expect(store.resolve(T_A, 'synthetic_sheet', 'RT-3')).toBe(identityKey(T_A, 'synthetic_sheet', 'RT-2'));
  });

  it('does not group look-alike rows without a link: two bookings plus a review candidate', () => {
    const person = { Guest: 'TEST GUEST RT', Phone: '+999 0000 4321' };
    const res = run([
      row({ ...person, 'Booking No': 'L-1' }),
      row({
        ...person,
        'Booking No': 'L-2',
        Direction: 'DEP',
        Date: '12/11/2026',
        From: 'Hotel Alpha',
        To: 'Airport X',
      }),
    ]);
    expect(res.imported).toHaveLength(2);
    expect(res.review[0]?.kind).toBe('possible_round_trip');
  });
});

describe('passport numbers and requirement metadata', () => {
  it('drops passport number values everywhere and maps presence to a PASSPORT requirement', () => {
    const store = new ImportStore();
    const res = run([row({ 'Booking No': 'P-1', Passport: 'XTEST00001' })], store);
    expect(res.passportValuesDropped).toBe(1);
    expect(res.imported[0]?.legs[0]?.requirements).toContainEqual(
      expect.objectContaining({ requirementType: 'PASSPORT', required: true, status: 'RECEIVED' }),
    );
    expect(JSON.stringify(res)).not.toContain('XTEST00001');
    expect(JSON.stringify(store.tenantBookings(T_A))).not.toContain('XTEST00001');
  });

  it('maps permit status through the crosswalk, quarantines unknown values, keeps no room number value', () => {
    const res = run([
      row({ 'Booking No': 'Q-1', Permit: 'requested', Room: '1234' }),
      row({ 'Booking No': 'Q-2', Permit: 'maybe' }),
    ]);
    expect(res.imported[0]?.legs[0]?.requirements.map((r) => [r.requirementType, r.status])).toEqual([
      ['PERMIT', 'REQUESTED'],
      ['ROOM_NUMBER', 'RECEIVED'],
    ]);
    expect(res.quarantined[0]?.reason).toBe('unknown_requirement_status');
    expect(JSON.stringify(res.imported)).not.toContain('1234');
  });
});

describe('reconciliation math', () => {
  const batch = () => [
    row({ 'Booking No': 'R-1', Price: '100.00', Currency: 'EUR' }),
    row({ 'Booking No': 'R-2', Price: '1,000.00', Currency: 'EGP' }),
    row({ 'Booking No': 'R-3', Price: '50.00', Currency: '' }), // quarantined: missing currency
    row({ 'Booking No': 'R-4', Price: '10.001', Currency: 'EUR' }), // rejected: decimals
    row({ 'Booking No': 'R-5', Price: '30.00', Currency: 'EUR', Status: '??' }), // quarantined: status
  ];

  it('accounts for every record and balances per currency, never across currencies', () => {
    const records = batch();
    const res = run(records);
    const rep = reconcile(records, res, sheetConfig);
    expect(rep.r1).toEqual({ read: 5, accountedFor: 5, pass: true });
    expect(rep.perCurrency).toEqual([
      { currency: 'EGP', sourceMinor: 100000, importedMinor: 100000, explainedMinor: 0, unexplainedMinor: 0 },
      {
        currency: 'EUR',
        sourceMinor: 14000,
        importedMinor: 10000,
        explainedMinor: 4000,
        unexplainedMinor: 0,
      },
      {
        currency: 'UNSPECIFIED',
        sourceMinor: 5000,
        importedMinor: 0,
        explainedMinor: 5000,
        unexplainedMinor: 0,
      },
    ]);
    expect(rep.pass).toBe(true);
  });

  it('detects a lost leg or an unaccounted record', () => {
    const records = batch();
    const res = run(records);
    const tampered: BatchResult = {
      ...res,
      imported: res.imported.filter((b) => b.identity.externalBookingId !== 'R-2'),
    };
    const rep = reconcile(records, tampered, sheetConfig);
    expect(rep.perCurrency.find((l) => l.currency === 'EGP')?.unexplainedMinor).toBe(100000);
    expect(rep.pass).toBe(false);
    const missing = { ...res, outcomes: Object.fromEntries(Object.entries(res.outcomes).slice(1)) };
    expect(reconcile(records, missing, sheetConfig).r1.pass).toBe(false);
  });
});
