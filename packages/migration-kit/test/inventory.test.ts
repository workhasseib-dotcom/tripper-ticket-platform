import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

interface Source {
  id: string;
  business_status: string;
  technical_status: string;
  classification: string;
  entities: { classification: string }[];
  confirmation: Record<string, unknown>;
}

const inv = parse(
  readFileSync(new URL('../../../docs/migration/inventory/sources.v1.yaml', import.meta.url), 'utf8'),
) as {
  data_residency: string;
  sources: Source[];
};

describe('source inventory (frozen schema v2; full JSON-Schema validation runs in scripts/verify.sh)', () => {
  it('records data residency Germany/EU (OD-24) and confirms nothing that is not confirmed', () => {
    expect(inv.data_residency).toBe('GERMANY_EU');
    expect(inv.sources).toHaveLength(12);
    expect(inv.sources.filter((s) => s.business_status === 'BUSINESS_KNOWN').map((s) => s.id)).toEqual([
      'S01',
      'S02',
      'S03',
      'S04',
      'S05',
      'S06',
      'S07',
      'S08',
    ]);
    expect(inv.sources.every((s) => s.technical_status === 'UNCONFIRMED')).toBe(true);
    const all = inv.sources.flatMap((s) => [s.classification, ...s.entities.map((e) => e.classification)]);
    expect(all).not.toContain('AUTHORITATIVE');
  });

  it('classifies WordPress as a read-only legacy source', () => {
    const s08 = inv.sources.find((s) => s.id === 'S08');
    expect(s08?.classification).toBe('READ_ONLY_LEGACY_SOURCE');
    expect(s08?.entities.every((e) => e.classification === 'READ_ONLY_LEGACY_SOURCE')).toBe(true);
  });

  it('a source is technically confirmed only when all seven confirmation fields are known', () => {
    for (const s of inv.sources) {
      const known = Object.values(s.confirmation).every((v) => v !== '?');
      expect(s.technical_status === 'TECHNICALLY_CONFIRMED', s.id).toBe(known);
    }
  });
});
