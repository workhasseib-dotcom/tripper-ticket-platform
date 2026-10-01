import type { ClientBase, Pool } from 'pg';
import type { RUNTIME_ROLES } from './conformance.js';

export type RuntimeRole = (typeof RUNTIME_ROLES)[number];

export class RuntimeRoleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RuntimeRoleError';
  }
}

/**
 * Refuses to serve with a connection that is not the expected runtime role, or that is a superuser or bypasses
 * RLS (a misconfigured URL pointing at an administrator would silently disable tenant isolation).
 */
export async function assertRuntimeRole(db: ClientBase | Pool, expected: RuntimeRole): Promise<void> {
  // session_user too: a login that merely SET ROLE to the runtime role could RESET ROLE back.
  const { rows } = await db.query<{
    current_user: string;
    session_user: string;
    rolsuper: boolean;
    rolbypassrls: boolean;
  }>(
    `SELECT current_user, session_user, r.rolsuper, r.rolbypassrls FROM pg_roles r WHERE r.rolname = session_user`,
  );
  const row = rows[0];
  if (
    !row ||
    row.current_user !== expected ||
    row.session_user !== expected ||
    row.rolsuper ||
    row.rolbypassrls
  ) {
    throw new RuntimeRoleError(
      `database connection must use runtime role ${expected} without SUPERUSER or BYPASSRLS`,
    );
  }
}
