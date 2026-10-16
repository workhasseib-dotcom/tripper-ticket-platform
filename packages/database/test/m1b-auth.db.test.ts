import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { asOwner, conformance, migrate } from '../src/index.js';
import { connect, createTestDatabase, urlFor } from './harness.js';

const id = (n: number) => `01900000-0000-7000-8000-${n.toString(16).padStart(12, '0')}`;
const A = id(0xa);
const B = id(0xb);
const USER_A = id(0x1a);
const USER_B = id(0x1b);
const USER_BOTH = id(0x1c);
const ENT_A = id(0x2a);
const ENT_B = id(0x2b);
const MEM_A = id(0x3a);
const MEM_B = id(0x3b);
const MEM_BOTH_A = id(0x3c);
const MEM_BOTH_B = id(0x3d);
const SESSION_A = id(0x4a);
const SESSION_B = id(0x4b);
const HASH = `$argon2id$v=19$m=1024,t=1,p=1$${'a'.repeat(22)}$${'b'.repeat(43)}`;

let db: Awaited<ReturnType<typeof createTestDatabase>>;
let client: pg.Client;

async function expectError(sql: string, pattern: RegExp, params: unknown[] = []): Promise<void> {
  await client.query('SAVEPOINT expected_error');
  await expect(client.query(sql, params)).rejects.toThrow(pattern);
  await client.query('ROLLBACK TO SAVEPOINT expected_error');
}

async function inTx<T>(fn: () => Promise<T>): Promise<T> {
  await client.query('BEGIN');
  try {
    return await fn();
  } finally {
    await client.query('ROLLBACK');
  }
}

async function asApi<T>(tenant: string | null, fn: () => Promise<T>): Promise<T> {
  await client.query('BEGIN');
  try {
    await client.query('SET LOCAL ROLE app_api');
    if (tenant) await client.query(`SELECT set_config('app.tenant_id', $1, true)`, [tenant]);
    return await fn();
  } finally {
    await client.query('ROLLBACK');
    await client.query('RESET ROLE');
  }
}

beforeAll(async () => {
  db = await createTestDatabase();
  client = await connect(urlFor(db.name));
  await client.query('SET ROLE tos_migrator');
  await migrate(client);
  await client.query('RESET ROLE');

  await client.query(
    `INSERT INTO tenancy.tenant (id, slug, display_name, status) VALUES ($1,'tenant-a','A','ACTIVE'),($2,'tenant-b','B','ACTIVE')`,
    [A, B],
  );
  await client.query(
    `INSERT INTO iam.user_account (id, email_normalized, display_name, status) VALUES
       ($1,'a@example.test','A','ACTIVE'),($2,'b@example.test','B','ACTIVE'),($3,'both@example.test','Both','ACTIVE')`,
    [USER_A, USER_B, USER_BOTH],
  );
  await client.query(
    `INSERT INTO iam.user_credential (user_account_id, password_hash) VALUES ($1,$4),($2,$4),($3,$4)`,
    [USER_A, USER_B, USER_BOTH, HASH],
  );
  await client.query(
    `INSERT INTO tenancy.business_entity (tenant_id, id, code, legal_name, status) VALUES ($1,$2,'A','A','ACTIVE'),($3,$4,'B','B','ACTIVE')`,
    [A, ENT_A, B, ENT_B],
  );
  await client.query(
    `INSERT INTO iam.entity_membership (tenant_id, id, user_account_id, business_entity_id, kind, status) VALUES
       ($1,$2,$3,$4,'STAFF','ACTIVE'),($5,$6,$7,$8,'STAFF','ACTIVE'),($1,$9,$10,$4,'STAFF','ACTIVE'),($5,$11,$10,$8,'STAFF','ACTIVE')`,
    [A, MEM_A, USER_A, ENT_A, B, MEM_B, USER_B, ENT_B, MEM_BOTH_A, USER_BOTH, MEM_BOTH_B],
  );
  for (const [t, s, u, m, e] of [
    [A, SESSION_A, USER_A, MEM_A, ENT_A],
    [B, SESSION_B, USER_B, MEM_B, ENT_B],
  ] as const) {
    await client.query(
      `INSERT INTO iam.auth_session (tenant_id, id, user_account_id, membership_id, business_entity_id, status, assurance,
         mfa_required, mfa_enrollment_required, idle_expires_at, absolute_expires_at, created_request_id)
       VALUES ($1,$2,$3,$4,$5,'ACTIVE','PASSWORD',false,false, now() + interval '1 hour', now() + interval '2 hours', $2)`,
      [t, s, u, m, e],
    );
    await client.query(
      `INSERT INTO iam.auth_session_secret (tenant_id, session_id, secret_hash, status) VALUES ($1,$2,decode(repeat('ab',32),'hex'),'CURRENT')`,
      [t, s],
    );
  }
});

afterAll(async () => {
  await client?.end();
  await db?.drop();
});

describe('M1-B catalog conformance and row-level security', () => {
  it('conforms and keeps FORCE RLS on the new tenant tables', async () => {
    expect(await asOwner(client, () => conformance(client))).toEqual([]);
    const { rows } = await client.query<{
      relname: string;
      relrowsecurity: boolean;
      relforcerowsecurity: boolean;
    }>(
      `SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class
       WHERE oid IN ('iam.auth_session'::regclass, 'iam.auth_session_secret'::regclass) ORDER BY relname`,
    );
    expect(rows).toEqual([
      { relname: 'auth_session', relrowsecurity: true, relforcerowsecurity: true },
      { relname: 'auth_session_secret', relrowsecurity: true, relforcerowsecurity: true },
    ]);
  });

  it('classifies the new tables and pins the only extra permissive policy', async () => {
    const { rows } = await client.query<{ table_name: string; class: string }>(
      `SELECT table_name, class FROM sys.table_class
       WHERE table_name IN ('user_credential','mfa_totp_factor','mfa_recovery_code','platform_event','auth_session','auth_session_secret')
       ORDER BY table_name`,
    );
    expect(rows).toEqual([
      { table_name: 'auth_session', class: 'tenant' },
      { table_name: 'auth_session_secret', class: 'tenant' },
      { table_name: 'mfa_recovery_code', class: 'global' },
      { table_name: 'mfa_totp_factor', class: 'global' },
      { table_name: 'platform_event', class: 'global' },
      { table_name: 'user_credential', class: 'global' },
    ]);
    const pol = await client.query<{ polname: string; roles: string[]; cmd: string; qual: string }>(
      `SELECT polname, ARRAY(SELECT rolname::text FROM pg_roles WHERE oid = ANY (polroles)) AS roles, polcmd AS cmd,
              pg_get_expr(polqual, polrelid) AS qual
       FROM pg_policy WHERE polrelid = 'iam.entity_membership'::regclass AND polname <> 'tenant_isolation'`,
    );
    expect(pol.rows).toEqual([
      { polname: 'resolver_membership_scan', roles: ['tos_resolver'], cmd: 'r', qual: 'true' },
    ]);
  });

  it('isolates sessions and secrets per tenant for every operation, and fails closed without context', async () => {
    await asApi(A, async () => {
      expect((await client.query('SELECT id FROM iam.auth_session')).rows).toEqual([{ id: SESSION_A }]);
      expect((await client.query('SELECT session_id FROM iam.auth_session_secret')).rows).toEqual([
        { session_id: SESSION_A },
      ]);
      expect(
        (await client.query(`UPDATE iam.auth_session SET last_seen_at = now() WHERE id = $1`, [SESSION_B]))
          .rowCount,
      ).toBe(0);
      await expectError(
        `INSERT INTO iam.auth_session (tenant_id, id, user_account_id, status, assurance, mfa_required, mfa_enrollment_required,
           idle_expires_at, absolute_expires_at, created_request_id)
         VALUES ($1, $2, $3, 'ACTIVE', 'PASSWORD', false, false, now(), now(), $2)`,
        /row-level security/,
        [B, id(0x99), USER_B],
      );
    });
    await asApi(null, async () => {
      expect((await client.query('SELECT id FROM iam.auth_session')).rows).toEqual([]);
      await expectError(
        `INSERT INTO iam.auth_session_secret (tenant_id, session_id, secret_hash, status) VALUES ($1,$2,decode(repeat('cd',32),'hex'),'CURRENT')`,
        /row-level security/,
        [A, SESSION_A],
      );
    });
  });

  it('refuses a session whose membership belongs to another user, entity or tenant (composite keys)', async () => {
    await inTx(async () => {
      const insert = (tenant: string, user: string, membership: string, entity: string) =>
        client.query(
          `INSERT INTO iam.auth_session (tenant_id, id, user_account_id, membership_id, business_entity_id, status, assurance,
             mfa_required, mfa_enrollment_required, idle_expires_at, absolute_expires_at, created_request_id)
           VALUES ($1,$2,$3,$4,$5,'ACTIVE','PASSWORD',false,false, now(), now() + interval '1 hour', $2)`,
          [tenant, id(0x70 + Math.floor(Math.random() * 1000)), user, membership, entity],
        );
      await client.query('SAVEPOINT s1');
      await expect(insert(A, USER_B, MEM_A, ENT_A)).rejects.toThrow(/foreign key/); // another user's membership
      await client.query('ROLLBACK TO SAVEPOINT s1');
      await expect(insert(A, USER_A, MEM_B, ENT_B)).rejects.toThrow(/foreign key/); // another tenant's membership
      await client.query('ROLLBACK TO SAVEPOINT s1');
      await expect(insert(A, USER_A, MEM_A, ENT_B)).rejects.toThrow(/foreign key/); // wrong entity for the membership
      await client.query('ROLLBACK TO SAVEPOINT s1');
    });
  });
});

describe('M1-B privileges: credentials are reachable only through definer functions', () => {
  it('gives runtime roles no direct access to credential, factor, recovery and platform audit tables', async () => {
    await asApi(A, async () => {
      for (const t of [
        'iam.user_credential',
        'iam.mfa_totp_factor',
        'iam.mfa_recovery_code',
        'audit.platform_event',
      ]) {
        await expectError(`SELECT * FROM ${t}`, /permission denied/);
        await expectError(`DELETE FROM ${t}`, /permission denied/);
      }
      await expectError(`UPDATE iam.user_credential SET password_hash = 'x'`, /permission denied/);
      await expectError(`SELECT sessions_valid_after FROM iam.user_account`, /permission denied/);
      await expectError(`UPDATE iam.user_account SET sessions_valid_after = now()`, /permission denied/);
    });
    for (const role of [
      'app_worker',
      'app_ingress',
      'app_field',
      'app_portal',
      'app_reporting',
      'app_relay',
    ]) {
      const { rows } = await client.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM information_schema.role_table_grants
         WHERE grantee = $1 AND ((table_schema = 'iam' AND table_name IN ('user_credential','mfa_totp_factor','mfa_recovery_code','auth_session','auth_session_secret')) OR table_name = 'platform_event')`,
        [role],
      );
      expect(rows[0]?.n, role).toBe(0);
    }
  });

  it('never grants DELETE on sessions or their secret history, and blocks it by trigger too', async () => {
    await asApi(A, async () => {
      await expectError(`DELETE FROM iam.auth_session`, /permission denied/);
      await expectError(`DELETE FROM iam.auth_session_secret`, /permission denied/);
    });
    await inTx(async () => {
      await expectError(`DELETE FROM iam.auth_session WHERE id = $1`, /cannot be deleted/, [SESSION_A]);
      await expectError(`DELETE FROM iam.auth_session_secret WHERE session_id = $1`, /cannot be deleted/, [
        SESSION_A,
      ]);
    });
  });

  it('pins the exact definer function set: resolver-owned, pinned search_path, executable only by app_api', async () => {
    const { rows } = await client.query<{
      proname: string;
      owner: string;
      prosecdef: boolean;
      config: string[] | null;
      api: boolean;
      public: boolean;
      others: boolean;
    }>(
      `SELECT p.proname, pg_get_userbyid(p.proowner) AS owner, p.prosecdef, p.proconfig AS config,
              has_function_privilege('app_api', p.oid, 'EXECUTE') AS api,
              has_function_privilege('public', p.oid, 'EXECUTE') AS public,
              (has_function_privilege('app_worker', p.oid, 'EXECUTE') OR has_function_privilege('app_ingress', p.oid, 'EXECUTE')
               OR has_function_privilege('app_field', p.oid, 'EXECUTE') OR has_function_privilege('app_portal', p.oid, 'EXECUTE')
               OR has_function_privilege('app_reporting', p.oid, 'EXECUTE') OR has_function_privilege('app_relay', p.oid, 'EXECUTE')) AS others
       FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'iam' AND p.prosecdef ORDER BY p.proname`,
    );
    const callable = [
      'auth_admin_set_password',
      'auth_get_credential',
      'auth_mfa_record_outcome',
      'auth_mfa_state',
      'auth_record_login_outcome',
      'auth_record_platform_event',
      'auth_recovery_consume',
      'auth_recovery_replace',
      'auth_resolve_login',
      'auth_set_own_password',
      'auth_totp_activate',
      'auth_totp_begin',
      'auth_totp_consume_step',
      'auth_totp_get',
      'auth_totp_revoke',
      'auth_upgrade_password_hash',
      'auth_user_state',
    ];
    const helpers = ['auth_assert_exclusive_member', 'auth_assert_member'];
    expect(rows.map((r) => r.proname)).toEqual([...callable, ...helpers].sort());
    for (const r of rows) {
      expect(r.owner, r.proname).toBe('tos_resolver');
      expect(r.config, r.proname).toEqual(['search_path=pg_catalog']);
      expect(r.public, r.proname).toBe(false);
      expect(r.others, r.proname).toBe(false);
      expect(r.api, r.proname).toBe(callable.includes(r.proname));
    }
  });

  it('keeps the resolver role unable to log in, own tables or hold BYPASSRLS', async () => {
    const { rows } = await client.query<{ rolcanlogin: boolean; rolbypassrls: boolean; rolsuper: boolean }>(
      `SELECT rolcanlogin, rolbypassrls, rolsuper FROM pg_roles WHERE rolname = 'tos_resolver'`,
    );
    expect(rows).toEqual([{ rolcanlogin: false, rolbypassrls: false, rolsuper: false }]);
    const owned = await client.query(
      `SELECT 1 FROM pg_class c JOIN pg_roles r ON r.oid = c.relowner WHERE r.rolname = 'tos_resolver'`,
    );
    expect(owned.rowCount).toBe(0);
    const create = await client.query<{ c: boolean }>(
      `SELECT has_schema_privilege('tos_resolver', 'iam', 'CREATE') AS c`,
    );
    expect(create.rows[0]?.c).toBe(false);
  });
});

describe('M1-B definer functions: tenant context and membership are mandatory', () => {
  const call = (sql: string, params: unknown[] = []) => client.query(sql, params);

  it('refuses post-login functions without a tenant context', async () => {
    await asApi(null, async () => {
      await expectError('SELECT * FROM iam.auth_user_state($1)', /tenant context is not set/, [USER_A]);
      await expectError('SELECT * FROM iam.auth_mfa_state($1)', /tenant context is not set/, [USER_A]);
      await expectError('SELECT * FROM iam.auth_get_credential($1)', /tenant context is not set/, [USER_A]);
      await expectError('SELECT iam.auth_set_own_password($1, $2)', /tenant context is not set/, [
        USER_A,
        HASH,
      ]);
      await expectError('SELECT iam.auth_totp_revoke($1, false)', /tenant context is not set/, [USER_A]);
    });
  });

  it('refuses identities that are not members of the tenant context (no cross-tenant reach)', async () => {
    await asApi(A, async () => {
      await expectError('SELECT * FROM iam.auth_mfa_state($1)', /not a member/, [USER_B]);
      await expectError('SELECT * FROM iam.auth_get_credential($1)', /not a member/, [USER_B]);
      await expectError('SELECT iam.auth_set_own_password($1, $2)', /not a member/, [USER_B, HASH]);
      await expectError('SELECT iam.auth_admin_set_password($1, $2)', /not a member/, [USER_B, HASH]);
      await expectError('SELECT iam.auth_totp_begin($1, $2, $3, $4)', /not a member/, [
        USER_B,
        id(0x500),
        Buffer.alloc(40),
        'k1',
      ]);
      await expectError('SELECT iam.auth_recovery_consume($1, $2)', /not a member/, [
        USER_B,
        Buffer.alloc(32),
      ]);
      expect((await call('SELECT * FROM iam.auth_user_state($1)', [USER_B])).rowCount).toBe(0); // removed member: nothing, not an error
      expect((await call('SELECT * FROM iam.auth_user_state($1)', [USER_A])).rows[0]).toMatchObject({
        user_status: 'ACTIVE',
        tenant_status: 'ACTIVE',
      });
    });
  });

  it('refuses administrative resets of an identity that belongs to more than one tenant', async () => {
    await asApi(A, async () => {
      await expectError('SELECT iam.auth_admin_set_password($1, $2)', /another tenant/, [USER_BOTH, HASH]);
      await expectError('SELECT iam.auth_totp_revoke($1, true)', /another tenant/, [USER_BOTH]);
      await call('SELECT iam.auth_admin_set_password($1, $2)', [USER_A, HASH]); // exclusive member: allowed
      expect((await call('SELECT iam.auth_totp_revoke($1, false)', [USER_BOTH])).rowCount).toBe(1); // self-service is fine
    });
  });

  it('resolves a login only for an ACTIVE member of the named tenant', async () => {
    await asApi(null, async () => {
      const ok = await call('SELECT * FROM iam.auth_resolve_login($1, $2)', ['a@example.test', 'tenant-a']);
      expect(ok.rows).toHaveLength(1);
      expect(ok.rows[0]).toMatchObject({ user_account_id: USER_A, tenant_id: A, locked: false });
      for (const [email, slug] of [
        ['a@example.test', 'tenant-b'],
        ['b@example.test', 'tenant-a'],
        ['nobody@example.test', 'tenant-a'],
        ['a@example.test', 'nope'],
      ])
        expect(
          (await call('SELECT * FROM iam.auth_resolve_login($1, $2)', [email, slug])).rowCount,
          `${email}@${slug}`,
        ).toBe(0);
    });
  });

  it('applies the TOTP replay rule atomically and consumes recovery codes once', async () => {
    const factor = id(0x600);
    await asApi(A, async () => {
      await call('SELECT iam.auth_totp_begin($1,$2,$3,$4)', [USER_A, factor, Buffer.alloc(60, 1), 'k1']);
      expect(
        (
          await call('SELECT iam.auth_totp_activate($1,$2,$3,$4) AS ok', [
            USER_A,
            factor,
            100,
            [Buffer.alloc(32, 7)],
          ])
        ).rows[0]?.ok,
      ).toBe(true);
      const consume = async (step: number) =>
        (await call('SELECT iam.auth_totp_consume_step($1,$2,$3) AS ok', [USER_A, factor, step])).rows[0]?.ok;
      expect(await consume(100)).toBe(false); // same step as the confirmation
      expect(await consume(99)).toBe(false); // earlier step
      expect(await consume(101)).toBe(true);
      expect(await consume(101)).toBe(false); // replay
      const rc = async () =>
        (await call('SELECT iam.auth_recovery_consume($1,$2) AS ok', [USER_A, Buffer.alloc(32, 7)])).rows[0]
          ?.ok;
      expect(await rc()).toBe(true);
      expect(await rc()).toBe(false);
      await expectError('SELECT iam.auth_totp_begin($1,$2,$3,$4)', /already active/, [
        USER_A,
        id(0x601),
        Buffer.alloc(60, 1),
        'k1',
      ]);
    });
  });
});

describe('M1-B integrity guards', () => {
  it('keeps session identity immutable, revocation final and assurance monotonic', async () => {
    await inTx(async () => {
      await expectError(`UPDATE iam.auth_session SET tenant_id = $2 WHERE id = $1`, /immutable|foreign key/, [
        SESSION_A,
        B,
      ]);
      await expectError(
        `UPDATE iam.auth_session SET user_account_id = $2 WHERE id = $1`,
        /immutable|foreign key/,
        [SESSION_A, USER_B],
      );
      await expectError(
        `UPDATE iam.auth_session SET created_at = created_at - interval '1 day' WHERE id = $1`,
        /immutable/,
        [SESSION_A],
      );
      await expectError(
        `UPDATE iam.auth_session SET absolute_expires_at = created_at + interval '8 days' WHERE id = $1`,
        /capped/,
        [SESSION_A],
      );
      await client.query(
        `UPDATE iam.auth_session SET status = 'REVOKED', revoked_at = now(), revoked_reason = 'LOGOUT' WHERE id = $1`,
        [SESSION_B],
      );
      await expectError(
        `UPDATE iam.auth_session SET status = 'ACTIVE', revoked_at = NULL, revoked_reason = NULL WHERE id = $1`,
        /stays revoked/,
        [SESSION_B],
      );
      await client.query(
        `UPDATE iam.auth_session SET assurance = 'MFA', mfa_verified_at = now() WHERE id = $1`,
        [SESSION_A],
      );
      await expectError(
        `UPDATE iam.auth_session SET assurance = 'PASSWORD', mfa_verified_at = NULL WHERE id = $1`,
        /downgraded/,
        [SESSION_A],
      );
    });
  });

  it('keeps retired secrets retired and secret hashes immutable', async () => {
    await inTx(async () => {
      await expectError(
        `UPDATE iam.auth_session_secret SET secret_hash = decode(repeat('00',32),'hex') WHERE session_id = $1`,
        /immutable/,
        [SESSION_A],
      );
      await client.query(
        `UPDATE iam.auth_session_secret SET status = 'RETIRED', retired_at = now() WHERE session_id = $1`,
        [SESSION_A],
      );
      await expectError(
        `UPDATE iam.auth_session_secret SET status = 'CURRENT', retired_at = NULL WHERE session_id = $1`,
        /never become current|check/,
        [SESSION_A],
      );
    });
  });

  it('allows only one current secret per session', async () => {
    await inTx(async () => {
      await expectError(
        `INSERT INTO iam.auth_session_secret (tenant_id, session_id, secret_hash, status) VALUES ($1,$2,decode(repeat('11',32),'hex'),'CURRENT')`,
        /one_current/,
        [A, SESSION_A],
      );
      await client.query(
        `UPDATE iam.auth_session_secret SET status = 'RETIRED', retired_at = now() WHERE session_id = $1`,
        [SESSION_A],
      );
      await client.query(
        `INSERT INTO iam.auth_session_secret (tenant_id, session_id, secret_hash, status) VALUES ($1,$2,decode(repeat('11',32),'hex'),'CURRENT')`,
        [A, SESSION_A],
      );
      await expectError(
        `INSERT INTO iam.auth_session_secret (tenant_id, session_id, secret_hash, status) VALUES ($1,$2,decode(repeat('22',32),'hex'),'CURRENT')`,
        /duplicate key|one_current/,
        [A, SESSION_A],
      );
    });
  });

  it('keeps the pre-tenant platform audit append-only and restricted to auth actions', async () => {
    await inTx(async () => {
      await client.query(
        `SELECT iam.auth_record_platform_event('auth.login.failed', NULL, 'auth.login', NULL, $1, $1, '{"reason":"x"}')`,
        [id(0x800)],
      );
      await expectError(`UPDATE audit.platform_event SET action = 'auth.x'`, /append-only/);
      await expectError(`DELETE FROM audit.platform_event`, /append-only/);
      await expectError(`TRUNCATE audit.platform_event`, /append-only/);
      await expectError(
        `SELECT iam.auth_record_platform_event('billing.paid', NULL, 'x', NULL, $1, $1, '{}')`,
        /check/,
        [id(0x801)],
      );
    });
  });

  it('constrains credentials and TOTP factors', async () => {
    await inTx(async () => {
      await expectError(
        `UPDATE iam.user_credential SET password_hash = 'plaintext-password' WHERE user_account_id = $1`,
        /check/,
        [USER_A],
      );
      await expectError(
        `INSERT INTO iam.mfa_totp_factor (id, user_account_id, status, secret_ciphertext, key_id) VALUES ($1,$2,'ACTIVE',decode(repeat('aa',40),'hex'),'k')`,
        /check/,
        [id(0x900), USER_A],
      );
      await expectError(
        `INSERT INTO iam.mfa_totp_factor (id, user_account_id, status, secret_ciphertext, key_id) VALUES ($1,$2,'PENDING',decode('aa','hex'),'k')`,
        /check/,
        [id(0x901), USER_A],
      );
    });
  });

  it('adds the MFA flags with a safe default', async () => {
    const { rows } = await client.query<{ table_name: string; column_default: string }>(
      `SELECT table_name, column_default FROM information_schema.columns
       WHERE table_schema = 'iam' AND column_name = 'requires_mfa' ORDER BY table_name`,
    );
    expect(rows).toEqual([
      { table_name: 'permission', column_default: 'false' },
      { table_name: 'role', column_default: 'false' },
    ]);
  });
});
