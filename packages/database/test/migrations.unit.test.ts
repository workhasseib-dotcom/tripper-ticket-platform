import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MigrationSetError, MigrationStateError, loadMigrations, plan } from '../src/index.js';

function dirWith(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'tos-mig-'));
  for (const [name, sql] of Object.entries(files)) writeFileSync(join(dir, name), sql);
  return dir;
}

describe('migration set', () => {
  it('loads the repository migrations in order with checksums', () => {
    const files = loadMigrations();
    expect(files.map((m) => m.version)).toEqual(files.map((_, i) => String(i + 1).padStart(4, '0')));
    expect(files.every((m) => /^[0-9a-f]{64}$/.test(m.checksum))).toBe(true);
  });

  it('refuses gaps, stray files and transaction or role control', () => {
    expect(() => loadMigrations(dirWith({ '0001_a.sql': 'SELECT 1;', '0003_c.sql': 'SELECT 1;' }))).toThrow(
      MigrationSetError,
    );
    expect(() => loadMigrations(dirWith({ '0001_a.sql': 'SELECT 1;', 'notes.txt': '' }))).toThrow(
      MigrationSetError,
    );
    for (const bad of [
      'BEGIN;',
      'COMMIT;',
      'SET ROLE app_api;',
      'set local role x;',
      'RESET ROLE;',
      'SET SESSION AUTHORIZATION x;',
    ]) {
      expect(() => loadMigrations(dirWith({ '0001_a.sql': `SELECT 1;\n${bad}\n` })), bad).toThrow(
        MigrationSetError,
      );
    }
    // plpgsql block keywords are fine
    expect(loadMigrations(dirWith({ '0001_a.sql': 'DO $$\nBEGIN\n  PERFORM 1;\nEND\n$$;' }))).toHaveLength(1);
  });
});

describe('plan (forward-only)', () => {
  const files = loadMigrations(dirWith({ '0001_a.sql': 'SELECT 1;', '0002_b.sql': 'SELECT 2;' }));
  const [a, b] = files;

  it('returns the pending suffix', () => {
    expect(plan(files, []).map((m) => m.version)).toEqual(['0001', '0002']);
    expect(
      plan(files, [{ version: '0001', name: 'a', checksum: a?.checksum ?? '' }]).map((m) => m.version),
    ).toEqual(['0002']);
    expect(plan(files, files)).toEqual([]);
    expect(b).toBeDefined();
  });

  it('refuses an edited applied migration or an unknown one', () => {
    expect(() => plan(files, [{ version: '0001', name: 'a', checksum: '0'.repeat(64) }])).toThrow(
      MigrationStateError,
    );
    expect(() => plan(files.slice(0, 1), [...files])).toThrow(MigrationStateError);
  });
});
