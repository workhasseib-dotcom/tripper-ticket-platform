import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import pg from 'pg';

/**
 * Disposable test database on a disposable cluster. TEST_DATABASE_ADMIN_URL must point at an administrator of
 * a local or CI cluster used only for Travel OS tests — never a shared or production server.
 */
export function adminUrl(): string {
  const url = process.env['TEST_DATABASE_ADMIN_URL'];
  if (!url) throw new Error('TEST_DATABASE_ADMIN_URL is not set (see scripts/db-local.sh)');
  return url;
}

export function urlFor(database: string): string {
  const u = new URL(adminUrl());
  u.pathname = `/${database}`;
  return u.toString();
}

export async function connect(url: string): Promise<pg.Client> {
  const client = new pg.Client({ connectionString: url, application_name: 'travel-os-test' });
  await client.connect();
  return client;
}

export async function createTestDatabase(): Promise<{ name: string; drop: () => Promise<void> }> {
  const name = `tos_test_${randomBytes(6).toString('hex')}`;
  const admin = await connect(adminUrl());
  try {
    await admin.query(readFileSync(new URL('../../database/bootstrap/roles.sql', import.meta.url), 'utf8'));
    await admin.query(`CREATE DATABASE ${name} OWNER tos_owner ENCODING 'UTF8' TEMPLATE template0`);
    await admin.query(`REVOKE ALL ON DATABASE ${name} FROM PUBLIC`);
    await admin.query(
      `GRANT CONNECT ON DATABASE ${name} TO tos_migrator, app_api, app_auth, app_ingress, app_worker, app_field, app_portal, app_reporting, app_relay`,
    );
  } finally {
    await admin.end();
  }
  const inDb = await connect(urlFor(name));
  try {
    await inDb.query(
      'REVOKE EXECUTE ON FUNCTION pg_catalog.lo_creat(integer), pg_catalog.lo_create(oid), pg_catalog.lo_from_bytea(oid, bytea) FROM PUBLIC',
    );
  } finally {
    await inDb.end();
  }
  return {
    name,
    drop: async () => {
      const a = await connect(adminUrl());
      try {
        await a.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
      } finally {
        await a.end();
      }
    },
  };
}
