import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { asOwner, conformance, loadMigrations, migrate } from '../src/index.js';
import { connect, createTestDatabase, urlFor } from './harness.js';

let db: Awaited<ReturnType<typeof createTestDatabase>>;
let client: pg.Client;

beforeAll(async () => {
  db = await createTestDatabase();
  client = await connect(urlFor(db.name));
  await client.query('SET ROLE tos_migrator');
});

afterAll(async () => {
  await client?.end();
  await db?.drop();
});

describe('M1-A forward-only upgrade', () => {
  it('upgrades the accepted 0003 schema by applying only 0004', async () => {
    const files = loadMigrations();
    expect((await migrate(client, files.slice(0, 3))).applied).toEqual([
      '0001_schemas',
      '0002_foundation',
      '0003_core_tenancy',
    ]);
    expect(await asOwner(client, () => conformance(client))).toEqual([]);

    expect(await migrate(client, files.slice(0, 4))).toEqual({
      applied: ['0004_m1a_review_fixes'],
      alreadyApplied: 3,
    });
    expect(await asOwner(client, () => conformance(client))).toEqual([]);
  });

  it('upgrades the accepted 0004 schema by applying only 0005 (M1-B)', async () => {
    const files = loadMigrations();
    expect(files[4]?.name).toBe('m1b_auth_iam');
    expect(await migrate(client, files.slice(0, 5))).toEqual({
      applied: ['0005_m1b_auth_iam'],
      alreadyApplied: 4,
    });
    expect(await asOwner(client, () => conformance(client))).toEqual([]);
  });

  it('upgrades the reviewed 0005 schema by applying only 0006 (M1-B security corrective)', async () => {
    const files = loadMigrations();
    expect(files[5]?.name).toBe('m1b_security_corrective');
    expect(await migrate(client, files.slice(0, 6))).toEqual({
      applied: ['0006_m1b_security_corrective'],
      alreadyApplied: 5,
    });
    expect(await asOwner(client, () => conformance(client))).toEqual([]);
  });

  it('upgrades the reviewed 0006 schema by applying only 0007 (M1-B final security fixes)', async () => {
    const files = loadMigrations();
    expect(files[6]?.name).toBe('m1b_final_security_fixes');
    expect(await migrate(client, files)).toEqual({
      applied: ['0007_m1b_final_security_fixes'],
      alreadyApplied: 6,
    });
    expect(await asOwner(client, () => conformance(client))).toEqual([]);
  });
});
