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

    expect(await migrate(client, files)).toEqual({
      applied: ['0004_m1a_review_fixes'],
      alreadyApplied: 3,
    });
    expect(await asOwner(client, () => conformance(client))).toEqual([]);
  });
});
