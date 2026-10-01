#!/usr/bin/env node
// travel-os-db migrate | status | conformance
// Connection: DATABASE_MIGRATOR_URL (a login that may SET ROLE tos_owner). Never a runtime role.
import pg from 'pg';
import { conformance } from './conformance.js';
import { appliedMigrations, asOwner, migrate, plan } from './migrate.js';
import { loadMigrations } from './migrations.js';

const url = process.env['DATABASE_MIGRATOR_URL'];
const command = process.argv[2] ?? 'status';

async function main(): Promise<number> {
  if (!url) {
    process.stderr.write('DATABASE_MIGRATOR_URL is not set\n');
    return 2;
  }
  const client = new pg.Client({ connectionString: url, application_name: 'travel-os-migrate' });
  await client.connect();
  try {
    if (command === 'migrate') {
      const result = await migrate(client);
      process.stdout.write(
        `applied ${result.applied.length} (${result.applied.join(', ') || 'none'}); already applied ${result.alreadyApplied}\n`,
      );
      const violations = await asOwner(client, () => conformance(client));
      for (const v of violations) process.stderr.write(`conformance ${v.check}: ${v.object} — ${v.detail}\n`);
      return violations.length ? 1 : 0;
    }
    if (command === 'status') {
      const pending = plan(loadMigrations(), await asOwner(client, () => appliedMigrations(client)));
      process.stdout.write(`pending: ${pending.map((m) => `${m.version}_${m.name}`).join(', ') || 'none'}\n`);
      return 0;
    }
    if (command === 'conformance') {
      const violations = await asOwner(client, () => conformance(client));
      for (const v of violations) process.stderr.write(`conformance ${v.check}: ${v.object} — ${v.detail}\n`);
      process.stdout.write(violations.length ? `${violations.length} violation(s)\n` : 'conformance: ok\n');
      return violations.length ? 1 : 0;
    }
    process.stderr.write(`unknown command ${command} (migrate | status | conformance)\n`);
    return 2;
  } finally {
    await client.end();
  }
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(1);
  },
);
