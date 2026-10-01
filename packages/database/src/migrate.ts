import type { ClientBase } from 'pg';
import { conformance, type Violation } from './conformance.js';
import { loadMigrations, type Migration } from './migrations.js';

export const OWNER_ROLE = 'tos_owner';
const LOCK_KEY = 'travel_os.migrate';

export interface AppliedMigration {
  readonly version: string;
  readonly name: string;
  readonly checksum: string;
}

export interface MigrateResult {
  readonly applied: readonly string[];
  readonly alreadyApplied: number;
}

export class MigrationConformanceError extends Error {
  constructor(
    readonly migration: string,
    readonly violations: readonly Violation[],
  ) {
    super(
      `migration ${migration} breaks the database contract (rolled back): ` +
        violations.map((v) => `${v.check} ${v.object} — ${v.detail}`).join('; '),
    );
    this.name = 'MigrationConformanceError';
  }
}

export class MigrationStateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MigrationStateError';
  }
}

const LEDGER_DDL = `
CREATE SCHEMA IF NOT EXISTS sys;
CREATE TABLE IF NOT EXISTS sys.schema_migration (
  version    text PRIMARY KEY CHECK (version ~ '^[0-9]{4}$'),
  name       text NOT NULL,
  checksum   text NOT NULL CHECK (checksum ~ '^[0-9a-f]{64}$'),
  applied_at timestamptz NOT NULL DEFAULT now(),
  applied_by text NOT NULL DEFAULT session_user
);`;

const MARKER = 'travel_os.migration_txn';

/**
 * Runs `fn` in one transaction as tos_owner (the migrator holds no privileges of its own). Row security is off
 * for the owner, so a statement that would be filtered by RLS (a backfill without tenant context) raises an
 * error instead of silently touching no rows.
 */
export async function asOwner<T>(client: ClientBase, fn: () => Promise<T>): Promise<T> {
  await client.query('BEGIN');
  try {
    await client.query(`SET LOCAL ROLE ${OWNER_ROLE}`);
    await client.query(`SET LOCAL lock_timeout = '10s'`);
    await client.query(`SET LOCAL search_path = pg_catalog`);
    await client.query(`SET LOCAL row_security = off`);
    await client.query(`SELECT set_config('${MARKER}', 'on', true)`);
    const result = await fn();
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}

/** Reads the ledger; call inside asOwner. */
export async function appliedMigrations(client: ClientBase): Promise<AppliedMigration[]> {
  const exists = await client.query<{ ok: boolean }>(
    `SELECT to_regclass('sys.schema_migration') IS NOT NULL AS ok`,
  );
  if (!exists.rows[0]?.ok) return [];
  const { rows } = await client.query<AppliedMigration>(
    'SELECT version, name, checksum FROM sys.schema_migration ORDER BY version',
  );
  return rows;
}

/** Compares the ledger with the files: applied files must be unchanged, and the ledger must be a prefix of the files. */
export function plan(files: readonly Migration[], applied: readonly AppliedMigration[]): Migration[] {
  applied.forEach((a, i) => {
    const f = files[i];
    if (!f || f.version !== a.version)
      throw new MigrationStateError(`database has migration ${a.version}_${a.name}, which is not on disk`);
    if (f.checksum !== a.checksum || f.name !== a.name) {
      throw new MigrationStateError(
        `migration ${a.version}_${a.name} changed after it was applied (forward-only: add a new migration)`,
      );
    }
  });
  return files.slice(applied.length);
}

/**
 * Applies pending migrations, forward-only, one transaction per file, as tos_owner, under a session advisory
 * lock so two runners never interleave. The connection must belong to a role allowed to SET ROLE tos_owner.
 */
export async function migrate(
  client: ClientBase,
  files: readonly Migration[] = loadMigrations(),
): Promise<MigrateResult> {
  await client.query('SELECT pg_advisory_lock(hashtext($1))', [LOCK_KEY]);
  try {
    const applied = await asOwner(client, async () => {
      await client.query(LEDGER_DDL);
      return appliedMigrations(client);
    });
    const pending = plan(files, applied);
    for (const m of pending) {
      await asOwner(client, async () => {
        await client.query(m.sql);
        // The file must not have ended the transaction or switched role (it would have run partly outside it).
        const state = await client.query<{ ok: boolean }>(
          `SELECT current_user = '${OWNER_ROLE}' AND current_setting('${MARKER}', true) = 'on' AS ok`,
        );
        if (!state.rows[0]?.ok) {
          throw new MigrationStateError(
            `migration ${m.version}_${m.name} left its transaction or changed role`,
          );
        }
        const violations = await conformance(client);
        if (violations.length) throw new MigrationConformanceError(`${m.version}_${m.name}`, violations);
        await client.query('INSERT INTO sys.schema_migration (version, name, checksum) VALUES ($1, $2, $3)', [
          m.version,
          m.name,
          m.checksum,
        ]);
      });
    }
    return {
      applied: pending.map((m) => `${m.version}_${m.name}`),
      alreadyApplied: files.length - pending.length,
    };
  } finally {
    await client.query('SELECT pg_advisory_unlock(hashtext($1))', [LOCK_KEY]);
  }
}
