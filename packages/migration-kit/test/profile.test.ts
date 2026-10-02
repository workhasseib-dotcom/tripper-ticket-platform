import { describe, expect, it } from 'vitest';
import { profileCsv } from '../src/index.js';

const csv = [
  'Booking No,Guest Name,Phone,Email,Date,Status,Currency,Price,Notes,Vehicle Type,Passport',
  'TH-1,TEST GUEST 001,+999 0000 0001,guest1@example.invalid,03/11/2026,Confirmed,EUR,25.00,call on arrival,Van,XTEST00001',
  'TH-2,TEST GUEST 002,+999 0000 0002,guest2@example.invalid,05/11/2026,Cancelled,EGP,1250.50,,Car,',
  'TH-3,TEST GUEST 003,+999 0000 0003,guest3@example.invalid,2026-11-07,Confirmed,EUR,30.00,late flight,Van,XTEST00003',
].join('\n');

describe('PII-free stage-1 profiler', () => {
  const p = profileCsv(csv);
  const col = (h: string) => p.columns.find((c) => c.header === h);

  it('reports structure, counts and date ranges', () => {
    expect(p.rows).toBe(3);
    expect(col('Date')?.dateRange).toEqual({ min: '2026-11-03', max: '2026-11-07' });
    expect(col('Notes')).toMatchObject({ nonEmpty: 2, emptyRatio: 0.333 });
  });

  it('shows vocabularies of code-like columns only', () => {
    expect(col('Status')?.values).toEqual({ Confirmed: 2, Cancelled: 1 });
    expect(col('Currency')?.values).toEqual({ EUR: 2, EGP: 1 });
    expect(col('Vehicle Type')?.values).toEqual({ Van: 2, Car: 1 });
  });

  it('never prints values of personal or free-text columns', () => {
    for (const h of ['Guest Name', 'Phone', 'Email', 'Notes', 'Passport', 'Booking No', 'Price']) {
      expect(col(h)?.values, h).toBeNull();
    }
    const out = JSON.stringify(p);
    for (const leaked of ['TEST GUEST', '+999', 'example.invalid', 'XTEST', 'call on arrival', 'TH-1']) {
      expect(out, leaked).not.toContain(leaked);
    }
  });
});
