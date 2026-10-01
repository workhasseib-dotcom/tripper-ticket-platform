import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface Migration {
  readonly version: string; // "0001"
  readonly name: string; // "schemas"
  readonly sql: string;
  readonly checksum: string; // sha256 of the file bytes
}

export const MIGRATIONS_DIR = fileURLToPath(new URL('../migrations/', import.meta.url));
const FILE = /^(\d{4})_([a-z0-9_]+)\.sql$/;
// Top-level statements that would end the runner's transaction or change its role. Checked per statement after
// removing comments, quoted strings and dollar-quoted bodies (so plpgsql `BEGIN … END IF;` is fine). Dynamic SQL
// can still try; the runner then detects the lost transaction or role and rolls back.
const FORBIDDEN =
  /^(BEGIN|COMMIT|END|ABORT|ROLLBACK|START\s+TRANSACTION|PREPARE\s+TRANSACTION|RESET\s+ALL|SET\s+(LOCAL\s+|SESSION\s+)?ROLE|RESET\s+ROLE|SET\s+(LOCAL\s+|SESSION\s+)?SESSION\s+AUTHORIZATION)\b/i;

function topLevelStatements(sql: string): string[] {
  const stripped = sql
    .replace(/\$([A-Za-z_][A-Za-z0-9_]*)?\$[\s\S]*?\$\1\$/g, ' $$ ')
    .replace(/'(?:[^']|'')*'/g, "''")
    .replace(/--[^\n]*/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ');
  return stripped
    .split(';')
    .map((st) => st.trim())
    .filter(Boolean);
}

export class MigrationSetError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MigrationSetError';
  }
}

/** Reads `NNNN_name.sql` files; numbering must be contiguous from 0001 and every file must match the pattern. */
export function loadMigrations(dir: string = MIGRATIONS_DIR): Migration[] {
  const files = readdirSync(dir).sort();
  const out: Migration[] = [];
  for (const file of files) {
    const m = FILE.exec(file);
    if (!m) throw new MigrationSetError(`unexpected file in migrations: ${file}`);
    const expected = String(out.length + 1).padStart(4, '0');
    if (m[1] !== expected) throw new MigrationSetError(`migration ${file}: expected version ${expected}`);
    const bytes = readFileSync(join(dir, file));
    const forbidden = topLevelStatements(bytes.toString('utf8')).find((st) => FORBIDDEN.test(st));
    if (forbidden !== undefined)
      throw new MigrationSetError(
        `migration ${file}: '${forbidden.slice(0, 60)}' is not allowed (the runner owns transactions and roles)`,
      );
    out.push({
      version: expected,
      name: m[2] ?? '',
      sql: bytes.toString('utf8'),
      checksum: createHash('sha256').update(bytes).digest('hex'),
    });
  }
  return out;
}
