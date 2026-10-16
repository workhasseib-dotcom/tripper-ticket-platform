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
  it('upgrades the accepted 0001/0002 schema by applying only 0003', async () => {
    const files = loadMigrations();
    expect((await migrate(client, files.slice(0, 2))).applied).toEqual(['0001_schemas', '0002_foundation']);
    expect(await asOwner(client, () => conformance(client))).toEqual([]);

    expect(await migrate(client, files)).toEqual({
      applied: ['0003_core_tenancy'],
      alreadyApplied: 2,
    });
    expect(await asOwner(client, () => conformance(client))).toEqual([]);
  });
});
