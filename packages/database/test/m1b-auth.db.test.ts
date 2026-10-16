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

const asApi = <T>(tenant: string | null, fn: () => Promise<T>) => asRole('app_api', tenant, fn);
const asAuth = <T>(tenant: string | null, fn: () => Promise<T>) => asRole('app_auth', tenant, fn);

async function inTx<T>(fn: () => Promise<T>): Promise<T> {
  await client.query('BEGIN');
  try {
    return await fn();
  } finally {
    await client.query('ROLLBACK');
  }
}

async function asRole<T>(role: string, tenant: string | null, fn: () => Promise<T>): Promise<T> {
  await client.query('BEGIN');
  try {
    await client.query(`SET LOCAL ROLE ${role}`);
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

  it('isolates sessions and secrets per tenant for every operation and fails closed without context (FORCE RLS binds the resolver role too)', async () => {
    await asRole('tos_resolver', A, async () => {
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
    await asRole('tos_resolver', null, async () => {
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

const CALLABLE = [
  'auth_admin_reset_mfa',
  'auth_admin_set_password',
  'auth_credential_get',
  'auth_mfa_complete_recovery',
  'auth_mfa_complete_totp',
  'auth_mfa_failure',
  'auth_password_change',
  'auth_password_failure',
  'auth_record_login_failure',
  'auth_record_platform_failure',
  'auth_recovery_regenerate',
  'auth_resolve_login',
  'auth_session_authenticate',
  'auth_session_issue',
  'auth_session_logout',
  'auth_session_revoke',
  'auth_session_rotate',
  'auth_sessions_revoke_user',
  'auth_totp_begin',
  'auth_totp_confirm',
  'auth_totp_factor_get',
  'auth_totp_revoke_self',
];
const HELPERS = [
  '_auth_admin_gate',
  '_auth_audit',
  '_auth_check_session',
  '_auth_end_user_sessions',
  '_auth_has_permission',
  '_auth_is_privileged',
  '_auth_new_secret',
  '_auth_revoke_session',
  '_auth_rotate_secret',
  '_auth_upgrade_to_mfa',
];

describe('M1-B privileges: authentication state is reachable only through app_auth definer functions', () => {
  it('gives NO runtime role any direct access to sessions, secrets, credentials, factors, recovery codes or platform audit', async () => {
    const tables = [
      'iam.auth_session',
      'iam.auth_session_secret',
      'iam.user_credential',
      'iam.mfa_totp_factor',
      'iam.mfa_recovery_code',
      'audit.platform_event',
    ];
    for (const role of [
      'app_api',
      'app_auth',
      'app_worker',
      'app_ingress',
      'app_field',
      'app_portal',
      'app_reporting',
      'app_relay',
    ]) {
      const { rows } = await client.query<{ t: string; priv: string; ok: boolean }>(
        `SELECT t, priv, has_table_privilege($1, t, priv) AS ok
         FROM unnest($2::text[]) AS t CROSS JOIN unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) AS priv`,
        [role, tables],
      );
      expect(
        rows.filter((r) => r.ok),
        role,
      ).toEqual([]);
    }
    await asApi(A, async () => {
      for (const t of tables) {
        await expectError(`SELECT * FROM ${t}`, /permission denied/);
        await expectError(`DELETE FROM ${t}`, /permission denied/);
      }
      await expectError(`UPDATE iam.user_credential SET password_hash = 'x'`, /permission denied/);
      await expectError(`SELECT sessions_valid_after FROM iam.user_account`, /permission denied/);
      await expectError(`UPDATE iam.user_account SET sessions_valid_after = now()`, /permission denied/);
    });
    await asAuth(A, async () => {
      await expectError('SELECT * FROM iam.auth_session', /permission denied/);
      await expectError('SELECT * FROM audit.event', /permission denied/);
      await expectError('SELECT * FROM iam.entity_membership', /permission denied/);
    });
  });

  it('never grants DELETE on sessions or their secret history, and blocks it by trigger too', async () => {
    await inTx(async () => {
      await expectError(`DELETE FROM iam.auth_session WHERE id = $1`, /cannot be deleted/, [SESSION_A]);
      await expectError(`DELETE FROM iam.auth_session_secret WHERE session_id = $1`, /cannot be deleted/, [
        SESSION_A,
      ]);
    });
  });

  it('pins the exact definer function set: resolver-owned, pinned search_path, EXECUTE for app_auth only, helpers for nobody', async () => {
    const { rows } = await client.query<{
      proname: string;
      owner: string;
      prosecdef: boolean;
      config: string[] | null;
      auth: boolean;
      api: boolean;
      public: boolean;
      others: boolean;
    }>(
      `SELECT p.proname, pg_get_userbyid(p.proowner) AS owner, p.prosecdef, p.proconfig AS config,
              has_function_privilege('app_auth', p.oid, 'EXECUTE') AS auth,
              has_function_privilege('app_api', p.oid, 'EXECUTE') AS api,
              has_function_privilege('public', p.oid, 'EXECUTE') AS public,
              (has_function_privilege('app_worker', p.oid, 'EXECUTE') OR has_function_privilege('app_ingress', p.oid, 'EXECUTE')
               OR has_function_privilege('app_field', p.oid, 'EXECUTE') OR has_function_privilege('app_portal', p.oid, 'EXECUTE')
               OR has_function_privilege('app_reporting', p.oid, 'EXECUTE') OR has_function_privilege('app_relay', p.oid, 'EXECUTE')) AS others
       FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'iam' AND p.prosecdef ORDER BY p.proname`,
    );
    expect(rows.map((r) => r.proname)).toEqual([...CALLABLE, ...HELPERS].sort());
    for (const r of rows) {
      expect(r.owner, r.proname).toBe('tos_resolver');
      expect(r.config, r.proname).toEqual(['search_path=pg_catalog']);
      expect(r.public, r.proname).toBe(false);
      expect(r.api, r.proname).toBe(false); // the business surface may call nothing
      expect(r.others, r.proname).toBe(false);
      expect(r.auth, r.proname).toBe(CALLABLE.includes(r.proname));
    }
  });

  it('keeps the resolver role unable to log in, own tables or hold BYPASSRLS', async () => {
    const { rows } = await client.query<{ rolcanlogin: boolean; rolbypassrls: boolean; rolsuper: boolean }>(
      `SELECT rolcanlogin, rolbypassrls, rolsuper FROM pg_roles WHERE rolname IN ('tos_resolver')`,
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
    const auth = await client.query<{
      rolcanlogin: boolean;
      rolbypassrls: boolean;
      rolsuper: boolean;
      rolinherit: boolean;
    }>(`SELECT rolcanlogin, rolbypassrls, rolsuper, rolinherit FROM pg_roles WHERE rolname = 'app_auth'`);
    expect(auth.rows).toEqual([
      { rolcanlogin: true, rolbypassrls: false, rolsuper: false, rolinherit: false },
    ]);
  });

  it('resolves a login only for an ACTIVE member of the named tenant, and only for app_auth', async () => {
    await asApi(null, async () => {
      await expectError('SELECT * FROM iam.auth_resolve_login($1, $2)', /permission denied/, [
        'a@example.test',
        'tenant-a',
      ]);
    });
    await asAuth(null, async () => {
      const ok = await client.query('SELECT * FROM iam.auth_resolve_login($1, $2)', [
        'a@example.test',
        'tenant-a',
      ]);
      expect(ok.rows).toHaveLength(1);
      expect(ok.rows[0]).toMatchObject({ user_account_id: USER_A, tenant_id: A });
      for (const [email, slug] of [
        ['a@example.test', 'tenant-b'],
        ['b@example.test', 'tenant-a'],
        ['nobody@example.test', 'tenant-a'],
        ['a@example.test', 'nope'],
      ])
        expect(
          (await client.query('SELECT * FROM iam.auth_resolve_login($1, $2)', [email, slug])).rowCount,
          `${email}@${slug}`,
        ).toBe(0);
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
        `INSERT INTO audit.platform_event (action, subject_type, request_id, correlation_id) VALUES ('auth.login.failed', 'auth.login', $1, $1)`,
        [id(0x800)],
      );
      await expectError(`UPDATE audit.platform_event SET action = 'auth.x'`, /append-only/);
      await expectError(`DELETE FROM audit.platform_event`, /append-only/);
      await expectError(`TRUNCATE audit.platform_event`, /append-only/);
      await expectError(
        `INSERT INTO audit.platform_event (action, subject_type, request_id, correlation_id) VALUES ('billing.paid', 'x', $1, $1)`,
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
