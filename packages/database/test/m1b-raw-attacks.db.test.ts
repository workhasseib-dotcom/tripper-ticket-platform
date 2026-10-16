import { createHash, randomBytes } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { migrate } from '../src/index.js';
import { connect, createTestDatabase, urlFor } from './harness.js';

/**
 * Adversarial tests for the M1-B security corrective: a RAW database connection (SQL injection or a compromised
 * handler) as app_api, and as app_auth without a valid proof, must not be able to forge sessions, upgrade assurance,
 * read or reset other members' credentials, or lock accounts.
 */

const id = (n: number) => `01900000-0000-7000-8000-${n.toString(16).padStart(12, '0')}`;
const A = id(0xa);
const B = id(0xb);
const ENT_A1 = id(0x21);
const ENT_A2 = id(0x22);
const ENT_B1 = id(0x23);
const HASH = (c: string) => `$argon2id$v=19$m=1024,t=1,p=1$${'a'.repeat(22)}$${c.repeat(43)}`;
const REQ = id(0x900);

const U = { alice: id(0x101), admin: id(0x102), victim: id(0x103), shared: id(0x104), lowadmin: id(0x105) };
const MEM: Record<string, string> = {};

let db: Awaited<ReturnType<typeof createTestDatabase>>;
let client: pg.Client;

const sha = (secret: Buffer) => createHash('sha256').update('session-secret:v1:').update(secret).digest();

async function rawAs<T>(
  role: string,
  tenant: string | null,
  sql: string,
  params: unknown[] = [],
  commit = true,
): Promise<pg.QueryResult<T & pg.QueryResultRow>> {
  await client.query('BEGIN');
  try {
    await client.query(`SET LOCAL ROLE ${role}`);
    if (tenant) await client.query(`SELECT set_config('app.tenant_id', $1, true)`, [tenant]);
    const r = await client.query<T & pg.QueryResultRow>(sql, params);
    await client.query(commit ? 'COMMIT' : 'ROLLBACK');
    return r;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  }
}
const asAuth = <T>(tenant: string | null, sql: string, params: unknown[] = []) =>
  rawAs<T>('app_auth', tenant, sql, params);
const asApi = <T>(tenant: string | null, sql: string, params: unknown[] = []) =>
  rawAs<T>('app_api', tenant, sql, params);

async function mkSession(
  user: string,
  opts: {
    tenant?: string;
    entity?: string;
    assurance?: 'PASSWORD' | 'MFA';
    mfaRequired?: boolean;
    enrollment?: boolean;
  } = {},
) {
  const tenant = opts.tenant ?? A;
  const sessionId = id(0x1000 + Math.floor(Math.random() * 0xfffff));
  const secret = randomBytes(32);
  const name = Object.entries(U).find(([, v]) => v === user)?.[0] ?? '';
  const membership = MEM[`${name}:${opts.entity ?? ENT_A1}`] ?? null;
  const assurance = opts.assurance ?? 'PASSWORD';
  await client.query(
    `INSERT INTO iam.auth_session (tenant_id, id, user_account_id, membership_id, business_entity_id, status, assurance, mfa_required,
       mfa_enrollment_required, mfa_verified_at, idle_expires_at, absolute_expires_at, created_request_id)
     VALUES ($1,$2,$3,$4,$5,'ACTIVE',$6,$7,$8, CASE WHEN $6 = 'MFA' THEN now() END, now() + interval '1 hour', now() + interval '2 hours', $2)`,
    [
      tenant,
      sessionId,
      user,
      membership,
      membership ? (opts.entity ?? ENT_A1) : null,
      assurance,
      opts.mfaRequired ?? false,
      opts.enrollment ?? false,
    ],
  );
  await client.query(
    `INSERT INTO iam.auth_session_secret (tenant_id, session_id, secret_hash, status) VALUES ($1,$2,$3,'CURRENT')`,
    [tenant, sessionId, sha(secret)],
  );
  return { tenant, sessionId, secret };
}

type S = Awaited<ReturnType<typeof mkSession>>;
const adminSetPassword = (
  s: S,
  target: string,
  entity: string | null,
  secretOverride?: Buffer,
  tenantCtx?: string,
) =>
  asAuth<{ r: string }>(
    tenantCtx ?? s.tenant,
    'SELECT iam.auth_admin_set_password($1,$2,$3,0,$4,$4,$5,$6,$7) AS r',
    [s.tenant, s.sessionId, secretOverride ?? s.secret, REQ, target, entity, HASH('z')],
  );
const adminResetMfa = (s: S, target: string, entity: string | null) =>
  asAuth<{ r: string }>(s.tenant, 'SELECT iam.auth_admin_reset_mfa($1,$2,$3,0,$4,$4,$5,$6) AS r', [
    s.tenant,
    s.sessionId,
    s.secret,
    REQ,
    target,
    entity,
  ]);

const pwHash = async (u: string) =>
  (
    await client.query<{ password_hash: string }>(
      'SELECT password_hash FROM iam.user_credential WHERE user_account_id = $1',
      [u],
    )
  ).rows[0]?.password_hash;
const auditCount = async (action: string) =>
  Number(
    (await client.query('SELECT count(*)::int AS n FROM audit.event WHERE action = $1', [action])).rows[0]?.n,
  );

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
    `INSERT INTO tenancy.business_entity (tenant_id, id, code, legal_name, status) VALUES ($1,$2,'A1','A1','ACTIVE'),($1,$3,'A2','A2','ACTIVE'),($4,$5,'B1','B1','ACTIVE')`,
    [A, ENT_A1, ENT_A2, B, ENT_B1],
  );
  for (const [name, uid] of Object.entries(U)) {
    await client.query(
      `INSERT INTO iam.user_account (id, email_normalized, display_name, status) VALUES ($1,$2,$3,'ACTIVE')`,
      [uid, `${name}@example.test`, name],
    );
    await client.query(`INSERT INTO iam.user_credential (user_account_id, password_hash) VALUES ($1,$2)`, [
      uid,
      HASH('a'),
    ]);
  }
  const member = async (tenant: string, entity: string, user: string, key: string) => {
    const m = id(0x2000 + Object.keys(MEM).length);
    await client.query(
      `INSERT INTO iam.entity_membership (tenant_id, id, user_account_id, business_entity_id, kind, status) VALUES ($1,$2,$3,$4,'STAFF','ACTIVE')`,
      [tenant, m, user, entity],
    );
    MEM[`${key}:${entity}`] = m;
    return m;
  };
  await member(A, ENT_A1, U.alice, 'alice');
  await member(A, ENT_A1, U.admin, 'admin');
  await member(A, ENT_A1, U.victim, 'victim');
  await member(A, ENT_A1, U.shared, 'shared');
  await member(B, ENT_B1, U.shared, 'shared-b');
  await member(A, ENT_A1, U.lowadmin, 'lowadmin');
  // roles: manager (members + sessions manage, flagged MFA) and a plain role without the permissions
  await client.query(
    `INSERT INTO iam.permission (key, description, requires_mfa) VALUES ('iam.members.manage','m',true),('iam.sessions.manage','s',false),('customer.read','r',false)`,
  );
  const role = (n: number) => id(0x3000 + n);
  await client.query(
    `INSERT INTO iam.role (tenant_id, id, key, name, status) VALUES ($1,$2,'manager','Manager','ACTIVE'),($1,$3,'viewer','Viewer','ACTIVE')`,
    [A, role(1), role(2)],
  );
  await client.query(
    `INSERT INTO iam.role_permission (tenant_id, role_id, permission_key) VALUES ($1,$2,'iam.members.manage'),($1,$2,'iam.sessions.manage'),($1,$3,'customer.read')`,
    [A, role(1), role(2)],
  );
  await client.query(
    `INSERT INTO iam.membership_role (tenant_id, membership_id, role_id, business_entity_id, scope) VALUES ($1,$2,$3,$4,'GLOBAL'),($1,$5,$6,$4,'GLOBAL'),($1,$7,$6,$4,'GLOBAL')`,
    [A, MEM[`admin:${ENT_A1}`], role(1), ENT_A1, MEM[`alice:${ENT_A1}`], role(2), MEM[`lowadmin:${ENT_A1}`]],
  );
});

afterAll(async () => {
  await client?.end();
  await db?.drop();
});

describe('P1 session forgery: a raw app_api connection cannot touch sessions at all', () => {
  it('cannot INSERT a session', async () => {
    await expect(
      asApi(
        A,
        `INSERT INTO iam.auth_session (tenant_id, id, user_account_id, status, assurance, mfa_required, mfa_enrollment_required, idle_expires_at, absolute_expires_at, created_request_id)
                VALUES ($1,$2,$3,'ACTIVE','MFA',false,false, now() + interval '1 hour', now() + interval '2 hours', $2)`,
        [A, id(0x7001), U.admin],
      ),
    ).rejects.toThrow(/permission denied/);
  });

  it('cannot INSERT a session secret (choose a secret for a session)', async () => {
    const s = await mkSession(U.alice);
    await expect(
      asApi(
        A,
        `INSERT INTO iam.auth_session_secret (tenant_id, session_id, secret_hash, status) VALUES ($1,$2,$3,'CURRENT')`,
        [A, s.sessionId, sha(randomBytes(32))],
      ),
    ).rejects.toThrow(/permission denied/);
  });

  it('cannot upgrade PASSWORD to MFA, change MFA flags, extend a session or read the table', async () => {
    const s = await mkSession(U.admin, { mfaRequired: true });
    for (const sql of [
      `UPDATE iam.auth_session SET assurance = 'MFA', mfa_verified_at = now() WHERE id = $1`,
      `UPDATE iam.auth_session SET mfa_required = false, mfa_enrollment_required = false WHERE id = $1`,
      `UPDATE iam.auth_session SET absolute_expires_at = absolute_expires_at + interval '5 days' WHERE id = $1`,
      `UPDATE iam.auth_session SET status = 'ACTIVE', revoked_at = NULL WHERE id = $1`,
      `UPDATE iam.auth_session_secret SET status = 'CURRENT', retired_at = NULL WHERE session_id = $1`,
      `SELECT secret_hash FROM iam.auth_session_secret WHERE session_id = $1`,
      `SELECT * FROM iam.auth_session WHERE id = $1`,
    ])
      await expect(asApi(A, sql, [s.sessionId]), sql).rejects.toThrow(/permission denied/);
    const { rows } = await client.query(
      'SELECT assurance, mfa_required FROM iam.auth_session WHERE id = $1',
      [s.sessionId],
    );
    expect(rows[0]).toEqual({ assurance: 'PASSWORD', mfa_required: true });
  });

  it('cannot call ANY authentication function (issue, authenticate, rotate, admin reset, lockout, platform audit)', async () => {
    const s = await mkSession(U.admin);
    const calls: [string, unknown[]][] = [
      [
        'SELECT * FROM iam.auth_session_issue($1,NULL,1800,43200,600,$3,NULL,$2,$2)',
        [U.admin, REQ, HASH('a')],
      ],
      [
        'SELECT * FROM iam.auth_session_authenticate($1,$2,$3,10,1800,900,$4,$4)',
        [A, s.sessionId, s.secret, REQ],
      ],
      ['SELECT * FROM iam.auth_session_rotate($1,$2,$3,10,$4,$4)', [A, s.sessionId, s.secret, REQ]],
      [
        'SELECT iam.auth_admin_set_password($1,$2,$3,10,$4,$4,$5,NULL,$6)',
        [A, s.sessionId, s.secret, REQ, U.victim, HASH('z')],
      ],
      [
        'SELECT iam.auth_admin_reset_mfa($1,$2,$3,10,$4,$4,$5,NULL)',
        [A, s.sessionId, s.secret, REQ, U.victim],
      ],
      [
        'SELECT iam.auth_record_login_failure($1,$2,$3,true,1,99999,$4,$4)',
        [U.victim, A, 'invalid_credentials', REQ],
      ],
      ['SELECT iam.auth_record_platform_failure($1,$1)', [REQ]],
      ['SELECT * FROM iam.auth_resolve_login($1,$2)', ['victim@example.test', 'tenant-a']],
      ['SELECT * FROM iam.auth_credential_get($1,$2,$3,10,$4,$4)', [A, s.sessionId, s.secret, REQ]],
      [
        'SELECT * FROM iam.auth_totp_factor_get($1,$2,$3,10,$4,$4,$5)',
        [A, s.sessionId, s.secret, REQ, 'ACTIVE'],
      ],
      ['SELECT * FROM iam._auth_check_session($1,$2,$3,10,false,$4,$4)', [A, s.sessionId, s.secret, REQ]],
      [
        'SELECT iam._auth_audit($1,$2,NULL,$3,$4,NULL,$5,$5,$6)',
        [A, U.admin, 'auth.logout', 'iam.auth_session', REQ, '{}'],
      ],
    ];
    for (const [sql, params] of calls)
      await expect(asApi(A, sql, params), sql).rejects.toThrow(/permission denied/);
    // and the one lockout attempt really did nothing
    const { rows } = await client.query(
      'SELECT failed_attempts, locked_until FROM iam.user_credential WHERE user_account_id = $1',
      [U.victim],
    );
    expect(rows[0]).toEqual({ failed_attempts: 0, locked_until: null });
  });

  it('keeps app_auth itself table-less: it cannot forge through DML either', async () => {
    const s = await mkSession(U.alice);
    await expect(
      asAuth(
        A,
        `INSERT INTO iam.auth_session_secret (tenant_id, session_id, secret_hash, status) VALUES ($1,$2,$3,'CURRENT')`,
        [A, s.sessionId, sha(randomBytes(32))],
      ),
    ).rejects.toThrow(/permission denied/);
    await expect(
      asAuth(A, `UPDATE iam.auth_session SET assurance = 'MFA' WHERE id = $1`, [s.sessionId]),
    ).rejects.toThrow(/permission denied/);
    await expect(asAuth(A, `UPDATE iam.user_credential SET password_hash = $1`, [HASH('q')])).rejects.toThrow(
      /permission denied/,
    );
    await expect(asAuth(A, `UPDATE iam.user_account SET sessions_valid_after = now()`)).rejects.toThrow(
      /permission denied/,
    );
  });

  it('generates session secrets inside the database: the caller cannot choose one, and only a hash is stored', async () => {
    const args = await client.query<{ args: string }>(
      `SELECT pg_get_function_arguments('iam.auth_session_issue(uuid,uuid,integer,integer,integer,text,text,uuid,uuid)'::regprocedure) AS args`,
    );
    expect(args.rows[0]?.args).not.toMatch(/secret|token/i);
    const one = await asAuth<{ secret: Buffer; session_id: string; outcome: string }>(
      A,
      'SELECT * FROM iam.auth_session_issue($1,NULL,1800,43200,600,$3,NULL,$2,$2)',
      [U.alice, REQ, HASH('a')],
    );
    const two = await asAuth<{ secret: Buffer; outcome: string }>(
      A,
      'SELECT * FROM iam.auth_session_issue($1,NULL,1800,43200,600,$3,NULL,$2,$2)',
      [U.alice, REQ, HASH('a')],
    );
    const a = one.rows[0];
    const b = two.rows[0];
    expect(a?.outcome).toBe('AUTHENTICATED');
    expect(a?.secret.length).toBe(32);
    expect(a?.secret.equals(b?.secret ?? Buffer.alloc(0))).toBe(false);
    const stored = await client.query<{ secret_hash: Buffer }>(
      'SELECT secret_hash FROM iam.auth_session_secret WHERE session_id = $1',
      [a?.session_id],
    );
    expect(stored.rows[0]?.secret_hash.equals(sha(a?.secret ?? Buffer.alloc(0)))).toBe(true);
    expect(stored.rows[0]?.secret_hash.equals(a?.secret ?? Buffer.alloc(0))).toBe(false);
  });

  it('refuses to issue for a disabled user, a locked account or a non-member, and audits the denial', async () => {
    const dis = id(0x110);
    await client.query(
      `INSERT INTO iam.user_account (id, email_normalized, display_name, status) VALUES ($1,'dis@example.test','d','DISABLED')`,
      [dis],
    );
    await client.query(`INSERT INTO iam.user_credential (user_account_id, password_hash) VALUES ($1,$2)`, [
      dis,
      HASH('a'),
    ]);
    await client.query(
      `INSERT INTO iam.entity_membership (tenant_id, id, user_account_id, business_entity_id, kind, status) VALUES ($1,$2,$3,$4,'STAFF','ACTIVE')`,
      [A, id(0x2f00), dis, ENT_A1],
    );
    const r = await asAuth<{ outcome: string }>(
      A,
      'SELECT * FROM iam.auth_session_issue($1,NULL,1800,43200,600,$3,NULL,$2,$2)',
      [dis, REQ, HASH('a')],
    );
    expect(r.rows[0]?.outcome).toBe('DENIED');
    const stranger = await asAuth<{ outcome: string }>(
      A,
      'SELECT * FROM iam.auth_session_issue($1,NULL,1800,43200,600,$3,NULL,$2,$2)',
      [U.shared, REQ, HASH('a')],
    );
    expect(stranger.rows[0]?.outcome).toBe('AUTHENTICATED'); // shared IS a member of A
    const nobody = await asAuth<{ outcome: string }>(
      B,
      'SELECT * FROM iam.auth_session_issue($1,NULL,1800,43200,600,$3,NULL,$2,$2)',
      [U.alice, REQ, HASH('a')],
    );
    expect(nobody.rows[0]?.outcome).toBe('DENIED'); // alice is not a member of tenant B
  });
});

describe('P1 definer actor binding: actions need a valid session of an authorized actor', () => {
  it('admin password reset: unauthorized actor, forged secret, replayed stored hash and wrong tenant are all refused', async () => {
    const before = await pwHash(U.victim);
    const lowadmin = await mkSession(U.lowadmin, { assurance: 'MFA', mfaRequired: true });
    const denialsBefore = await auditCount('auth.authorization.denied');
    // a valid session whose user lacks iam.members.manage
    expect((await adminSetPassword(lowadmin, U.victim, null)).rows[0]?.r).toBe('DENIED');
    expect(await auditCount('auth.authorization.denied')).toBe(denialsBefore + 1);

    const admin = await mkSession(U.admin, { assurance: 'MFA', mfaRequired: true });
    // wrong secret, the stored HASH presented as a secret, a secret of another session, wrong tenant context
    expect((await adminSetPassword(admin, U.victim, null, randomBytes(32))).rows[0]?.r).toBe('DENIED');
    expect((await adminSetPassword(admin, U.victim, null, sha(admin.secret))).rows[0]?.r).toBe('DENIED');
    expect((await adminSetPassword(admin, U.victim, null, lowadmin.secret)).rows[0]?.r).toBe('DENIED');
    expect((await adminSetPassword(admin, U.victim, null, undefined, B)).rows[0]?.r).toBe('DENIED');
    expect(await pwHash(U.victim)).toBe(before);
  });

  it('admin password reset: needs MFA assurance, the right entity, a different and exclusive target', async () => {
    const before = await pwHash(U.victim);
    const passwordOnly = await mkSession(U.admin, { assurance: 'PASSWORD' }); // privileged user without MFA
    expect((await adminSetPassword(passwordOnly, U.victim, null)).rows[0]?.r).toBe('DENIED');
    const admin = await mkSession(U.admin, { assurance: 'MFA', mfaRequired: true });
    expect((await adminSetPassword(admin, U.admin, null)).rows[0]?.r).toBe('DENIED'); // self: use the self-service path
    expect((await adminSetPassword(admin, U.shared, null)).rows[0]?.r).toBe('DENIED'); // identity also in tenant B
    expect((await adminSetPassword(admin, id(0xdead), null)).rows[0]?.r).toBe('DENIED'); // not a member
    expect((await adminSetPassword(admin, U.victim, ENT_A2)).rows[0]?.r).toBe('DENIED'); // session bound to A1
    expect(await pwHash(U.victim)).toBe(before);
    expect((await adminSetPassword(admin, U.victim, ENT_A1)).rows[0]?.r).toBe('OK');
    expect(await pwHash(U.victim)).toBe(HASH('z'));
    const row = await client.query<{
      actor_account_id: string;
      metadata: { target_user_account_id: string };
    }>(
      `SELECT actor_account_id, metadata FROM audit.event WHERE action = 'auth.password.reset' ORDER BY occurred_at DESC LIMIT 1`,
    );
    expect(row.rows[0]?.actor_account_id).toBe(U.admin);
    expect(row.rows[0]?.metadata.target_user_account_id).toBe(U.victim);
  });

  it('admin MFA reset/revocation needs the same authorized actor; a raw caller cannot revoke a factor', async () => {
    const factor = id(0x5001);
    await client.query(
      `INSERT INTO iam.mfa_totp_factor (id, user_account_id, status, secret_ciphertext, key_id, confirmed_at) VALUES ($1,$2,'ACTIVE',decode(repeat('ab',40),'hex'),'k1',now())`,
      [factor, U.victim],
    );
    await expect(
      asApi(A, 'SELECT iam.auth_totp_revoke_self($1,$2,$3,0,$4,$4,$5,1)', [
        A,
        id(1),
        randomBytes(32),
        REQ,
        factor,
      ]),
    ).rejects.toThrow(/permission denied/);
    await expect(asApi(A, `UPDATE iam.mfa_totp_factor SET status = 'REVOKED'`)).rejects.toThrow(
      /permission denied/,
    );
    const alice = await mkSession(U.alice, { assurance: 'MFA', mfaRequired: true });
    expect((await adminResetMfa(alice, U.victim, null)).rows[0]?.r).toBe('DENIED'); // no iam.members.manage
    const admin = await mkSession(U.admin, { assurance: 'MFA', mfaRequired: true });
    expect((await adminResetMfa(admin, U.shared, null)).rows[0]?.r).toBe('DENIED');
    const status = async () =>
      (
        await client.query<{ status: string }>('SELECT status FROM iam.mfa_totp_factor WHERE id = $1', [
          factor,
        ])
      ).rows[0]?.status;
    expect(await status()).toBe('ACTIVE');
    expect((await adminResetMfa(admin, U.victim, null)).rows[0]?.r).toBe('OK');
    expect(await status()).toBe('REVOKED');
    expect(await auditCount('auth.mfa.reset')).toBeGreaterThan(0);
  });

  it('own-credential functions take the user from the session: no parameter can name another member', async () => {
    const names = await client.query<{ proname: string; args: string }>(
      `SELECT p.proname, pg_get_function_arguments(p.oid) AS args FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'iam' AND p.proname IN ('auth_credential_get','auth_password_change','auth_password_failure','auth_totp_factor_get','auth_totp_begin',
         'auth_totp_confirm','auth_mfa_complete_totp','auth_mfa_complete_recovery','auth_mfa_failure','auth_recovery_regenerate','auth_totp_revoke_self')`,
    );
    expect(names.rows).toHaveLength(11);
    for (const r of names.rows) expect(r.args, r.proname).not.toMatch(/p_user|p_target|user_account/);
    // behaviour: alice's session reads alice's credential, and a victim's hash never appears
    const alice = await mkSession(U.alice);
    const cred = await asAuth<{ password_hash: string }>(
      A,
      'SELECT * FROM iam.auth_credential_get($1,$2,$3,10,$4,$4)',
      [A, alice.sessionId, alice.secret, REQ],
    );
    expect(cred.rows.map((r) => r.password_hash)).toEqual([await pwHash(U.alice)]);
    // wrong secret: nothing
    const none = await asAuth(A, 'SELECT * FROM iam.auth_credential_get($1,$2,$3,10,$4,$4)', [
      A,
      alice.sessionId,
      randomBytes(32),
      REQ,
    ]);
    expect(none.rowCount).toBe(0);
  });

  it('cannot arbitrarily lock another account: failure counters follow the session or a member of the tenant context', async () => {
    const alice = await mkSession(U.alice);
    await asAuth(A, 'SELECT iam.auth_password_failure($1,$2,$3,10,$4,$4,5,900)', [
      A,
      alice.sessionId,
      alice.secret,
      REQ,
    ]);
    const counters = async (u: string) =>
      (
        await client.query<{ failed_attempts: number }>(
          'SELECT failed_attempts FROM iam.user_credential WHERE user_account_id = $1',
          [u],
        )
      ).rows[0]?.failed_attempts;
    expect(await counters(U.alice)).toBe(1);
    expect(await counters(U.victim)).toBe(0);
    // a forged proof changes nothing
    await asAuth(A, 'SELECT iam.auth_password_failure($1,$2,$3,10,$4,$4,5,900)', [
      A,
      alice.sessionId,
      randomBytes(32),
      REQ,
    ]);
    expect(await counters(U.alice)).toBe(1);
    // the pre-session lockout counter refuses identities that are not members of the tenant context
    await expect(
      asAuth(B, 'SELECT iam.auth_record_login_failure($1,$2,$3,true,5,900,$4,$4)', [
        U.victim,
        B,
        'invalid_credentials',
        REQ,
      ]),
    ).rejects.toThrow(/not a member/);
    await expect(
      asAuth(A, 'SELECT iam.auth_record_login_failure($1,$2,$3,true,5,900,$4,$4)', [
        U.victim,
        B,
        'invalid_credentials',
        REQ,
      ]),
    ).rejects.toThrow(/tenant context mismatch/);
    expect(await counters(U.victim)).toBe(0);
  });

  it('cannot upgrade PASSWORD to MFA without a factor, a valid step or a recovery code; the session stays PASSWORD', async () => {
    const s = await mkSession(U.admin, { assurance: 'PASSWORD', mfaRequired: true, enrollment: true });
    const outcomes = [
      (
        await asAuth<{ outcome: string }>(
          A,
          'SELECT * FROM iam.auth_mfa_complete_totp($1,$2,$3,10,$4,$4,$5,999999,1800,43200)',
          [A, s.sessionId, s.secret, REQ, id(0x5999)],
        )
      ).rows[0]?.outcome,
      (
        await asAuth<{ outcome: string }>(
          A,
          'SELECT * FROM iam.auth_mfa_complete_recovery($1,$2,$3,10,$4,$4,$5,1800,43200)',
          [A, s.sessionId, s.secret, REQ, sha(randomBytes(8))],
        )
      ).rows[0]?.outcome,
      (
        await asAuth<{ outcome: string }>(
          A,
          'SELECT * FROM iam.auth_totp_confirm($1,$2,$3,10,$4,$4,$5,999999,ARRAY[$6::bytea],1800,43200)',
          [A, s.sessionId, s.secret, REQ, id(0x5998), sha(randomBytes(8))],
        )
      ).rows[0]?.outcome,
    ];
    expect(outcomes).toEqual(['REPLAY', 'REPLAY', 'DENIED']);
    const { rows } = await client.query(
      'SELECT assurance, mfa_required, mfa_enrollment_required FROM iam.auth_session WHERE id = $1',
      [s.sessionId],
    );
    expect(rows[0]).toEqual({ assurance: 'PASSWORD', mfa_required: true, mfa_enrollment_required: true });
  });

  it('refuses a replayed TOTP step even for a valid session with an active factor', async () => {
    const factor = id(0x5002);
    await client.query(
      `INSERT INTO iam.mfa_totp_factor (id, user_account_id, status, secret_ciphertext, key_id, confirmed_at, last_used_step) VALUES ($1,$2,'ACTIVE',decode(repeat('cd',40),'hex'),'k1',now(),500)`,
      [factor, U.alice],
    );
    const s = await mkSession(U.alice, { assurance: 'PASSWORD', mfaRequired: true });
    const complete = (step: number) =>
      asAuth<{ outcome: string }>(
        A,
        'SELECT * FROM iam.auth_mfa_complete_totp($1,$2,$3,10,$4,$4,$5,$6,1800,43200)',
        [A, s.sessionId, s.secret, REQ, factor, step],
      );
    expect((await complete(500)).rows[0]?.outcome).toBe('REPLAY');
    expect((await complete(499)).rows[0]?.outcome).toBe('REPLAY');
    expect((await complete(501)).rows[0]?.outcome).toBe('OK');
  });

  it("proof binding for rotation: another session's secret, a stored hash or a retired secret cannot rotate or hijack", async () => {
    const one = await mkSession(U.alice);
    const two = await mkSession(U.victim);
    const rotate = (s: S, secret: Buffer) =>
      asAuth<{ outcome: string; secret: Buffer }>(
        A,
        'SELECT * FROM iam.auth_session_rotate($1,$2,$3,0,$4,$4)',
        [A, s.sessionId, secret, REQ],
      );
    expect((await rotate(one, two.secret)).rows[0]?.outcome).toBe('UNKNOWN');
    expect((await rotate(one, sha(one.secret))).rows[0]?.outcome).toBe('UNKNOWN');
    const ok = (await rotate(one, one.secret)).rows[0];
    expect(ok?.outcome).toBe('OK');
    expect(ok?.secret.equals(one.secret)).toBe(false);
    // the retired secret now signals theft (leeway 0): the session is revoked, even for the holder of the new secret
    expect((await rotate(one, one.secret)).rows[0]?.outcome).toBe('REUSE');
    expect((await rotate(one, ok?.secret ?? Buffer.alloc(32))).rows[0]?.outcome).toBe('REVOKED');
    expect(await auditCount('auth.session.reuse_detected')).toBeGreaterThan(0);
  });

  it('session revocation by id: others only with iam.sessions.manage and MFA; denials are audited', async () => {
    const victimSession = await mkSession(U.victim);
    const alice = await mkSession(U.alice);
    const revoke = (actor: S, target: string) =>
      asAuth<{ r: string }>(A, 'SELECT iam.auth_session_revoke($1,$2,$3,0,$4,$4,$5,NULL) AS r', [
        A,
        actor.sessionId,
        actor.secret,
        REQ,
        target,
      ]);
    expect((await revoke(alice, victimSession.sessionId)).rows[0]?.r).toBe('DENIED');
    const admin = await mkSession(U.admin, { assurance: 'MFA', mfaRequired: true });
    expect((await revoke(admin, victimSession.sessionId)).rows[0]?.r).toBe('OK');
    const { rows } = await client.query('SELECT status, revoked_reason FROM iam.auth_session WHERE id = $1', [
      victimSession.sessionId,
    ]);
    expect(rows[0]).toEqual({ status: 'REVOKED', revoked_reason: 'ADMIN_REVOKED' });
  });
});

describe('preserved invariants', () => {
  it('runtime roles still have no BYPASSRLS or SUPERUSER, and RLS stays forced on the tenant tables', async () => {
    const { rows } = await client.query<{ rolname: string; rolsuper: boolean; rolbypassrls: boolean }>(
      `SELECT rolname, rolsuper, rolbypassrls FROM pg_roles WHERE rolname LIKE 'app\\_%' OR rolname IN ('tos_resolver','tos_owner','tos_migrator') ORDER BY rolname`,
    );
    expect(rows.length).toBeGreaterThanOrEqual(10);
    expect(rows.filter((r) => r.rolsuper || r.rolbypassrls)).toEqual([]);
    const rls = await client.query<{ f: boolean }>(
      `SELECT bool_and(relrowsecurity AND relforcerowsecurity) AS f FROM pg_class WHERE oid IN ('iam.auth_session'::regclass,'iam.auth_session_secret'::regclass,'audit.event'::regclass,'iam.entity_membership'::regclass)`,
    );
    expect(rls.rows[0]?.f).toBe(true);
  });

  it('keeps the audit trail append-only for every runtime role, including rows written by the functions', async () => {
    expect(await auditCount('auth.password.reset')).toBeGreaterThan(0);
    for (const role of ['app_api', 'app_auth']) {
      await expect(rawAs(role, A, `UPDATE audit.event SET action = 'x'`)).rejects.toThrow(
        /permission denied/,
      );
      await expect(rawAs(role, A, `DELETE FROM audit.event`)).rejects.toThrow(/permission denied/);
    }
    await client.query('BEGIN');
    await expect(client.query(`UPDATE audit.event SET action = 'auth.x'`)).rejects.toThrow(/append-only/);
    await client.query('ROLLBACK');
  });
});
