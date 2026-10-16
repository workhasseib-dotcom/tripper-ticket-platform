import { createHash, randomBytes } from 'node:crypto';
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { migrate } from '../src/index.js';
import { connect, createTestDatabase, urlFor } from './harness.js';

/** Adversarial tests for the final M1-B corrective (migration 0007): entity-bound targets, session scoping, issuance CAS. */

const id = (n: number) => `01900000-0000-7000-8000-${n.toString(16).padStart(12, '0')}`;
const A = id(0xa);
const E1 = id(0x21);
const E2 = id(0x22);
const REQ = id(0x900);
const H = (c: string) => `$argon2id$v=19$m=1024,t=1,p=1$${'a'.repeat(22)}$${c.repeat(43)}`;
const NEWPW = H('z');

const U = {
  admin: id(0x101), // iam.members.manage + iam.sessions.manage in E1 only
  tE1: id(0x102), // ACTIVE STAFF in E1
  tE2: id(0x103), // ACTIVE STAFF in E2 only
  closed: id(0x104),
  suspended: id(0x105),
  invited: id(0x106),
  driver: id(0x107), // ACTIVE but DRIVER kind
  multi: id(0x108), // ACTIVE STAFF in E1 and E2
  racer: id(0x109),
};
const MEM: Record<string, string> = {};

let db: Awaited<ReturnType<typeof createTestDatabase>>;
let client: pg.Client;

const sha = (secret: Buffer) => createHash('sha256').update('session-secret:v1:').update(secret).digest();

async function asAuth<T>(
  sql: string,
  params: unknown[] = [],
): Promise<pg.QueryResult<T & pg.QueryResultRow>> {
  await client.query('BEGIN');
  try {
    await client.query('SET LOCAL ROLE app_auth');
    await client.query(`SELECT set_config('app.tenant_id', $1, true)`, [A]);
    const r = await client.query<T & pg.QueryResultRow>(sql, params);
    await client.query('COMMIT');
    return r;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  }
}

async function mkSession(
  user: string,
  key: string,
  entity: string | null,
  assurance: 'PASSWORD' | 'MFA' = 'MFA',
) {
  const sessionId = id(0x10000 + Math.floor(Math.random() * 0xfffff));
  const secret = randomBytes(32);
  const membership = entity ? (MEM[`${key}:${entity}`] ?? null) : null;
  await client.query(
    `INSERT INTO iam.auth_session (tenant_id, id, user_account_id, membership_id, business_entity_id, status, assurance, mfa_required,
       mfa_enrollment_required, mfa_verified_at, idle_expires_at, absolute_expires_at, created_request_id)
     VALUES ($1,$2,$3,$4,$5,'ACTIVE',$6,$6 = 'MFA',false, CASE WHEN $6 = 'MFA' THEN now() END, now() + interval '1 hour', now() + interval '2 hours', $2)`,
    [A, sessionId, user, membership, membership ? entity : null, assurance],
  );
  await client.query(
    `INSERT INTO iam.auth_session_secret (tenant_id, session_id, secret_hash, status) VALUES ($1,$2,$3,'CURRENT')`,
    [A, sessionId, sha(secret)],
  );
  return { sessionId, secret };
}
type S = Awaited<ReturnType<typeof mkSession>>;

const resetPassword = (s: S, target: string, entity: string | null) =>
  asAuth<{ r: string }>('SELECT iam.auth_admin_set_password($1,$2,$3,0,$4,$4,$5,$6,$7) AS r', [
    A,
    s.sessionId,
    s.secret,
    REQ,
    target,
    entity,
    NEWPW,
  ]);
const resetMfa = (s: S, target: string, entity: string | null) =>
  asAuth<{ r: string }>('SELECT iam.auth_admin_reset_mfa($1,$2,$3,0,$4,$4,$5,$6) AS r', [
    A,
    s.sessionId,
    s.secret,
    REQ,
    target,
    entity,
  ]);
const revokeOne = (actor: S, target: string, entity: string | null = null) =>
  asAuth<{ r: string }>('SELECT iam.auth_session_revoke($1,$2,$3,0,$4,$4,$5,$6) AS r', [
    A,
    actor.sessionId,
    actor.secret,
    REQ,
    target,
    entity,
  ]);
const revokeAll = (actor: S, user: string, entity: string | null = null) =>
  asAuth<{ n: number }>('SELECT iam.auth_sessions_revoke_user($1,$2,$3,0,$4,$4,$5,$6) AS n', [
    A,
    actor.sessionId,
    actor.secret,
    REQ,
    user,
    entity,
  ]);

const hashOf = async (u: string) =>
  (
    await client.query<{ password_hash: string }>(
      'SELECT password_hash FROM iam.user_credential WHERE user_account_id = $1',
      [u],
    )
  ).rows[0]?.password_hash;
const setHash = (u: string, h: string) =>
  client.query('UPDATE iam.user_credential SET password_hash = $2 WHERE user_account_id = $1', [u, h]);
const statusOf = async (sid: string) =>
  (await client.query<{ status: string }>('SELECT status FROM iam.auth_session WHERE id = $1', [sid])).rows[0]
    ?.status;
const factorStatus = async (u: string) =>
  (
    await client.query<{ status: string }>(
      'SELECT status FROM iam.mfa_totp_factor WHERE user_account_id = $1 ORDER BY created_at DESC LIMIT 1',
      [u],
    )
  ).rows[0]?.status;
const countFor = async (u: string) => ({
  sessions: Number(
    (await client.query('SELECT count(*)::int AS n FROM iam.auth_session WHERE user_account_id = $1', [u]))
      .rows[0]?.n,
  ),
  secrets: Number(
    (
      await client.query(
        'SELECT count(*)::int AS n FROM iam.auth_session_secret x JOIN iam.auth_session s ON s.id = x.session_id WHERE s.user_account_id = $1',
        [u],
      )
    ).rows[0]?.n,
  ),
});

async function addFactor(user: string, n: number) {
  await client.query(
    `INSERT INTO iam.mfa_totp_factor (id, user_account_id, status, secret_ciphertext, key_id, confirmed_at) VALUES ($1,$2,'ACTIVE',decode(repeat('ab',40),'hex'),'k1',now())`,
    [id(0x7000 + n), user],
  );
}

beforeAll(async () => {
  db = await createTestDatabase();
  client = await connect(urlFor(db.name));
  await client.query('SET ROLE tos_migrator');
  await migrate(client);
  await client.query('RESET ROLE');
  await client.query(
    `INSERT INTO tenancy.tenant (id, slug, display_name, status) VALUES ($1,'tenant-a','A','ACTIVE')`,
    [A],
  );
  await client.query(
    `INSERT INTO tenancy.business_entity (tenant_id, id, code, legal_name, status) VALUES ($1,$2,'E1','E1','ACTIVE'),($1,$3,'E2','E2','ACTIVE')`,
    [A, E1, E2],
  );
  for (const [name, uid] of Object.entries(U)) {
    await client.query(
      `INSERT INTO iam.user_account (id, email_normalized, display_name, status) VALUES ($1,$2,$3,'ACTIVE')`,
      [uid, `${name.toLowerCase()}@example.test`, name],
    );
    await client.query(`INSERT INTO iam.user_credential (user_account_id, password_hash) VALUES ($1,$2)`, [
      uid,
      H('a'),
    ]);
  }
  let n = 0;
  const member = async (key: string, user: string, entity: string, status = 'ACTIVE', kind = 'STAFF') => {
    const m = id(0x2000 + n++);
    await client.query(
      `INSERT INTO iam.entity_membership (tenant_id, id, user_account_id, business_entity_id, kind, status) VALUES ($1,$2,$3,$4,$5,$6)`,
      [A, m, user, entity, kind, status],
    );
    MEM[`${key}:${entity}`] = m;
  };
  await member('admin', U.admin, E1);
  await member('tE1', U.tE1, E1);
  await member('tE2', U.tE2, E2);
  await member('closed', U.closed, E1, 'CLOSED');
  await member('suspended', U.suspended, E1, 'SUSPENDED');
  await member('invited', U.invited, E1, 'INVITED');
  await member('driver', U.driver, E1, 'ACTIVE', 'DRIVER');
  await member('multi', U.multi, E1);
  await member('multi', U.multi, E2);
  await member('racer', U.racer, E1);
  await client.query(
    `INSERT INTO iam.permission (key, description, requires_mfa) VALUES ('iam.members.manage','m',true),('iam.sessions.manage','s',false)`,
  );
  const role = id(0x3001);
  await client.query(
    `INSERT INTO iam.role (tenant_id, id, key, name, status) VALUES ($1,$2,'manager','Manager','ACTIVE')`,
    [A, role],
  );
  await client.query(
    `INSERT INTO iam.role_permission (tenant_id, role_id, permission_key) VALUES ($1,$2,'iam.members.manage'),($1,$2,'iam.sessions.manage')`,
    [A, role],
  );
  await client.query(
    `INSERT INTO iam.membership_role (tenant_id, membership_id, role_id, business_entity_id, scope) VALUES ($1,$2,$3,$4,'GLOBAL')`,
    [A, MEM[`admin:${E1}`], role, E1],
  );
});

afterAll(async () => {
  await client?.end();
  await db?.drop();
});

describe('P1 business-entity target binding (administrative password and MFA reset)', () => {
  it('refuses a target whose only ACTIVE membership is in another entity of the same tenant', async () => {
    const admin = await mkSession(U.admin, 'admin', E1);
    await addFactor(U.tE2, 1);
    const before = await hashOf(U.tE2);
    expect((await resetPassword(admin, U.tE2, null)).rows[0]?.r).toBe('DENIED');
    expect((await resetPassword(admin, U.tE2, E1)).rows[0]?.r).toBe('DENIED');
    expect((await resetPassword(admin, U.tE2, E2)).rows[0]?.r).toBe('DENIED'); // the actor is not authorized in E2 either
    expect((await resetMfa(admin, U.tE2, null)).rows[0]?.r).toBe('DENIED');
    expect((await resetMfa(admin, U.tE2, E2)).rows[0]?.r).toBe('DENIED');
    expect(await hashOf(U.tE2)).toBe(before);
    expect(await factorStatus(U.tE2)).toBe('ACTIVE');
    const why = await client.query<{ reason: string }>(
      `SELECT metadata->>'reason' AS reason FROM audit.event WHERE action = 'auth.authorization.denied' AND metadata->>'permission' = 'iam.members.manage' ORDER BY occurred_at`,
    );
    expect(why.rows.map((r) => r.reason)).toEqual(
      expect.arrayContaining(['target_not_in_entity', 'wrong_entity_scope']),
    );
  });

  it('refuses CLOSED, SUSPENDED, INVITED-only and non-STAFF target memberships (password and MFA)', async () => {
    const admin = await mkSession(U.admin, 'admin', E1);
    for (const [name, user, n] of [
      ['closed', U.closed, 2],
      ['suspended', U.suspended, 3],
      ['invited', U.invited, 4],
      ['driver', U.driver, 5],
    ] as const) {
      await addFactor(user, n);
      const before = await hashOf(user);
      expect((await resetPassword(admin, user, null)).rows[0]?.r, `${name} password`).toBe('DENIED');
      expect((await resetMfa(admin, user, null)).rows[0]?.r, `${name} mfa`).toBe('DENIED');
      expect(await hashOf(user), name).toBe(before);
      expect(await factorStatus(user), name).toBe('ACTIVE');
    }
  });

  it('still allows the same-entity ACTIVE STAFF positive cases', async () => {
    const admin = await mkSession(U.admin, 'admin', E1);
    await addFactor(U.tE1, 6);
    const victim = await mkSession(U.tE1, 'tE1', E1, 'PASSWORD');
    expect((await resetPassword(admin, U.tE1, null)).rows[0]?.r).toBe('OK');
    expect(await hashOf(U.tE1)).toBe(NEWPW);
    expect(await statusOf(victim.sessionId)).toBe('REVOKED');
    expect((await resetMfa(admin, U.tE1, E1)).rows[0]?.r).toBe('OK');
    expect(await factorStatus(U.tE1)).toBe('REVOKED');
    // a multi-entity member who is ACTIVE STAFF in the actor's entity is reachable through that entity
    expect((await resetPassword(admin, U.multi, E1)).rows[0]?.r).toBe('OK');
  });

  it('does not let an unbound actor widen the scope by naming an entity it holds no grant in', async () => {
    const unbound = await mkSession(U.admin, 'admin', null);
    expect((await resetPassword(unbound, U.tE2, E2)).rows[0]?.r).toBe('DENIED'); // no grant in E2
    expect((await resetPassword(unbound, U.tE2, null)).rows[0]?.r).toBe('DENIED'); // no entity at all
  });
});

describe('P1 session administration is scoped by the TARGET SESSION entity', () => {
  it("iam.sessions.manage in E1 cannot revoke another user's session bound to E2 (and not an unbound one)", async () => {
    const admin = await mkSession(U.admin, 'admin', E1);
    const inE2 = await mkSession(U.tE2, 'tE2', E2, 'PASSWORD');
    const unbound = await mkSession(U.multi, 'multi', null, 'PASSWORD');
    const inE1 = await mkSession(U.tE1, 'tE1', E1, 'PASSWORD');
    // the caller-named entity is ignored: naming E1 does not help
    expect((await revokeOne(admin, inE2.sessionId, E1)).rows[0]?.r).toBe('DENIED');
    expect((await revokeOne(admin, inE2.sessionId, null)).rows[0]?.r).toBe('DENIED');
    expect((await revokeOne(admin, unbound.sessionId, E1)).rows[0]?.r).toBe('DENIED');
    expect(await statusOf(inE2.sessionId)).toBe('ACTIVE');
    expect(await statusOf(unbound.sessionId)).toBe('ACTIVE');
    expect((await revokeOne(admin, inE1.sessionId, E2)).rows[0]?.r).toBe('OK'); // authorization follows the session's own entity
    expect(await statusOf(inE1.sessionId)).toBe('REVOKED');
    const why = await client.query<{ reason: string }>(
      `SELECT metadata->>'reason' AS reason FROM audit.event WHERE action = 'auth.authorization.denied' AND metadata->>'permission' = 'iam.sessions.manage'`,
    );
    expect(why.rows.map((r) => r.reason)).toEqual(
      expect.arrayContaining(['no_grant', 'target_session_unbound']),
    );
  });

  it('administrative revoke-all only touches target sessions in entities the actor is authorized for', async () => {
    const admin = await mkSession(U.admin, 'admin', E1);
    const a1 = await mkSession(U.multi, 'multi', E1, 'PASSWORD');
    const a2 = await mkSession(U.multi, 'multi', E2, 'PASSWORD');
    const loose = await mkSession(U.multi, 'multi', null, 'PASSWORD');
    expect((await revokeAll(admin, U.multi, E2)).rows[0]?.n).toBe(1); // only the E1 session; the E2 hint is ignored
    expect(await statusOf(a1.sessionId)).toBe('REVOKED');
    expect(await statusOf(a2.sessionId)).toBe('ACTIVE');
    expect(await statusOf(loose.sessionId)).toBe('ACTIVE');
    // nothing the actor may touch: denied, audited
    expect((await revokeAll(admin, U.multi)).rows[0]?.n).toBe(-1);
    expect(await statusOf(a2.sessionId)).toBe('ACTIVE');
    // a target with no sessions at all is simply zero
    expect((await revokeAll(admin, U.closed)).rows[0]?.n).toBe(0);
  });

  it('keeps self revoke-all tenant-wide', async () => {
    const s1 = await mkSession(U.multi, 'multi', E1, 'PASSWORD');
    const s2 = await mkSession(U.multi, 'multi', E2, 'PASSWORD');
    const s3 = await mkSession(U.multi, 'multi', null, 'PASSWORD');
    const mine = await mkSession(U.multi, 'multi', E1, 'PASSWORD');
    const n = (await revokeAll(mine, U.multi)).rows[0]?.n ?? 0;
    expect(n).toBeGreaterThanOrEqual(4);
    for (const s of [s1, s2, s3, mine]) expect(await statusOf(s.sessionId)).toBe('REVOKED');
  });

  it('keeps own-session revocation by id and the privileged MFA requirement', async () => {
    const own = await mkSession(U.tE1, 'tE1', E1, 'PASSWORD');
    const other = await mkSession(U.tE1, 'tE1', E1, 'PASSWORD');
    expect((await revokeOne(own, other.sessionId)).rows[0]?.r).toBe('OK');
    const passwordOnlyAdmin = await mkSession(U.admin, 'admin', E1, 'PASSWORD'); // privileged without MFA
    const victim = await mkSession(U.tE1, 'tE1', E1, 'PASSWORD');
    expect((await revokeOne(passwordOnlyAdmin, victim.sessionId)).rows[0]?.r).toBe('DENIED');
    expect(await statusOf(victim.sessionId)).toBe('ACTIVE');
  });
});

describe('P1 password verification / session issuance compare-and-set', () => {
  const issue = (user: string, verified: string | null, rehash: string | null = null) =>
    asAuth<{ outcome: string; session_id: string | null; secret: Buffer | null }>(
      'SELECT * FROM iam.auth_session_issue($1,NULL,1800,43200,600,$2,$3,$4,$4)',
      [user, verified, rehash, REQ],
    );

  it('issues when the credential still equals the verified hash', async () => {
    const before = await countFor(U.racer);
    const r = (await issue(U.racer, H('a'))).rows[0];
    expect(r?.outcome).toBe('AUTHENTICATED');
    expect(r?.secret?.length).toBe(32);
    const after = await countFor(U.racer);
    expect(after.sessions).toBe(before.sessions + 1);
    expect(after.secrets).toBe(before.secrets + 1);
  });

  it('refuses, and creates no session or secret, when the credential changed after verification', async () => {
    const before = await countFor(U.racer);
    // 8. verified against H1 (= H('a'));  9. reset to H2 before issuance
    await setHash(U.racer, H('b'));
    const r = (await issue(U.racer, H('a'))).rows[0];
    // 10. DENIED, nothing created, no secret returned
    expect(r?.outcome).toBe('DENIED');
    expect(r?.session_id).toBeNull();
    expect(r?.secret).toBeNull();
    expect(await countFor(U.racer)).toEqual(before);
    // a later attempt verified against the new hash succeeds
    expect((await issue(U.racer, H('b'))).rows[0]?.outcome).toBe('AUTHENTICATED');
    await setHash(U.racer, H('a'));
  });

  it('refuses a missing verified hash and a credential-less identity', async () => {
    const before = await countFor(U.racer);
    expect((await issue(U.racer, null)).rows[0]?.outcome).toBe('DENIED');
    expect((await issue(U.racer, H('q'))).rows[0]?.outcome).toBe('DENIED');
    expect(await countFor(U.racer)).toEqual(before);
  });

  it('re-hashes atomically: only while the stored hash still equals the verified one', async () => {
    const ok = (await issue(U.racer, H('a'), H('r'))).rows[0];
    expect(ok?.outcome).toBe('AUTHENTICATED');
    expect(await hashOf(U.racer)).toBe(H('r'));

    // stale verification: the credential moved to H('c'); the re-hash must not overwrite it and no session may appear
    await setHash(U.racer, H('c'));
    const before = await countFor(U.racer);
    const stale = (await issue(U.racer, H('r'), H('s'))).rows[0];
    expect(stale?.outcome).toBe('DENIED');
    expect(await hashOf(U.racer)).toBe(H('c'));
    expect(await countFor(U.racer)).toEqual(before);
    await setHash(U.racer, H('a'));
  });

  it('does not reveal a concurrent change: the audit reason is the generic one', async () => {
    await setHash(U.racer, H('b'));
    await issue(U.racer, H('a'));
    const { rows } = await client.query<{ reason: string }>(
      `SELECT metadata->>'reason' AS reason FROM audit.event WHERE action = 'auth.login.failed' AND actor_account_id = $1 ORDER BY occurred_at DESC LIMIT 1`,
      [U.racer],
    );
    expect(rows[0]?.reason).toBe('invalid_credentials');
    await setHash(U.racer, H('a'));
  });

  it('serializes with a concurrent administrative reset: a session issued first is ended by the reset', async () => {
    const admin = await mkSession(U.admin, 'admin', E1);
    const issued = (await issue(U.racer, H('a'))).rows[0];
    expect(issued?.outcome).toBe('AUTHENTICATED');
    expect((await resetPassword(admin, U.racer, null)).rows[0]?.r).toBe('OK');
    expect(await statusOf(issued?.session_id ?? '')).toBe('REVOKED');
    await setHash(U.racer, H('a'));
  });
});
