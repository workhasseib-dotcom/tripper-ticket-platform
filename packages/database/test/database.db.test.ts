import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  asOwner,
  assertRuntimeRole,
  conformance,
  RuntimeRoleError,
  loadMigrations,
  migrate,
  MigrationConformanceError,
  MigrationSetError,
  withTenant,
  type Violation,
} from '../src/index.js';
import { connect, createTestDatabase, urlFor } from './harness.js';

const A = '01900000-0000-7000-8000-00000000000a';
const B = '01900000-0000-7000-8000-00000000000b';

let db: Awaited<ReturnType<typeof createTestDatabase>>;
let client: pg.Client;

beforeAll(async () => {
  db = await createTestDatabase();
  client = await connect(urlFor(db.name));
  await client.query('SET ROLE tos_migrator'); // the runner's login role; it must SET ROLE tos_owner itself
});

afterAll(async () => {
  await client?.end();
  await db?.drop();
});

/** Runs `fn` in a transaction that is always rolled back. */
async function scratch(fn: () => Promise<void>): Promise<void> {
  await client.query('BEGIN');
  try {
    await fn();
  } finally {
    await client.query('ROLLBACK');
    await client.query('SET ROLE tos_migrator');
  }
}

async function expectError(sql: string, pattern: RegExp, params: unknown[] = []): Promise<void> {
  await client.query('SAVEPOINT e');
  await expect(client.query(sql, params)).rejects.toThrow(pattern);
  await client.query('ROLLBACK TO SAVEPOINT e');
}

const checks = (vs: Violation[]) => new Set(vs.map((v) => `${v.check}:${v.object}`));

const GOOD_TABLES = `
  CREATE TABLE booking.t_parent (
    tenant_id uuid NOT NULL, id uuid NOT NULL DEFAULT sys.uuidv7(), status text NOT NULL CHECK (status IN ('OPEN', 'CLOSED')),
    price_minor bigint NOT NULL, fx_rate numeric(20,10) CHECK (fx_rate > 0),
    PRIMARY KEY (id), UNIQUE (tenant_id, id));
  CREATE TABLE booking.t_child (
    tenant_id uuid NOT NULL, id uuid NOT NULL DEFAULT sys.uuidv7(), parent_id uuid NOT NULL,
    PRIMARY KEY (id), UNIQUE (tenant_id, id),
    FOREIGN KEY (tenant_id, parent_id) REFERENCES booking.t_parent (tenant_id, id));
  INSERT INTO sys.table_class VALUES ('booking', 't_parent', 'tenant', 'test fixture'), ('booking', 't_child', 'tenant', 'test fixture');
  ALTER TABLE booking.t_parent ENABLE ROW LEVEL SECURITY; ALTER TABLE booking.t_parent FORCE ROW LEVEL SECURITY;
  ALTER TABLE booking.t_child ENABLE ROW LEVEL SECURITY; ALTER TABLE booking.t_child FORCE ROW LEVEL SECURITY;
  CREATE POLICY tenant_isolation ON booking.t_parent
    USING (tenant_id = sys.current_tenant_id()) WITH CHECK (tenant_id = sys.current_tenant_id());
  CREATE POLICY tenant_isolation ON booking.t_child
    USING (tenant_id = sys.current_tenant_id()) WITH CHECK (tenant_id = sys.current_tenant_id());
  GRANT USAGE ON SCHEMA booking TO app_api;
  GRANT SELECT, INSERT, UPDATE ON booking.t_parent, booking.t_child TO app_api;`;

describe('migrations from zero', () => {
  it('applies every migration once, then nothing', async () => {
    const first = await migrate(client);
    expect(first.applied).toEqual(loadMigrations().map((m) => `${m.version}_${m.name}`));
    const second = await migrate(client);
    expect(second).toEqual({ applied: [], alreadyApplied: loadMigrations().length });
    const { rows } = await asOwner(client, () =>
      client.query<{ applied_by: string }>('SELECT DISTINCT applied_by FROM sys.schema_migration'),
    );
    expect(rows).toHaveLength(1);
  });

  it('conforms to the database contract', async () => {
    expect(await asOwner(client, () => conformance(client))).toEqual([]);
  });

  it('refuses a superuser or a non-runtime role as the runtime connection', async () => {
    await expect(assertRuntimeRole(client, 'app_api')).rejects.toThrow(RuntimeRoleError); // tos_migrator
    await client.query('RESET ROLE'); // administrator
    try {
      await expect(assertRuntimeRole(client, 'app_api')).rejects.toThrow(RuntimeRoleError);
    } finally {
      await client.query('SET ROLE tos_migrator');
    }
  });

  it('the migrator holds no privileges without SET ROLE tos_owner', async () => {
    await scratch(async () => {
      await expectError('CREATE TABLE booking.x (id int)', /permission denied/);
    });
  });
});

describe('foundation functions', () => {
  it('sys.uuidv7 is version 7, variant 10, time-ordered', async () => {
    await scratch(async () => {
      await client.query('SET LOCAL ROLE app_api');
      const { rows } = await client.query<{ id: string; ms: string }>(
        `SELECT sys.uuidv7()::text AS id, (extract(epoch FROM clock_timestamp()) * 1000)::bigint::text AS ms`,
      );
      const row = rows[0];
      expect(row?.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      const ts = parseInt((row?.id ?? '').replace(/-/g, '').slice(0, 12), 16);
      expect(Math.abs(ts - Number(row?.ms))).toBeLessThan(5000);
    });
  });

  it('tenant context is NULL when unset or empty, and require_tenant_id fails closed', async () => {
    await scratch(async () => {
      await client.query('SET LOCAL ROLE app_api');
      expect((await client.query('SELECT sys.current_tenant_id() AS t')).rows[0]?.t).toBeNull();
      await client.query(`SELECT set_config('app.tenant_id', '', true)`);
      expect((await client.query('SELECT sys.current_tenant_id() AS t')).rows[0]?.t).toBeNull();
      await expectError('SELECT sys.require_tenant_id()', /tenant context is not set/);
    });
  });

  it('forbid_mutation makes a table append-only', async () => {
    await scratch(async () => {
      await client.query('SET LOCAL ROLE tos_owner');
      await client.query(`CREATE TABLE audit.t_log (id int);
        CREATE TRIGGER no_update BEFORE UPDATE OR DELETE ON audit.t_log FOR EACH ROW EXECUTE FUNCTION sys.forbid_mutation();
        CREATE TRIGGER no_truncate BEFORE TRUNCATE ON audit.t_log FOR EACH STATEMENT EXECUTE FUNCTION sys.forbid_mutation();
        INSERT INTO audit.t_log VALUES (1);`);
      await expectError('UPDATE audit.t_log SET id = 2', /append-only/);
      await expectError('DELETE FROM audit.t_log', /append-only/);
      await expectError('TRUNCATE audit.t_log', /append-only/);
    });
  });
});

describe('tenant isolation with a conforming table (adversarial)', () => {
  it('passes conformance and isolates tenants for a runtime role', async () => {
    await scratch(async () => {
      await client.query('SET LOCAL ROLE tos_owner');
      await client.query(GOOD_TABLES);
      expect(await conformance(client)).toEqual([]);

      // FORCE RLS: even the owner needs a context to write
      await expectError(
        `INSERT INTO booking.t_parent (tenant_id, status, price_minor) VALUES ($1, 'OPEN', 100)`,
        /row-level security/,
        [A],
      );

      await client.query('SET LOCAL ROLE app_api');
      for (const [tenant, price] of [
        [A, 100],
        [B, 200],
      ] as const) {
        await client.query(`SELECT set_config('app.tenant_id', $1, true)`, [tenant]);
        await client.query(
          `INSERT INTO booking.t_parent (tenant_id, status, price_minor) VALUES ($1, 'OPEN', $2)`,
          [tenant, price],
        );
      }

      await client.query(`SELECT set_config('app.tenant_id', $1, true)`, [A]);
      const seen = await client.query<{ tenant_id: string; price_minor: string }>(
        'SELECT tenant_id, price_minor FROM booking.t_parent',
      );
      expect(seen.rows).toEqual([{ tenant_id: A, price_minor: '100' }]); // bigint arrives as a string, never a float

      // writing into another tenant is refused; updates cannot move a row out of the tenant
      await expectError(
        `INSERT INTO booking.t_parent (tenant_id, status, price_minor) VALUES ($1, 'OPEN', 1)`,
        /row-level security/,
        [B],
      );
      await expectError(`UPDATE booking.t_parent SET tenant_id = $1`, /row-level security/, [B]);
      const hidden = await client.query(`UPDATE booking.t_parent SET price_minor = 0 WHERE tenant_id = $1`, [
        B,
      ]);
      expect(hidden.rowCount).toBe(0);

      // a child can never point at another tenant's parent (composite FK), even when the id is known
      await client.query(`SELECT set_config('app.tenant_id', $1, true)`, [B]);
      const bParent = (await client.query<{ id: string }>('SELECT id FROM booking.t_parent')).rows[0]?.id;
      await client.query(`SELECT set_config('app.tenant_id', $1, true)`, [A]);
      await expectError(`INSERT INTO booking.t_child (tenant_id, parent_id) VALUES ($1, $2)`, /foreign key/, [
        A,
        bParent,
      ]);

      // no context (or an empty one left on a pooled connection) → no rows
      await client.query(`SELECT set_config('app.tenant_id', '', true)`);
      expect((await client.query('SELECT * FROM booking.t_parent')).rowCount).toBe(0);

      // runtime roles have no DDL
      await expectError('CREATE TABLE booking.y (id int)', /permission denied/);
      await expectError('TRUNCATE booking.t_parent', /permission denied/);
      await expectError('ALTER TABLE booking.t_parent DISABLE ROW LEVEL SECURITY', /must be owner/);
    });
  });

  it('withTenant sets the context for one transaction only', async () => {
    await scratch(async () => {
      await client.query('SET LOCAL ROLE tos_owner');
      await client.query(GOOD_TABLES);
      await client.query('COMMIT'); // the fixture must outlive the helper's own transaction
    });
    try {
      await client.query('RESET ROLE');
      await client.query('SET ROLE app_api');
      await withTenant(client, { tenantId: A, actorType: 'user', requestId: 'r1' }, async () => {
        await client.query(
          `INSERT INTO booking.t_parent (tenant_id, status, price_minor) VALUES ($1, 'OPEN', 1)`,
          [A],
        );
        expect((await client.query('SELECT sys.current_tenant_id() AS t')).rows[0]?.t).toBe(A);
      });
      expect((await client.query('SELECT sys.current_tenant_id() AS t')).rows[0]?.t).toBeNull();
      expect((await client.query('SELECT * FROM booking.t_parent')).rowCount).toBe(0);
      await expect(
        withTenant(
          client,
          { tenantId: 'not-a-uuid', actorType: 'user', requestId: 'r2' },
          async () => undefined,
        ),
      ).rejects.toThrow(/uuid/);
    } finally {
      await client.query('RESET ROLE');
      await client.query('SET ROLE tos_owner');
      await client.query(`DROP TABLE booking.t_child, booking.t_parent; DELETE FROM sys.table_class WHERE table_name IN ('t_parent', 't_child');
        REVOKE USAGE ON SCHEMA booking FROM app_api;`);
      await client.query('SET ROLE tos_migrator');
    }
    expect(await asOwner(client, () => conformance(client))).toEqual([]);
  });
});

describe('conformance catches violations (self-test)', () => {
  it('reports an unregistered table', async () => {
    await scratch(async () => {
      await client.query('SET LOCAL ROLE tos_owner');
      await client.query('CREATE TABLE sales.t_loose (id uuid)');
      expect(checks(await conformance(client))).toContain('table_registered:sales.t_loose');
    });
  });

  it('reports every missing tenant guarantee and bad column types', async () => {
    await scratch(async () => {
      await client.query('SET LOCAL ROLE tos_owner');
      await client.query(GOOD_TABLES);
      await client.query(`
        CREATE TABLE booking.t_bad (id uuid PRIMARY KEY, parent_id uuid REFERENCES booking.t_parent (id),
          amount_minor numeric, total double precision, fx_rate numeric(12,4), status text, payment_status text NOT NULL);
        INSERT INTO sys.table_class VALUES ('booking', 't_bad', 'tenant', 'self-test');
        ALTER TABLE booking.t_bad ENABLE ROW LEVEL SECURITY;
        CREATE POLICY leaky ON booking.t_bad USING (true);
        CREATE TABLE fx.t_global (id uuid PRIMARY KEY, tenant_id uuid, parent_id uuid,
          FOREIGN KEY (tenant_id, parent_id) REFERENCES booking.t_parent (tenant_id, id));
        INSERT INTO sys.table_class VALUES ('fx', 't_global', 'global', 'self-test');`);
      const found = checks(await conformance(client));
      for (const expected of [
        'tenant_column:booking.t_bad',
        'tenant_rls:booking.t_bad',
        'tenant_rls:booking.t_bad policy leaky',
        'tenant_unique_id:booking.t_bad',
        'column_types:booking.t_bad.amount_minor',
        'column_types:booking.t_bad.total',
        'column_types:booking.t_bad.fx_rate',
        'status_check:booking.t_bad.status',
        'status_check:booking.t_bad.payment_status',
      ]) {
        expect(found, expected).toContain(expected);
      }
      expect([...found].some((f) => f.startsWith('tenant_composite_fk:booking.t_bad'))).toBe(true);
      expect([...found].some((f) => f.startsWith('tenant_composite_fk:fx.t_global'))).toBe(true);
    });
  });

  it('reports unsafe functions, grants, ownership and role attributes', async () => {
    await scratch(async () => {
      await client.query('SET LOCAL ROLE tos_owner');
      await client.query(`
        CREATE FUNCTION booking.t_definer() RETURNS int LANGUAGE sql SECURITY DEFINER AS 'SELECT 1';
        CREATE FUNCTION booking.t_public() RETURNS int LANGUAGE sql AS 'SELECT 1';
        GRANT EXECUTE ON FUNCTION booking.t_public() TO PUBLIC;
        CREATE TABLE booking.t_tech (id int);
        INSERT INTO sys.table_class VALUES ('booking', 't_tech', 'technical', 'self-test');
        GRANT TRUNCATE ON booking.t_tech TO app_worker;
        GRANT CREATE ON SCHEMA ops TO app_api;`);
      await client.query('RESET ROLE'); // administrator: cluster-level changes, rolled back with the transaction
      await client.query(`CREATE TABLE public.t_stray (id int);
        ALTER TABLE public.t_stray OWNER TO app_api;
        ALTER ROLE app_reporting BYPASSRLS;
        GRANT app_api TO app_field;`);
      const found = checks(await conformance(client));
      for (const expected of [
        'definer_functions:booking.t_definer',
        'function_public_execute:booking.t_public',
        'runtime_privileges:booking.t_tech',
        'runtime_privileges:schema ops',
        'public_schema_empty:public.t_stray',
        'ownership:relation public.t_stray',
        'role_attributes:app_reporting',
        'role_membership:app_field → app_api',
      ]) {
        expect(found, expected).toContain(expected);
      }
    });
  });
});

describe('conformance catches the independent review findings (self-test)', () => {
  it('checks partitions: a partition without forced RLS is reported (cross-tenant read through it)', async () => {
    await scratch(async () => {
      await client.query('SET LOCAL ROLE tos_owner');
      await client.query(`
        CREATE TABLE booking.t_part (tenant_id uuid NOT NULL, id uuid NOT NULL, kind text NOT NULL,
          PRIMARY KEY (tenant_id, id, kind), UNIQUE (tenant_id, id, kind)) PARTITION BY LIST (kind);
        CREATE TABLE booking.t_part_default PARTITION OF booking.t_part DEFAULT;
        INSERT INTO sys.table_class VALUES ('booking', 't_part', 'tenant', 'self-test');
        ALTER TABLE booking.t_part ENABLE ROW LEVEL SECURITY; ALTER TABLE booking.t_part FORCE ROW LEVEL SECURITY;
        CREATE POLICY tenant_isolation ON booking.t_part
          USING (tenant_id = sys.current_tenant_id()) WITH CHECK (tenant_id = sys.current_tenant_id());`);
      const found = checks(await conformance(client));
      expect(found).toContain('tenant_rls:booking.t_part_default');
      expect(found).not.toContain('table_registered:booking.t_part_default'); // inherits the root's class
    });
  });

  it('pins policies by equality and accepts an INSERT-only tenant policy', async () => {
    await scratch(async () => {
      await client.query('SET LOCAL ROLE tos_owner');
      await client.query(GOOD_TABLES);
      await client.query(`
        CREATE POLICY or_true ON booking.t_parent USING (tenant_id = sys.current_tenant_id() OR true);
        ALTER TABLE booking.t_parent ADD COLUMN owner_tenant_id uuid;
        CREATE POLICY other_column ON booking.t_parent USING (owner_tenant_id = sys.current_tenant_id());
        CREATE POLICY insert_only ON booking.t_child FOR INSERT WITH CHECK (tenant_id = sys.current_tenant_id());
        CREATE POLICY narrow ON booking.t_child AS RESTRICTIVE USING (id IS NOT NULL);`);
      const found = checks(await conformance(client));
      expect(found).toContain('tenant_rls:booking.t_parent policy or_true');
      expect(found).toContain('tenant_rls:booking.t_parent policy other_column');
      expect(found).not.toContain('tenant_rls:booking.t_child policy insert_only');
      expect(found).not.toContain('tenant_rls:booking.t_child policy narrow');
    });
  });

  it('refuses misclassified tenant tables, stray sys relations, stale registrations and unsafe relation kinds', async () => {
    await scratch(async () => {
      await client.query('SET LOCAL ROLE tos_owner');
      await client.query(GOOD_TABLES);
      await client.query(`
        CREATE TABLE fx.t_mis (tenant_id uuid NOT NULL, id uuid PRIMARY KEY);
        INSERT INTO sys.table_class VALUES ('fx', 't_mis', 'global', 'self-test'), ('fx', 't_gone', 'global', 'self-test');
        CREATE TABLE sys.t_hidden (tenant_id uuid);
        CREATE MATERIALIZED VIEW report.t_mv AS SELECT tenant_id, id FROM booking.t_parent;
        CREATE VIEW report.t_view AS SELECT tenant_id, id FROM booking.t_parent;
        CREATE VIEW report.t_view_ok WITH (security_invoker = true) AS SELECT tenant_id, id FROM booking.t_parent;`);
      const found = checks(await conformance(client));
      for (const expected of [
        'table_registered:fx.t_mis',
        'table_registered:sys.t_hidden',
        'table_registered:fx.t_gone',
        'relation_kinds:report.t_mv',
        'relation_kinds:report.t_view',
      ]) {
        expect(found, expected).toContain(expected);
      }
      expect(found).not.toContain('relation_kinds:report.t_view_ok');
    });
  });

  it('sees floating point through domains and arrays, and pins status CHECKs to a value list', async () => {
    await scratch(async () => {
      await client.query('SET LOCAL ROLE tos_owner');
      await client.query(`
        CREATE DOMAIN sales.t_amount AS double precision;
        CREATE TABLE sales.t_types (id uuid PRIMARY KEY, a sales.t_amount, b float8[], c real[],
          status text NOT NULL CHECK (status <> ''), job_status text NOT NULL CHECK (job_status IN ('OPEN', 'DONE')));
        INSERT INTO sys.table_class VALUES ('sales', 't_types', 'global', 'self-test');`);
      const found = checks(await conformance(client));
      for (const expected of [
        'column_types:sales.t_types.a',
        'column_types:sales.t_types.b',
        'column_types:sales.t_types.c',
        'status_check:sales.t_types.status',
      ]) {
        expect(found, expected).toContain(expected);
      }
      expect(found).not.toContain('status_check:sales.t_types.job_status');
    });
  });

  it('requires definer functions to belong to the resolver role and refuses large objects', async () => {
    await scratch(async () => {
      await client.query('SET LOCAL ROLE tos_owner');
      await client.query(`
        CREATE FUNCTION booking.t_owner_definer() RETURNS int LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog AS 'SELECT 1';`);
      await client.query('SET LOCAL ROLE app_api');
      await expectError(`SELECT lo_from_bytea(0, '\\x00')`, /permission denied/);
      await client.query('RESET ROLE');
      await client.query(`SELECT lo_from_bytea(0, '\\x00')`); // an administrator can; conformance reports it
      const found = checks(await conformance(client));
      expect(found).toContain('definer_functions:booking.t_owner_definer');
      expect([...found].some((f) => f.startsWith('ownership:large object'))).toBe(true);
    });
  });
});

describe('migration runner safety', () => {
  let other: Awaited<ReturnType<typeof createTestDatabase>>;
  let c2: pg.Client;
  const dir = mkdtempSync(join(tmpdir(), 'tos-run-'));
  for (const m of loadMigrations()) writeFileSync(join(dir, `${m.version}_${m.name}.sql`), m.sql);

  beforeAll(async () => {
    other = await createTestDatabase();
    c2 = await connect(urlFor(other.name));
    await c2.query('SET ROLE tos_migrator');
    await migrate(c2, loadMigrations(dir));
  });
  afterAll(async () => {
    await c2?.end();
    await other?.drop();
  });

  const tryMigration = async (sql: string) => {
    const name = `${String(loadMigrations().length + 1).padStart(4, '0')}_probe.sql`;
    writeFileSync(join(dir, name), sql);
    try {
      return await migrate(c2, loadMigrations(dir));
    } finally {
      rmSync(join(dir, name));
    }
  };

  it('rolls back a migration that breaks the database contract', async () => {
    await expect(tryMigration('CREATE TABLE booking.t_bad (id uuid PRIMARY KEY);')).rejects.toThrow(
      MigrationConformanceError,
    );
    const exists = await asOwner(c2, () => c2.query(`SELECT to_regclass('booking.t_bad') IS NULL AS gone`));
    expect(exists.rows[0]?.gone).toBe(true);
  });

  it('refuses END/ABORT in a migration file', async () => {
    await expect(
      tryMigration('CREATE TABLE booking.a (id int);\nEND;\nCREATE TABLE booking.b (id int);'),
    ).rejects.toThrow(MigrationSetError);
    await expect(tryMigration('ABORT;')).rejects.toThrow(MigrationSetError);
  });

  it('detects a role switch hidden in dynamic SQL and rolls back', async () => {
    await expect(tryMigration(`DO $$ BEGIN EXECUTE 'SET ROLE tos_migrator'; END $$;`)).rejects.toThrow(
      /changed role/,
    );
  });

  it('makes an owner backfill on an RLS table fail loudly instead of touching no rows', async () => {
    const sql = `${GOOD_TABLES.replace(/GRANT[^;]*;/g, '')}
      UPDATE booking.t_parent SET price_minor = 0;`;
    await expect(tryMigration(sql)).rejects.toThrow(/row-level security|row_security/);
  });
});
