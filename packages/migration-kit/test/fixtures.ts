// Synthetic, non-personal fixtures for the migration pipeline proof (P14). No real Travel Hub data: names are
// "TEST GUEST nnn", phones use the unassigned +999 prefix, e-mails use the reserved .invalid domain, places are
// fictional, passport-like values are fabricated.
import type { MappingConfig, SourceRecord } from '../src/index.js';

export const T_A = 'tenant-a';
export const T_B = 'tenant-b';

/** A spreadsheet-like source whose service times are known (by configuration) to be Cairo local time. */
export const sheetConfig: MappingConfig = {
  mappingVersion: 'synthetic-sheet-v1',
  sourceSystem: 'synthetic_sheet',
  columns: {
    externalBookingId: 'Booking No',
    legRef: 'Leg',
    legKind: 'Direction',
    roundTripRef: 'Return Of',
    serviceDate: 'Date',
    serviceTime: 'Time',
    createdAt: 'Created',
    amount: 'Price',
    currency: 'Currency',
    status: 'Status',
    pax: 'Pax',
    leadGuest: 'Guest',
    phone: 'Phone',
    email: 'Email',
    routeFrom: 'From',
    routeTo: 'To',
    passportNumber: 'Passport',
    permitStatus: 'Permit',
    roomNumber: 'Room',
  },
  serviceTime: { kind: 'iana', zone: 'Africa/Cairo' },
  createdAtTime: { kind: 'iana', zone: 'Africa/Cairo' },
  dateFormat: 'DD/MM/YYYY',
  decimalSeparator: '.',
  thousandsSeparator: ',',
  statusCrosswalk: {
    Confirmed: 'CONFIRMED',
    Cancelled: 'CANCELLED',
    'No Show': 'NO_SHOW',
    Done: 'DONE',
    New: 'REQUESTED',
  },
  legKindCrosswalk: { ARR: 'ARRIVAL', DEP: 'DEPARTURE', TOUR: 'TOUR' },
  requirementCrosswalk: {
    PERMIT: { needed: 'REQUIRED', requested: 'REQUESTED', ok: 'RECEIVED', 'n/a': 'NOT_REQUIRED' },
  },
};

/** A channel export whose timestamps are UTC instants; the service place is Cairo. */
export const channelConfig: MappingConfig = {
  ...sheetConfig,
  mappingVersion: 'synthetic-channel-v1',
  sourceSystem: 'synthetic_channel',
  columns: { ...sheetConfig.columns, serviceInstant: 'Pickup UTC', serviceTime: undefined as never },
  serviceTime: { kind: 'utc' },
  serviceZone: 'Africa/Cairo',
  createdAtTime: { kind: 'utc' },
};

let seq = 0;
export function row(fields: Record<string, string>, exportId = 'export-001'): SourceRecord {
  seq += 1;
  return {
    exportId,
    recordId: `row-${seq}`,
    fields: {
      'Booking No': `TH-${1000 + seq}`,
      Leg: '',
      Direction: 'ARR',
      'Return Of': '',
      Date: '03/11/2026',
      Time: '10:20',
      Created: '2026-10-01 09:00',
      Price: '25.00',
      Currency: 'EUR',
      Status: 'Confirmed',
      Pax: '2',
      Guest: `TEST GUEST ${String(seq).padStart(3, '0')}`,
      Phone: `+999 0000 ${String(seq).padStart(4, '0')}`,
      Email: `guest${seq}@example.invalid`,
      From: 'Airport X',
      To: 'Hotel Alpha',
      Passport: '',
      Permit: '',
      Room: '',
      ...fields,
    },
  };
}

export const opts = (tenantId: string, importBatchId = 'batch-1') => ({
  tenantId,
  importBatchId,
  importedAt: '2026-10-02T12:00:00.000Z',
});
