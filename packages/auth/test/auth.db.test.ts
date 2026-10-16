import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { migrate } from '@travel-os/database';
import { newId } from '@travel-os/domain-kernel';
import {
  AuthService,
  AuthorizationService,
  ForbiddenError,
  InvalidCredentialsError,
  InvalidRequestError,
  PRODUCTION_AUTH_POLICY,
  SessionExpiredError,
  StepUpRequiredError,
  UnauthenticatedError,
  createPasswordHasher,
  decideWithin,
  formatSessionToken,
  hotp,
  inTenant,
  totpStep,
  ResourceResolvers,
  type ResolvedResource,
  type AuthContext,
  type AuthenticatedSession,
  type AuthPolicy,
  type RequestMeta,
} from '../src/index.js';
import { connect, createTestDatabase, urlFor } from './harness.js';

// ------------------------------------------------------------------------------------------------ fixtures

const POLICY: AuthPolicy = {
  ...PRODUCTION_AUTH_POLICY,
  argon2: { memoryKib: 1024, timeCost: 1, parallelism: 1 },
};
const HASHER = createPasswordHasher(POLICY.argon2);
const KEYS = { activeKeyId: 'k1', keys: new Map([['k1', randomBytes(32)]]) };

const PW = {
  alice: 'alice-password-One!',
  bob: 'bob-password-Two!!',
  carol: 'carol-password-Three!',
  dave: 'dave-password-Four!!',
  erin: 'erin-password-Five!!',
  frank: 'frank-password-Six!!',
  gina: 'gina-password-Seven!',
  heidi: 'heidi-password-Eight!',
};

const T_A = newId();
const T_B = newId();
const T_C = newId(); // suspended tenant
const ENT_A1 = newId();
const ENT_A2 = newId();
const ENT_B1 = newId();
const ENT_C1 = newId();
const ROLE_VIEWER_A = newId();
const ROLE_EDITOR_A = newId();
const ROLE_ADMIN_A = newId();
const ROLE_VIEWER_B = newId();

const users: Record<string, { id: string; email: string; membershipA?: string }> = {};
for (const name of Object.keys(PW)) users[name] = { id: newId(), email: `${name}@example.test` };

function uid(name: string): string {
  const u = users[name];
  if (!u) throw new Error(`unknown fixture user ${name}`);
  return u.id;
}
function mail(name: string): string {
  const u = users[name];
  if (!u) throw new Error(`unknown fixture user ${name}`);
  return u.email;
}

let db: Awaited<ReturnType<typeof createTestDatabase>>;
let admin: pg.Client;
let pool: pg.Pool; // app_auth: authentication state
let apiPool: pg.Pool; // app_api: business surface (authorization reads, raw-attacker tests)
let clockMs = 1_800_000_000_000;
let svc: AuthService;
let strict: AuthService;
let authz: AuthorizationService;
const records = new Map<string, ResolvedResource>();

const meta = (): RequestMeta => ({ requestId: newId(), correlationId: newId() });
const secretOf: Record<string, Buffer> = {};
const known: string[] = []; // every secret value handed out, to prove none reaches audit rows
const record = (...v: string[]) => known.push(...v);

async function member(tenant: string, entity: string, user: string, kind = 'STAFF', status = 'ACTIVE') {
  const id = newId();
  await admin.query(
    `INSERT INTO iam.entity_membership (tenant_id, id, user_account_id, business_entity_id, kind, status)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [tenant, id, user, entity, kind, status],
  );
  return id;
}

async function grant(tenant: string, membership: string, entity: string, role: string, scope = 'GLOBAL') {
  await admin.query(
    `INSERT INTO iam.membership_role (tenant_id, membership_id, role_id, business_entity_id, scope) VALUES ($1,$2,$3,$4,$5)`,
    [tenant, membership, role, entity, scope],
  );
}

async function login(name: keyof typeof PW, tenantSlug = 'tenant-a', businessEntityId?: string) {
  return svc.login(
    {
      email: users[name]?.email ?? '',
      password: PW[name],
      tenantSlug,
      ...(businessEntityId ? { businessEntityId } : {}),
    },
    meta(),
  );
}

const proofs = new Map<string, AuthenticatedSession['proof']>();
async function sessOf(token: string, service: AuthService = svc): Promise<AuthenticatedSession> {
  const r = await service.authenticate(token, meta());
  proofs.set(r.ctx.sessionId, r.proof);
  return { ctx: r.ctx, proof: r.proof };
}
async function ctxOf(token: string): Promise<AuthContext> {
  return (await sessOf(token)).ctx;
}
/** The session (context + the proof recorded when it was last authenticated) behind a context. */
function S(ctx: AuthContext): AuthenticatedSession {
  const proof = proofs.get(ctx.sessionId);
  if (!proof) throw new Error('no proof recorded for this context');
  return { ctx, proof };
}

const b32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32Decode(s: string): Buffer {
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of s) {
    value = (value << 5) | b32.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}
const codeFor = (secret: Buffer, atMs: number) => hotp(secret, totpStep(atMs));

async function auditActions(tenant = T_A): Promise<string[]> {
  const { rows } = await admin.query<{ action: string }>(
    'SELECT action FROM audit.event WHERE tenant_id = $1 ORDER BY occurred_at, id',
    [tenant],
  );
  return rows.map((r) => r.action);
}

async function enrollFully(name: keyof typeof PW) {
  const first = await login(name);
  record(first.token);
  const ctx = await ctxOf(first.token);
  const enrollment = await svc.beginTotpEnrollment(S(ctx));
  record(enrollment.secretBase32);
  const secret = base32Decode(enrollment.secretBase32);
  secretOf[name] = secret;
  const confirmed = await svc.confirmTotpEnrollment(S(ctx), codeFor(secret, clockMs));
  record(confirmed.token, ...confirmed.recoveryCodes);
  return { first, ctx, enrollment, secret, confirmed };
}

beforeAll(async () => {
  db = await createTestDatabase();
  admin = await connect(urlFor(db.name));
  await admin.query('SET ROLE tos_migrator');
  await migrate(admin);
  await admin.query('RESET ROLE');

  pool = new pg.Pool({ connectionString: urlFor(db.name), options: '-c role=app_auth', max: 8 });
  apiPool = new pg.Pool({ connectionString: urlFor(db.name), options: '-c role=app_api', max: 8 });
  svc = new AuthService({ pool, policy: POLICY, keyRing: KEYS, hasher: HASHER, nowMs: () => clockMs });
  strict = new AuthService({
    pool,
    policy: { ...POLICY, rotationReuseLeewaySeconds: 0 },
    keyRing: KEYS,
    hasher: HASHER,
    nowMs: () => clockMs,
  });
  authz = new AuthorizationService(
    apiPool,
    new ResourceResolvers().register('test.record', {
      resolve: async (_db, _tenant, id) => records.get(id),
    }),
  );

  await admin.query(
    `INSERT INTO tenancy.tenant (id, slug, display_name, status) VALUES
       ($1,'tenant-a','Tenant A','ACTIVE'), ($2,'tenant-b','Tenant B','ACTIVE'), ($3,'tenant-c','Tenant C','SUSPENDED')`,
    [T_A, T_B, T_C],
  );
  for (const [name, u] of Object.entries(users)) {
    await admin.query(
      `INSERT INTO iam.user_account (id, email_normalized, display_name, status) VALUES ($1,$2,$3,$4)`,
      [u.id, u.email, name, name === 'dave' ? 'DISABLED' : 'ACTIVE'],
    );
    await admin.query(`INSERT INTO iam.user_credential (user_account_id, password_hash) VALUES ($1,$2)`, [
      u.id,
      await HASHER.hash(PW[name as keyof typeof PW]),
    ]);
  }
  await admin.query(
    `INSERT INTO tenancy.business_entity (tenant_id, id, code, legal_name, status) VALUES
       ($1,$2,'A1','Entity A1','ACTIVE'), ($1,$3,'A2','Entity A2','ACTIVE'),
       ($4,$5,'B1','Entity B1','ACTIVE'), ($6,$7,'C1','Entity C1','ACTIVE')`,
    [T_A, ENT_A1, ENT_A2, T_B, ENT_B1, T_C, ENT_C1],
  );
  await admin.query(
    `INSERT INTO iam.permission (key, description, requires_mfa) VALUES
       ('customer.read','Read customers', false), ('customer.update','Update customers', false),
       ('iam.sessions.manage','Manage sessions', false), ('iam.members.manage','Manage members', true),
       ('iam.members.view','View members', false)`,
  );
  await admin.query(
    `INSERT INTO iam.role (tenant_id, id, key, name, status, requires_mfa) VALUES
       ($1,$2,'viewer','Viewer','ACTIVE',false), ($1,$3,'editor','Editor','ACTIVE',false),
       ($1,$4,'admin','Admin','ACTIVE',false), ($5,$6,'viewer','Viewer','ACTIVE',false)`,
    [T_A, ROLE_VIEWER_A, ROLE_EDITOR_A, ROLE_ADMIN_A, T_B, ROLE_VIEWER_B],
  );
  const rp = (t: string, r: string, p: string) =>
    admin.query(`INSERT INTO iam.role_permission (tenant_id, role_id, permission_key) VALUES ($1,$2,$3)`, [
      t,
      r,
      p,
    ]);
  await rp(T_A, ROLE_VIEWER_A, 'customer.read');
  await rp(T_A, ROLE_EDITOR_A, 'customer.update');
  await rp(T_A, ROLE_ADMIN_A, 'iam.members.manage');
  await rp(T_A, ROLE_ADMIN_A, 'iam.sessions.manage');
  await rp(T_A, ROLE_ADMIN_A, 'customer.read');
  await rp(T_B, ROLE_VIEWER_B, 'customer.read');

  // alice: viewer in A1. bob: editor@OWN in A1 + viewer. carol: admin (privileged: permission needs MFA).
  const mAlice = await member(T_A, ENT_A1, uid('alice'));
  await grant(T_A, mAlice, ENT_A1, ROLE_VIEWER_A);
  const mBob = await member(T_A, ENT_A1, uid('bob'));
  await grant(T_A, mBob, ENT_A1, ROLE_EDITOR_A, 'OWN');
  const mCarol = await member(T_A, ENT_A1, uid('carol'));
  await grant(T_A, mCarol, ENT_A1, ROLE_ADMIN_A);
  await member(T_A, ENT_A1, uid('dave')); // disabled user
  // erin: member of A (no role) and of B (viewer): cross-tenant membership
  await member(T_A, ENT_A1, uid('erin'));
  const mErinB = await member(T_B, ENT_B1, uid('erin'));
  await grant(T_B, mErinB, ENT_B1, ROLE_VIEWER_B);
  // frank: two active STAFF memberships in A (viewer only on A1)
  const mFrank1 = await member(T_A, ENT_A1, uid('frank'));
  await grant(T_A, mFrank1, ENT_A1, ROLE_VIEWER_A);
  await member(T_A, ENT_A2, uid('frank'));
  // gina: exclusive member of A, viewer; heidi: only in suspended tenant C
  const mGina = await member(T_A, ENT_A1, uid('gina'));
  await grant(T_A, mGina, ENT_A1, ROLE_VIEWER_A);
  await member(T_C, ENT_C1, uid('heidi'));
});

afterAll(async () => {
  await pool?.end();
  await apiPool?.end();
  await admin?.end();
  await db?.drop();
});

// ----------------------------------------------------------------------------------------------- AUTH

describe('password login', () => {
  it('logs in with the right password and stores only hashed session material', async () => {
    const r = await login('alice');
    expect(r.status).toBe('AUTHENTICATED');
    expect(r.token).toMatch(/^tt1\.[0-9a-f-]{36}\.[0-9a-f-]{36}\.[A-Za-z0-9_-]{43}$/);
    record(r.token);
    const secretPart = r.token.split('.')[3] ?? '';
    const dump = JSON.stringify(
      (
        await admin.query(
          'SELECT * FROM iam.auth_session s JOIN iam.auth_session_secret x ON x.session_id = s.id',
        )
      ).rows,
    );
    expect(dump).not.toContain(secretPart);
    expect(dump).not.toContain(Buffer.from(secretPart, 'base64url').toString('hex'));
    const hashes = (
      await admin.query<{ secret_hash: Buffer }>('SELECT secret_hash FROM iam.auth_session_secret')
    ).rows;
    expect(hashes.every((h) => h.secret_hash.length === 32)).toBe(true);
    const ctx = await ctxOf(r.token);
    expect(ctx).toMatchObject({
      userAccountId: uid('alice'),
      tenantId: T_A,
      businessEntityId: ENT_A1,
      assurance: 'PASSWORD',
      mfaRequired: false,
    });
    expect(ctx.membershipId).toBeDefined();
    expect(ctx.sessionId).toBe(r.sessionId);
  });

  it('stores Argon2id password hashes, never plaintext', async () => {
    const { rows } = await admin.query<{ password_hash: string }>(
      'SELECT password_hash FROM iam.user_credential',
    );
    for (const r of rows) expect(r.password_hash).toMatch(/^\$argon2id\$/);
    const all = JSON.stringify(rows);
    for (const pw of Object.values(PW)) expect(all).not.toContain(pw);
  });

  it('gives the same failure for wrong password, unknown account, unknown tenant and non-member', async () => {
    const attempts = [
      { email: mail('alice'), password: 'definitely-wrong-password', tenantSlug: 'tenant-a' },
      { email: 'nobody@example.test', password: 'definitely-wrong-password', tenantSlug: 'tenant-a' },
      { email: mail('alice'), password: PW.alice, tenantSlug: 'no-such-tenant' },
      { email: mail('alice'), password: PW.alice, tenantSlug: 'tenant-b' }, // right password, not a member
      { email: mail('alice'), password: PW.alice, tenantSlug: 'Bad Slug!' },
      { email: '', password: '', tenantSlug: '' },
    ];
    const errors: Error[] = [];
    for (const a of attempts) {
      try {
        await svc.login(a, meta());
        throw new Error('login must fail');
      } catch (e) {
        errors.push(e as Error);
      }
    }
    for (const e of errors) {
      expect(e).toBeInstanceOf(InvalidCredentialsError);
      expect(e.message).toBe(errors[0]?.message);
      expect((e as InvalidCredentialsError).code).toBe('unauthenticated');
    }
  });

  it('refuses disabled users, suspended tenants and memberless logins identically', async () => {
    await expect(login('dave')).rejects.toBeInstanceOf(InvalidCredentialsError);
    await expect(login('heidi', 'tenant-c')).rejects.toBeInstanceOf(InvalidCredentialsError);
    const { rows } = await admin.query<{ metadata: { reason: string } }>(
      `SELECT metadata FROM audit.event WHERE action = 'auth.login.failed' AND metadata->>'reason' IN ('user_disabled','tenant_inactive')`,
    );
    expect(rows.map((r) => r.metadata.reason).sort()).toEqual(['tenant_inactive', 'user_disabled']);
  });

  it('refuses a correct password for a user with no active STAFF membership', async () => {
    const u = newId();
    await admin.query(
      `INSERT INTO iam.user_account (id, email_normalized, display_name, status) VALUES ($1,'driver@example.test','d','ACTIVE')`,
      [u],
    );
    await admin.query(`INSERT INTO iam.user_credential (user_account_id, password_hash) VALUES ($1,$2)`, [
      u,
      await HASHER.hash('driver-password-123'),
    ]);
    await member(T_A, ENT_A1, u, 'DRIVER');
    await expect(
      svc.login(
        { email: 'driver@example.test', password: 'driver-password-123', tenantSlug: 'tenant-a' },
        meta(),
      ),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
  });

  it('locks an account after repeated failures without revealing the lock', async () => {
    const victim = { id: uid('gina'), email: mail('gina') };
    for (let i = 0; i < POLICY.loginMaxFailures; i++)
      await expect(
        svc.login(
          { email: victim.email, password: `wrong-password-${i}-xyz`, tenantSlug: 'tenant-a' },
          meta(),
        ),
      ).rejects.toBeInstanceOf(InvalidCredentialsError);
    const lock = await admin.query<{ locked_until: Date | null }>(
      'SELECT locked_until FROM iam.user_credential WHERE user_account_id = $1',
      [victim.id],
    );
    expect(lock.rows[0]?.locked_until).not.toBeNull();
    await expect(login('gina')).rejects.toBeInstanceOf(InvalidCredentialsError); // correct password, still refused
    await admin.query(
      'UPDATE iam.user_credential SET locked_until = NULL, failed_attempts = 0 WHERE user_account_id = $1',
      [victim.id],
    );
    await expect(login('gina')).resolves.toMatchObject({ status: 'AUTHENTICATED' });
  });

  it('writes pre-tenant failures to the platform audit trail and tenant failures to the tenant trail', async () => {
    const platform = await admin.query<{ action: string; metadata: unknown }>(
      'SELECT action, metadata FROM audit.platform_event',
    );
    expect(platform.rows.length).toBeGreaterThan(0);
    expect(platform.rows.every((r) => r.action === 'auth.login.failed')).toBe(true);
    expect(await auditActions()).toContain('auth.login.failed');
  });

  it('binds the membership only when the identity has exactly one; several need an explicit entity', async () => {
    const multi = await login('frank');
    const mctx = await ctxOf(multi.token);
    expect(mctx.membershipId).toBeUndefined();
    expect(mctx.businessEntityId).toBeUndefined();
    const picked = await login('frank', 'tenant-a', ENT_A1);
    expect((await ctxOf(picked.token)).businessEntityId).toBe(ENT_A1);
  });
});

describe('sessions', () => {
  it('rejects forged, truncated, wrong-secret and wrong-tenant tokens', async () => {
    const r = await login('alice');
    const [, , sid] = r.token.split('.');
    for (const bad of [
      'garbage',
      r.token.slice(0, -2),
      formatSessionToken(T_A, r.sessionId, randomBytes(32)),
      formatSessionToken(T_A, newId(), randomBytes(32)),
      formatSessionToken(T_B, r.sessionId, Buffer.from(r.token.split('.')[3] ?? '', 'base64url')), // right secret, spoofed tenant
      formatSessionToken(newId(), sid ?? '', randomBytes(32)),
    ])
      await expect(svc.authenticate(bad, meta())).rejects.toBeInstanceOf(UnauthenticatedError);
    await expect(svc.authenticate(undefined, meta())).rejects.toBeInstanceOf(UnauthenticatedError);
  });

  it('expires on idle and absolute limits and reports expiry only for a genuine token', async () => {
    const idle = await login('alice');
    await admin.query(
      `UPDATE iam.auth_session SET idle_expires_at = clock_timestamp() - interval '1 second' WHERE id = $1`,
      [idle.sessionId],
    );
    await expect(svc.authenticate(idle.token, meta())).rejects.toBeInstanceOf(SessionExpiredError);
    const abs = await login('alice');
    await admin.query(
      `UPDATE iam.auth_session SET idle_expires_at = clock_timestamp() - interval '2 seconds',
         absolute_expires_at = clock_timestamp() - interval '1 second' WHERE id = $1`,
      [abs.sessionId],
    );
    await expect(svc.authenticate(abs.token, meta())).rejects.toBeInstanceOf(SessionExpiredError);
  });

  it('slides the idle window but never past the absolute limit', async () => {
    const r = await login('alice');
    await admin.query(
      `UPDATE iam.auth_session SET last_seen_at = clock_timestamp() - interval '5 minutes', idle_expires_at = clock_timestamp() + interval '1 minute' WHERE id = $1`,
      [r.sessionId],
    );
    const a = await svc.authenticate(r.token, meta());
    expect(a.expiresAt.getTime()).toBeGreaterThan(Date.now() + 20 * 60 * 1000);
    const { rows } = await admin.query<{ ok: boolean }>(
      'SELECT idle_expires_at <= absolute_expires_at AS ok FROM iam.auth_session WHERE id = $1',
      [r.sessionId],
    );
    expect(rows[0]?.ok).toBe(true);
  });

  it('logout revokes the session and is audited', async () => {
    const r = await login('alice');
    const ctx = await ctxOf(r.token);
    await svc.logout(S(ctx));
    await expect(svc.authenticate(r.token, meta())).rejects.toBeInstanceOf(UnauthenticatedError);
    expect(await auditActions()).toContain('auth.logout');
    const { rows } = await admin.query<{ status: string; revoked_reason: string }>(
      'SELECT status, revoked_reason FROM iam.auth_session WHERE id = $1',
      [r.sessionId],
    );
    expect(rows[0]).toEqual({ status: 'REVOKED', revoked_reason: 'LOGOUT' });
  });

  it('rotates the secret; the new token works and a replay of the old one inside the leeway cannot rotate', async () => {
    const r = await login('alice');
    const next = await svc.rotate(await sessOf(r.token, svc));
    expect(next.token).not.toBe(r.token);
    expect(next.sessionId).toBe(r.sessionId);
    await expect(svc.authenticate(next.token, meta())).resolves.toBeDefined();
    // benign race inside the leeway: still authenticates, cannot rotate again
    await expect(svc.authenticate(r.token, meta())).resolves.toBeDefined();
    await expect(svc.rotate(await sessOf(r.token, svc))).rejects.toBeInstanceOf(UnauthenticatedError);
    await expect(svc.authenticate(next.token, meta())).resolves.toBeDefined(); // session survived
    expect(await auditActions()).toContain('auth.session.rotated');
    const secrets = await admin.query<{ status: string }>(
      'SELECT status FROM iam.auth_session_secret WHERE session_id = $1 ORDER BY created_at',
      [r.sessionId],
    );
    expect(secrets.rows.map((s) => s.status)).toEqual(['RETIRED', 'CURRENT']);
  });

  it('treats reuse of a retired secret after the leeway as theft: the whole session is revoked', async () => {
    const r = await login('alice');
    const next = await svc.rotate(await sessOf(r.token, svc));
    await admin.query(
      `UPDATE iam.auth_session_secret SET retired_at = clock_timestamp() - interval '1 minute' WHERE session_id = $1 AND status = 'RETIRED'`,
      [r.sessionId],
    );
    await expect(svc.authenticate(r.token, meta())).rejects.toBeInstanceOf(UnauthenticatedError);
    await expect(svc.authenticate(next.token, meta())).rejects.toBeInstanceOf(UnauthenticatedError); // legitimate holder is cut off too
    const { rows } = await admin.query<{ revoked_reason: string }>(
      'SELECT revoked_reason FROM iam.auth_session WHERE id = $1',
      [r.sessionId],
    );
    expect(rows[0]?.revoked_reason).toBe('REUSE_DETECTED');
    expect(await auditActions()).toContain('auth.session.reuse_detected');
  });

  it('strict mode (no leeway) revokes on the first reuse, even under concurrent rotation', async () => {
    const r = await login('alice');
    const next = await strict.rotate(await sessOf(r.token, strict));
    await expect(strict.authenticate(r.token, meta())).rejects.toBeInstanceOf(UnauthenticatedError);
    await expect(strict.authenticate(next.token, meta())).rejects.toBeInstanceOf(UnauthenticatedError);

    const c = await login('alice');
    const sc = await sessOf(c.token, strict);
    const results = await Promise.allSettled([strict.rotate(sc), strict.rotate(sc)]);
    expect(results.filter((x) => x.status === 'fulfilled').length).toBe(1); // exactly one rotation wins
  });

  it('flags a session whose secret is older than the rotation interval', async () => {
    const r = await login('alice');
    expect((await svc.authenticate(r.token, meta())).rotationDue).toBe(false);
    await admin.query(
      `UPDATE iam.auth_session SET rotated_at = clock_timestamp() - interval '1 hour' WHERE id = $1`,
      [r.sessionId],
    );
    expect((await svc.authenticate(r.token, meta())).rotationDue).toBe(true);
  });

  it('kills existing sessions when the user is disabled or the tenant is suspended', async () => {
    const u = newId();
    await admin.query(
      `INSERT INTO iam.user_account (id, email_normalized, display_name, status) VALUES ($1,'temp@example.test','t','ACTIVE')`,
      [u],
    );
    await admin.query(`INSERT INTO iam.user_credential (user_account_id, password_hash) VALUES ($1,$2)`, [
      u,
      await HASHER.hash('temp-password-12345'),
    ]);
    const m = await member(T_A, ENT_A1, u);
    const s = await svc.login(
      { email: 'temp@example.test', password: 'temp-password-12345', tenantSlug: 'tenant-a' },
      meta(),
    );
    await expect(svc.authenticate(s.token, meta())).resolves.toBeDefined();
    await admin.query(`UPDATE iam.user_account SET status = 'DISABLED' WHERE id = $1`, [u]);
    await expect(svc.authenticate(s.token, meta())).rejects.toBeInstanceOf(UnauthenticatedError);
    await admin.query(`UPDATE iam.user_account SET status = 'ACTIVE' WHERE id = $1`, [u]);
    await expect(svc.authenticate(s.token, meta())).rejects.toBeInstanceOf(UnauthenticatedError); // revoked stays revoked

    const s2 = await svc.login(
      { email: 'temp@example.test', password: 'temp-password-12345', tenantSlug: 'tenant-a' },
      meta(),
    );
    await admin.query(`UPDATE iam.entity_membership SET status = 'SUSPENDED' WHERE id = $1`, [m]);
    await expect(svc.authenticate(s2.token, meta())).rejects.toBeInstanceOf(UnauthenticatedError);

    await admin.query(`UPDATE iam.entity_membership SET status = 'ACTIVE' WHERE id = $1`, [m]);
    const s3 = await svc.login(
      { email: 'temp@example.test', password: 'temp-password-12345', tenantSlug: 'tenant-a' },
      meta(),
    );
    await admin.query(`UPDATE tenancy.tenant SET status = 'SUSPENDED' WHERE id = $1`, [T_A]);
    await expect(svc.authenticate(s3.token, meta())).rejects.toBeInstanceOf(UnauthenticatedError);
    await admin.query(`UPDATE tenancy.tenant SET status = 'ACTIVE' WHERE id = $1`, [T_A]);
  });

  it('lets users revoke their own sessions, and others only with iam.sessions.manage', async () => {
    const a1 = await login('alice');
    const a2 = await login('alice');
    const actx = await ctxOf(a1.token);
    expect(await svc.revokeSessionById(S(actx), a2.sessionId)).toBe(true);
    await expect(svc.authenticate(a2.token, meta())).rejects.toBeInstanceOf(UnauthenticatedError);
    const b = await login('bob');
    await expect(svc.revokeSessionById(S(actx), b.sessionId)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(svc.authenticate(b.token, meta())).resolves.toBeDefined();
    expect(await auditActions()).toContain('auth.authorization.denied');
  });
});

describe('password change and reset', () => {
  it('changes the password and voids every session of the user', async () => {
    const other = await login('bob');
    const here = await login('bob');
    const ctx = await ctxOf(here.token);
    await expect(
      svc.changePassword(S(ctx), 'not-the-password-!!', 'brand-new-password-1'),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
    await expect(svc.changePassword(S(ctx), PW.bob, 'short')).rejects.toBeInstanceOf(InvalidRequestError);
    await svc.changePassword(S(ctx), PW.bob, 'brand-new-password-1');
    PW.bob = 'brand-new-password-1';
    // every session of the user ends, the acting one included: the user logs in again
    await expect(svc.authenticate(other.token, meta())).rejects.toBeInstanceOf(UnauthenticatedError);
    await expect(svc.authenticate(here.token, meta())).rejects.toBeInstanceOf(UnauthenticatedError);
    await expect(
      svc.login({ email: mail('bob'), password: 'bob-password-Two!!', tenantSlug: 'tenant-a' }, meta()),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
    await expect(login('bob')).resolves.toMatchObject({ status: 'AUTHENTICATED' });
    const actions = await auditActions();
    expect(actions).toContain('auth.password.changed');
    expect(actions).toContain('auth.password.change_failed');
  });

  it('upgrades an old-parameter hash transparently at login', async () => {
    const weak = createPasswordHasher({ memoryKib: 512, timeCost: 1, parallelism: 1 });
    await admin.query('UPDATE iam.user_credential SET password_hash = $2 WHERE user_account_id = $1', [
      uid('alice'),
      await weak.hash(PW.alice),
    ]);
    await login('alice');
    const { rows } = await admin.query<{ password_hash: string }>(
      'SELECT password_hash FROM iam.user_credential WHERE user_account_id = $1',
      [uid('alice')],
    );
    expect(rows[0]?.password_hash).toContain('m=1024,t=1,p=1');
  });
});

// -------------------------------------------------------------------------------------------------- IAM

describe('IAM permission enforcement', () => {
  it('allows a granted permission and denies (and audits) a missing one', async () => {
    const ctx = await ctxOf((await login('alice')).token);
    expect(await authz.authorize(ctx, 'customer.read')).toMatchObject({
      allowed: true,
      businessEntityId: ENT_A1,
    });
    expect(await authz.authorize(ctx, 'customer.update')).toEqual({ allowed: false, reason: 'no_grant' });
    await expect(authz.require(ctx, 'customer.update')).rejects.toBeInstanceOf(ForbiddenError);
    const { rows } = await admin.query<{ metadata: { reason: string; permission: string } }>(
      `SELECT metadata FROM audit.event WHERE action = 'auth.authorization.denied' AND actor_account_id = $1 ORDER BY occurred_at DESC LIMIT 1`,
      [uid('alice')],
    );
    expect(rows[0]?.metadata).toMatchObject({ reason: 'no_grant', permission: 'customer.update' });
  });

  it('denies unknown permissions and a missing or partial context', async () => {
    const ctx = await ctxOf((await login('alice')).token);
    expect(await authz.authorize(ctx, 'made.up.permission')).toEqual({
      allowed: false,
      reason: 'unknown_permission',
    });
    expect(await authz.authorize({} as AuthContext, 'customer.read')).toEqual({
      allowed: false,
      reason: 'missing_context',
    });
    expect(
      await authz.authorize({ ...ctx, tenantId: undefined } as unknown as AuthContext, 'customer.read'),
    ).toEqual({ allowed: false, reason: 'missing_context' });
    expect(await authz.authorize({ ...ctx, sessionId: 'x' } as AuthContext, 'customer.read')).toEqual({
      allowed: false,
      reason: 'missing_context',
    });
    // a permission in the catalogue that no role grants in this tenant
    expect(await authz.authorize(ctx, 'booking.read')).toEqual({ allowed: false, reason: 'no_grant' });
  });

  it('denies when the database transaction carries no tenant context or a different one', async () => {
    const ctx = await ctxOf((await login('alice')).token);
    const client = await apiPool.connect();
    try {
      expect(await decideWithin(client, ctx, 'customer.read')).toEqual({
        allowed: false,
        reason: 'missing_context',
      });
      await client.query('BEGIN');
      await client.query(`SELECT set_config('app.tenant_id', $1, true)`, [T_B]);
      expect(await decideWithin(client, ctx, 'customer.read')).toEqual({
        allowed: false,
        reason: 'tenant_context_mismatch',
      });
      await client.query('ROLLBACK');
    } finally {
      client.release();
    }
  });

  it('never lets a request-supplied tenant override the authenticated one', async () => {
    const ctx = await ctxOf((await login('alice')).token);
    expect(ctx.tenantId).toBe(T_A);
    // a context forged for tenant B (alice has no membership there) is denied even inside a correct tenant-B transaction
    const forged = { ...ctx, tenantId: T_B };
    const d = await inTenant(apiPool, { tenantId: T_B, requestId: newId() }, (c) =>
      decideWithin(c, forged, 'customer.read'),
    );
    expect(d.allowed).toBe(false);
    // and an authenticated token minted for tenant A cannot be replayed against B
    const [, , sid, sec] = (await login('alice')).token.split('.');
    await expect(svc.authenticate(`tt1.${T_B}.${sid}.${sec}`, meta())).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
  });

  it('keeps memberships of one identity in different tenants apart', async () => {
    const inA = await ctxOf((await login('erin')).token);
    expect(inA.tenantId).toBe(T_A);
    expect((await authz.authorize(inA, 'customer.read')).allowed).toBe(false); // viewer role exists only in B
    const inB = await ctxOf((await login('erin', 'tenant-b')).token);
    expect(inB.tenantId).toBe(T_B);
    expect((await authz.authorize(inB, 'customer.read')).allowed).toBe(true);
    // a context for B presented inside A's transaction is a mismatch, never a union of both tenants' roles
    const mixed = await inTenant(apiPool, { tenantId: T_A, requestId: newId() }, (c) =>
      decideWithin(c, inB, 'customer.read'),
    );
    expect(mixed).toEqual({ allowed: false, reason: 'tenant_context_mismatch' });
  });

  it('enforces the business entity: bound sessions cannot reach other entities, unbound ones must name one', async () => {
    const bound = await ctxOf((await login('alice')).token);
    expect(await authz.authorize(bound, 'customer.read', { businessEntityId: ENT_A2 })).toEqual({
      allowed: false,
      reason: 'wrong_entity_scope',
    });
    expect((await authz.authorize(bound, 'customer.read', { businessEntityId: ENT_A1 })).allowed).toBe(true);
    expect(await authz.authorize(bound, 'customer.read', { businessEntityId: ENT_B1 })).toEqual({
      allowed: false,
      reason: 'wrong_entity_scope',
    });

    const unbound = await ctxOf((await login('frank')).token);
    expect(await authz.authorize(unbound, 'customer.read')).toEqual({
      allowed: false,
      reason: 'missing_entity',
    });
    expect((await authz.authorize(unbound, 'customer.read', { businessEntityId: ENT_A1 })).allowed).toBe(
      true,
    );
    expect(await authz.authorize(unbound, 'customer.read', { businessEntityId: ENT_A2 })).toEqual({
      allowed: false,
      reason: 'no_grant',
    });
    expect(await authz.authorize(unbound, 'customer.read', { businessEntityId: ENT_B1 })).toEqual({
      allowed: false,
      reason: 'no_grant',
    });
  });

  it('decides OWN and ASSIGNED only from server-resolved attributes, never from the caller', async () => {
    const bob = await ctxOf((await login('bob')).token);
    const mine = newId();
    const theirs = newId();
    const otherEntity = newId();
    records.set(mine, { businessEntityId: ENT_A1, ownerMembershipId: bob.membershipId ?? '' });
    records.set(theirs, { businessEntityId: ENT_A1, ownerMembershipId: newId() });
    records.set(otherEntity, { businessEntityId: ENT_A2, ownerMembershipId: bob.membershipId ?? '' });
    const rec = (id: string) => ({ resource: { type: 'test.record', id } });

    // no record named: an OWN grant cannot be satisfied (and a caller cannot assert ownership)
    expect(await authz.authorize(bob, 'customer.update')).toEqual({
      allowed: false,
      reason: 'scope_not_satisfied',
    });
    const claim = { ownerMembershipId: bob.membershipId, assignedMembershipIds: [bob.membershipId] };
    // @ts-expect-error ownership attributes are not part of the request-facing reference
    const forged = await authz.authorize(bob, 'customer.update', claim);
    expect(forged).toEqual({ allowed: false, reason: 'scope_not_satisfied' });

    expect((await authz.authorize(bob, 'customer.update', rec(mine))).allowed).toBe(true);
    expect(await authz.authorize(bob, 'customer.update', rec(theirs))).toEqual({
      allowed: false,
      reason: 'scope_not_satisfied',
    });
    expect(await authz.authorize(bob, 'customer.update', rec(newId()))).toEqual({
      allowed: false,
      reason: 'resource_not_found',
    });
    expect(await authz.authorize(bob, 'customer.update', rec(otherEntity))).toEqual({
      allowed: false,
      reason: 'wrong_entity_scope',
    });
    expect(
      await authz.authorize(bob, 'customer.update', { resource: { type: 'unregistered.type', id: mine } }),
    ).toEqual({
      allowed: false,
      reason: 'unknown_resource_type',
    });
    expect(
      await authz.authorize(bob, 'customer.update', { resource: { type: 'test.record', id: 'not-a-uuid' } }),
    ).toEqual({
      allowed: false,
      reason: 'resource_not_found',
    });
    // a caller-named entity that disagrees with the resolved record is refused
    expect(await authz.authorize(bob, 'customer.update', { ...rec(mine), businessEntityId: ENT_A2 })).toEqual(
      {
        allowed: false,
        reason: 'wrong_entity_scope',
      },
    );
  });

  it('never grants OWN/ASSIGNED while no resolver is registered', async () => {
    const bob = await ctxOf((await login('bob')).token);
    const bare = new AuthorizationService(apiPool); // no resolvers
    expect(
      await bare.authorize(bob, 'customer.update', { resource: { type: 'test.record', id: newId() } }),
    ).toEqual({
      allowed: false,
      reason: 'unknown_resource_type',
    });
    expect((await bare.authorize(bob, 'customer.update')).allowed).toBe(false);
  });

  it('ignores inactive roles, suspended memberships and inactive entities', async () => {
    const ctx = await ctxOf((await login('alice')).token);
    expect((await authz.authorize(ctx, 'customer.read')).allowed).toBe(true);
    await admin.query(`UPDATE iam.role SET status = 'INACTIVE' WHERE id = $1`, [ROLE_VIEWER_A]);
    expect((await authz.authorize(ctx, 'customer.read')).allowed).toBe(false);
    await admin.query(`UPDATE iam.role SET status = 'ACTIVE' WHERE id = $1`, [ROLE_VIEWER_A]);
    await admin.query(`UPDATE tenancy.business_entity SET status = 'INACTIVE' WHERE id = $1`, [ENT_A1]);
    expect((await authz.authorize(ctx, 'customer.read')).allowed).toBe(false);
    await admin.query(`UPDATE tenancy.business_entity SET status = 'ACTIVE' WHERE id = $1`, [ENT_A1]);
    expect((await authz.authorize(ctx, 'customer.read')).allowed).toBe(true);
  });

  it('keeps roles tenant-isolated: the database refuses cross-tenant role assignment', async () => {
    const mAlice = (
      await admin.query<{ id: string }>(
        `SELECT id FROM iam.entity_membership WHERE tenant_id = $1 AND user_account_id = $2`,
        [T_A, uid('alice')],
      )
    ).rows[0]?.id;
    await expect(
      admin.query(
        `INSERT INTO iam.membership_role (tenant_id, membership_id, role_id, business_entity_id, scope) VALUES ($1,$2,$3,$4,'GLOBAL')`,
        [T_A, mAlice, ROLE_VIEWER_B, ENT_A1],
      ),
    ).rejects.toThrow(/foreign key/);
    await expect(
      admin.query(
        `INSERT INTO iam.role_permission (tenant_id, role_id, permission_key) VALUES ($1,$2,'customer.update')`,
        [T_A, ROLE_VIEWER_B],
      ),
    ).rejects.toThrow(/foreign key/);
  });

  it('rejects BRANCH and TEAM assignments at the database', async () => {
    const mAlice = (
      await admin.query<{ id: string }>(
        `SELECT id FROM iam.entity_membership WHERE tenant_id = $1 AND user_account_id = $2`,
        [T_A, uid('alice')],
      )
    ).rows[0]?.id;
    for (const scope of ['BRANCH', 'TEAM'])
      await expect(
        admin.query(
          `INSERT INTO iam.membership_role (tenant_id, membership_id, role_id, business_entity_id, scope) VALUES ($1,$2,$3,$4,$5)`,
          [T_A, mAlice, ROLE_EDITOR_A, ENT_A1, scope],
        ),
      ).rejects.toThrow(/membership_role_supported_scope_check/);
  });
});

// -------------------------------------------------------------------------------------------------- MFA

describe('TOTP MFA for privileged access', () => {
  let carol: Awaited<ReturnType<typeof enrollFully>>;

  it('puts a privileged user into enrollment-only mode and denies everything meanwhile (bypass attempt)', async () => {
    const r = await login('carol');
    expect(r.status).toBe('MFA_ENROLLMENT_REQUIRED');
    record(r.token);
    const ctx = await ctxOf(r.token);
    expect(ctx).toMatchObject({ assurance: 'PASSWORD', mfaRequired: true, mfaEnrollmentRequired: true });
    for (const p of ['iam.members.manage', 'customer.read', 'iam.sessions.manage'])
      expect(await authz.authorize(ctx, p)).toEqual({ allowed: false, reason: 'mfa_enrollment_required' });
    await expect(authz.require(ctx, 'customer.read')).rejects.toBeInstanceOf(StepUpRequiredError);
    await expect(svc.changePassword(S(ctx), PW.carol, 'another-new-password-1')).rejects.toBeInstanceOf(
      StepUpRequiredError,
    );
    await expect(
      svc.adminResetPassword(S(ctx), uid('alice'), 'another-new-password-1'),
    ).rejects.toBeInstanceOf(StepUpRequiredError);
    await expect(svc.verifyMfa(await sessOf(r.token, svc), { totp: '000000' })).rejects.toBeInstanceOf(
      InvalidRequestError,
    );
    // the pending session has the short lifetime
    const { rows } = await admin.query<{ secs: number }>(
      'SELECT extract(epoch FROM absolute_expires_at - created_at)::int AS secs FROM iam.auth_session WHERE id = $1',
      [r.sessionId],
    );
    expect(rows[0]?.secs).toBe(POLICY.mfaPendingTtlSeconds);
  });

  it('enrolls: secret is encrypted at rest, wrong code refused, right code activates and yields recovery codes', async () => {
    const first = await login('carol');
    record(first.token);
    const ctx = await ctxOf(first.token);
    const enrollment = await svc.beginTotpEnrollment(S(ctx), 'carol@example.test');
    record(enrollment.secretBase32);
    expect(enrollment.otpauthUri).toMatch(/^otpauth:\/\/totp\/Travel%20OS:carol%40example\.test\?/);
    const secret = base32Decode(enrollment.secretBase32);
    const stored = await admin.query<{ secret_ciphertext: Buffer; status: string }>(
      'SELECT secret_ciphertext, status FROM iam.mfa_totp_factor WHERE id = $1',
      [enrollment.factorId],
    );
    expect(stored.rows[0]?.status).toBe('PENDING');
    expect(stored.rows[0]?.secret_ciphertext.includes(secret)).toBe(false);
    expect(JSON.stringify(stored.rows)).not.toContain(enrollment.secretBase32);

    await expect(svc.confirmTotpEnrollment(S(ctx), '000000')).rejects.toBeInstanceOf(InvalidCredentialsError);
    const confirmed = await svc.confirmTotpEnrollment(S(ctx), codeFor(secret, clockMs));
    record(confirmed.token, ...confirmed.recoveryCodes);
    expect(confirmed.recoveryCodes).toHaveLength(POLICY.recoveryCodeCount);
    const hashes = await admin.query<{ code_hash: Buffer }>(
      'SELECT code_hash FROM iam.mfa_recovery_code WHERE user_account_id = $1',
      [uid('carol')],
    );
    expect(hashes.rows).toHaveLength(POLICY.recoveryCodeCount);
    expect(JSON.stringify(hashes.rows)).not.toContain(confirmed.recoveryCodes[0]?.replace(/-/g, '') ?? 'x');

    const upgraded = await ctxOf(confirmed.token);
    expect(upgraded).toMatchObject({
      assurance: 'MFA',
      mfaEnrollmentRequired: false,
      sessionId: first.sessionId,
    });
    await expect(svc.authenticate(first.token, meta())).resolves.toBeDefined(); // inside the leeway only
    expect((await authz.authorize(upgraded, 'iam.members.manage')).allowed).toBe(true);
    secretOf['carol'] = secret;
    carol = { first, ctx, enrollment, secret, confirmed };
  });

  it('refuses a second enrollment while a factor is active', async () => {
    const ctx = await ctxOf(carol.confirmed.token);
    await expect(svc.beginTotpEnrollment(S(ctx))).rejects.toBeInstanceOf(InvalidRequestError);
  });

  it('requires MFA at the next login and refuses the privileged permission to a password-only session', async () => {
    const r = await login('carol');
    expect(r.status).toBe('MFA_REQUIRED');
    record(r.token);
    const pending = await ctxOf(r.token);
    expect(pending).toMatchObject({ assurance: 'PASSWORD', mfaRequired: true, mfaEnrollmentRequired: false });
    expect(await authz.authorize(pending, 'iam.members.manage')).toEqual({
      allowed: false,
      reason: 'mfa_required',
    });
    expect(await authz.authorize(pending, 'customer.read')).toEqual({
      allowed: false,
      reason: 'mfa_required',
    });
    await expect(svc.adminResetMfa(S(pending), uid('gina'))).rejects.toBeInstanceOf(StepUpRequiredError);
    await expect(svc.beginTotpEnrollment(S(pending))).rejects.toBeInstanceOf(StepUpRequiredError);
  });

  it('verifies valid TOTP, refuses invalid, and rotates the session secret on success', async () => {
    clockMs += 30_000; // next time step
    const r = await login('carol');
    await expect(svc.verifyMfa(await sessOf(r.token, svc), { totp: '123456' })).rejects.toBeInstanceOf(
      InvalidCredentialsError,
    );
    await expect(svc.verifyMfa(await sessOf(r.token, svc), { totp: 'abcdef' })).rejects.toBeInstanceOf(
      InvalidCredentialsError,
    );
    const ok = await svc.verifyMfa(await sessOf(r.token, svc), { totp: codeFor(carol.secret, clockMs) });
    record(ok.token);
    expect(ok.token).not.toBe(r.token);
    const ctx = await ctxOf(ok.token);
    expect(ctx.assurance).toBe('MFA');
    expect((await authz.authorize(ctx, 'iam.members.manage')).allowed).toBe(true);
    const actions = await auditActions();
    for (const a of ['auth.mfa.failed', 'auth.mfa.verified', 'auth.privileged.authenticated'])
      expect(actions).toContain(a);
  });

  it('rejects replay of an accepted code, in the same or a later login', async () => {
    clockMs += 30_000;
    const code = codeFor(carol.secret, clockMs);
    const first = await login('carol');
    await svc.verifyMfa(await sessOf(first.token, svc), { totp: code });
    const second = await login('carol');
    await expect(svc.verifyMfa(await sessOf(second.token, svc), { totp: code })).rejects.toBeInstanceOf(
      InvalidCredentialsError,
    );
    // an earlier step inside the window is also refused once a later step was used
    await expect(
      svc.verifyMfa(await sessOf(second.token, svc), { totp: codeFor(carol.secret, clockMs - 30_000) }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
    // the next step is fine
    clockMs += 30_000;
    await expect(
      svc.verifyMfa(await sessOf(second.token, svc), { totp: codeFor(carol.secret, clockMs) }),
    ).resolves.toBeDefined();
  });

  it('honours the explicit clock window: ±1 step accepted, ±2 refused', async () => {
    clockMs += 120_000;
    const results: Record<string, boolean> = {};
    for (const offset of [-2, 2, -1, 1]) {
      const r = await login('carol');
      // reset the replay marker so each probe is judged by the window alone
      await admin.query(
        `UPDATE iam.mfa_totp_factor SET last_used_step = 0 WHERE user_account_id = $1 AND status = 'ACTIVE'`,
        [uid('carol')],
      );
      try {
        await svc.verifyMfa(await sessOf(r.token, svc), {
          totp: codeFor(carol.secret, clockMs + offset * 30_000),
        });
        results[String(offset)] = true;
      } catch {
        results[String(offset)] = false;
      }
    }
    expect(results).toEqual({ '-2': false, '2': false, '-1': true, '1': true });
  });

  it('accepts a recovery code once, refuses reuse, and audits without the code', async () => {
    const code = carol.confirmed.recoveryCodes[0] ?? '';
    const a = await login('carol');
    await expect(
      svc.verifyMfa(await sessOf(a.token, svc), { recoveryCode: 'AAAA-BBBB-CCCC-DDDD' }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
    const ok = await svc.verifyMfa(await sessOf(a.token, svc), { recoveryCode: code.toLowerCase() });
    expect((await ctxOf(ok.token)).assurance).toBe('MFA');
    const b = await login('carol');
    await expect(svc.verifyMfa(await sessOf(b.token, svc), { recoveryCode: code })).rejects.toBeInstanceOf(
      InvalidCredentialsError,
    );
    const { rows } = await admin.query<{ metadata: { recovery_codes_remaining: number } }>(
      `SELECT metadata FROM audit.event WHERE action = 'auth.recovery_code.used'`,
    );
    expect(rows[0]?.metadata.recovery_codes_remaining).toBe(POLICY.recoveryCodeCount - 1);
  });

  it('locks MFA attempts after repeated failures, even for the right code', async () => {
    clockMs += 300_000;
    const r = await login('carol');
    for (let i = 0; i < POLICY.mfaMaxFailures; i++)
      await expect(svc.verifyMfa(await sessOf(r.token, svc), { totp: '000000' })).rejects.toBeInstanceOf(
        InvalidCredentialsError,
      );
    await expect(
      svc.verifyMfa(await sessOf(r.token, svc), { totp: codeFor(carol.secret, clockMs) }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
    await admin.query(
      'UPDATE iam.user_credential SET mfa_locked_until = NULL, mfa_failed_attempts = 0 WHERE user_account_id = $1',
      [uid('carol')],
    );
    await expect(
      svc.verifyMfa(await sessOf(r.token, svc), { totp: codeFor(carol.secret, clockMs) }),
    ).resolves.toBeDefined();
  });

  it('regenerates recovery codes only with a fresh TOTP code on an MFA session', async () => {
    clockMs += 30_000;
    const r = await login('carol');
    const v = await svc.verifyMfa(await sessOf(r.token, svc), { totp: codeFor(carol.secret, clockMs) });
    const ctx = await ctxOf(v.token);
    await expect(svc.regenerateRecoveryCodes(S(ctx), '000000')).rejects.toBeInstanceOf(
      InvalidCredentialsError,
    );
    clockMs += 30_000;
    const fresh = await svc.regenerateRecoveryCodes(S(ctx), codeFor(carol.secret, clockMs));
    record(...fresh);
    expect(fresh).toHaveLength(POLICY.recoveryCodeCount);
    const old = carol.confirmed.recoveryCodes[1] ?? '';
    const later = await login('carol');
    await expect(svc.verifyMfa(await sessOf(later.token, svc), { recoveryCode: old })).rejects.toBeInstanceOf(
      InvalidCredentialsError,
    );
    await expect(
      svc.verifyMfa(await sessOf(later.token, svc), { recoveryCode: fresh[0] ?? '' }),
    ).resolves.toBeDefined();
  });

  it('admin MFA reset: needs the permission, refuses shared identities, revokes the factor and sessions', async () => {
    // gina is an exclusive member of tenant A with a voluntary TOTP factor
    const g = await enrollFully('gina');
    const gSession = await login('gina');
    expect(gSession.status).toBe('MFA_REQUIRED'); // an enrolled factor is enforced even for non-privileged users

    clockMs += 30_000;
    const cLogin = await login('carol');
    const cV = await svc.verifyMfa(await sessOf(cLogin.token, svc), { totp: codeFor(carol.secret, clockMs) });
    const cCtx = await ctxOf(cV.token);

    // missing permission
    const aliceCtx = await ctxOf((await login('alice')).token);
    await expect(svc.adminResetMfa(S(aliceCtx), uid('gina'))).rejects.toBeInstanceOf(ForbiddenError);
    // identity that also belongs to tenant B is not this tenant's to reset
    await expect(svc.adminResetMfa(S(cCtx), uid('erin'))).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      svc.adminResetPassword(S(cCtx), uid('erin'), 'whatever-new-password-1'),
    ).rejects.toBeInstanceOf(ForbiddenError);
    // a non-member of the tenant cannot be reached at all
    await expect(svc.adminResetMfa(S(cCtx), uid('heidi'))).rejects.toBeInstanceOf(ForbiddenError);

    expect(await svc.adminResetMfa(S(cCtx), uid('gina'))).toBe(true);
    await expect(svc.authenticate(g.confirmed.token, meta())).rejects.toBeInstanceOf(UnauthenticatedError);
    await expect(svc.authenticate(gSession.token, meta())).rejects.toBeInstanceOf(UnauthenticatedError);
    const factor = await admin.query<{ status: string; revoked_reason: string }>(
      `SELECT status, revoked_reason FROM iam.mfa_totp_factor WHERE user_account_id = $1`,
      [uid('gina')],
    );
    expect(factor.rows).toEqual([{ status: 'REVOKED', revoked_reason: 'ADMIN_RESET' }]);
    const codes = await admin.query(
      `SELECT 1 FROM iam.mfa_recovery_code WHERE user_account_id = $1 AND revoked_at IS NULL AND used_at IS NULL`,
      [uid('gina')],
    );
    expect(codes.rowCount).toBe(0);
    await expect(login('gina')).resolves.toMatchObject({ status: 'AUTHENTICATED' }); // non-privileged: password suffices again
    expect(await auditActions()).toContain('auth.mfa.reset');

    // administrative password reset of an exclusive member
    const before = await login('gina');
    await svc.adminResetPassword(S(cCtx), uid('gina'), 'reset-by-admin-password-9');
    PW.gina = 'reset-by-admin-password-9';
    await expect(svc.authenticate(before.token, meta())).rejects.toBeInstanceOf(UnauthenticatedError);
    await expect(login('gina')).resolves.toMatchObject({ status: 'AUTHENTICATED' });
    expect(await auditActions()).toContain('auth.password.reset');
  });

  it('self-service TOTP revocation needs an MFA session and a code, ends every session and re-imposes enrollment', async () => {
    clockMs += 30_000;
    const r = await login('carol');
    const v = await svc.verifyMfa(await sessOf(r.token, svc), { totp: codeFor(carol.secret, clockMs) });
    const ctx = await ctxOf(v.token);
    await expect(svc.revokeTotp(S({ ...ctx, assurance: 'PASSWORD' }), '000000')).rejects.toBeInstanceOf(
      StepUpRequiredError,
    );
    await expect(svc.revokeTotp(S(ctx), '000000')).rejects.toBeInstanceOf(InvalidCredentialsError);
    clockMs += 30_000;
    await svc.revokeTotp(S(ctx), codeFor(carol.secret, clockMs));
    await expect(svc.authenticate(v.token, meta())).rejects.toBeInstanceOf(UnauthenticatedError);
    const again = await login('carol');
    expect(again.status).toBe('MFA_ENROLLMENT_REQUIRED');
    const pending = await ctxOf(again.token);
    expect(pending).toMatchObject({ assurance: 'PASSWORD', mfaEnrollmentRequired: true });
    expect(await authz.authorize(pending, 'customer.read')).toEqual({
      allowed: false,
      reason: 'mfa_enrollment_required',
    });
    expect(await auditActions()).toContain('auth.mfa.revoked');
  });

  it('a permission flagged requires_mfa forces MFA even for a user whose roles are not flagged', async () => {
    // alice gets the flagged permission through a plain role after login
    const ctx = await ctxOf((await login('alice')).token);
    expect((await authz.authorize(ctx, 'customer.read')).allowed).toBe(true);
    const role = newId();
    await admin.query(
      `INSERT INTO iam.role (tenant_id, id, key, name, status) VALUES ($1,$2,'sneaky','Sneaky','ACTIVE')`,
      [T_A, role],
    );
    await admin.query(
      `INSERT INTO iam.role_permission (tenant_id, role_id, permission_key) VALUES ($1,$2,'iam.members.manage')`,
      [T_A, role],
    );
    const m = (
      await admin.query<{ id: string }>(
        `SELECT id FROM iam.entity_membership WHERE tenant_id = $1 AND user_account_id = $2`,
        [T_A, uid('alice')],
      )
    ).rows[0]?.id;
    await admin.query(
      `INSERT INTO iam.membership_role (tenant_id, membership_id, role_id, business_entity_id, scope) VALUES ($1,$2,$3,$4,'GLOBAL')`,
      [T_A, m, role, ENT_A1],
    );
    // the already-issued session is judged live: it is now privileged and has no MFA
    expect(await authz.authorize(ctx, 'customer.read')).toEqual({ allowed: false, reason: 'mfa_required' });
    expect(await authz.authorize(ctx, 'iam.members.manage')).toEqual({
      allowed: false,
      reason: 'mfa_required',
    });
    await admin.query(`DELETE FROM iam.membership_role WHERE role_id = $1`, [role]);
    expect((await authz.authorize(ctx, 'customer.read')).allowed).toBe(true);
  });
});

// ------------------------------------------------------------------------------------------- audit

describe('security audit', () => {
  it('records every security event class', async () => {
    const actions = new Set(await auditActions());
    for (const a of [
      'auth.login.succeeded',
      'auth.login.failed',
      'auth.login.mfa_required',
      'auth.login.mfa_enrollment_required',
      'auth.logout',
      'auth.session.revoked',
      'auth.session.rotated',
      'auth.session.reuse_detected',
      'auth.password.changed',
      'auth.password.reset',
      'auth.mfa.enrollment_started',
      'auth.mfa.activated',
      'auth.mfa.verified',
      'auth.mfa.failed',
      'auth.mfa.reset',
      'auth.mfa.revoked',
      'auth.recovery_code.used',
      'auth.recovery_codes.regenerated',
      'auth.privileged.authenticated',
      'auth.authorization.denied',
    ])
      expect(actions, a).toContain(a);
  });

  it('never contains passwords, session tokens or secrets, TOTP secrets, TOTP codes or recovery codes', async () => {
    const tenant = (await admin.query('SELECT * FROM audit.event')).rows;
    const platform = (await admin.query('SELECT * FROM audit.platform_event')).rows;
    const blob = JSON.stringify([tenant, platform]);
    const secrets = [
      ...Object.values(PW),
      'brand-new-password-1',
      'reset-by-admin-password-9',
      'definitely-wrong-password',
      ...known,
      ...known.map((k) => k.replace(/-/g, '')),
      ...known.map((k) => k.split('.')[3] ?? '').filter((s) => s.length === 43),
    ].filter((s) => s.length >= 8);
    expect(secrets.length).toBeGreaterThan(30);
    for (const s of secrets) expect(blob, s.slice(0, 6)).not.toContain(s);
    // key names that would carry secrets never appear
    expect(blob.toLowerCase()).not.toMatch(
      /"(password|secret|token|cipher|hash|totp_secret|recovery_code(?!s_remaining))[a-z_]*":/,
    );
    // every TOTP code ever computed in this run
    for (const offset of [-2, -1, 0, 1, 2])
      for (const who of Object.values(secretOf)) {
        const code = codeFor(who, clockMs + offset * 30_000);
        expect(blob).not.toMatch(new RegExp(`"[a-z_]+":"${code}"`));
      }
  });

  it('keeps audit rows attributable and tenant-scoped', async () => {
    const { rows } = await admin.query<{
      tenant_id: string;
      actor_type: string;
      request_id: string;
      correlation_id: string;
    }>('SELECT tenant_id, actor_type, request_id, correlation_id FROM audit.event WHERE action LIKE $1', [
      'auth.%',
    ]);
    expect(rows.length).toBeGreaterThan(50);
    expect(rows.every((r) => r.actor_type === 'USER' && r.request_id && r.correlation_id)).toBe(true);
    expect(await auditActions(T_B)).toEqual(['auth.login.succeeded']); // erin's tenant-B login is recorded in B only
  });
});

// ------------------------------------------------------------------------- login / reset race (end to end)

describe('password verification and session issuance cannot be split by a concurrent reset', () => {
  async function racer(email: string, password: string, hash?: string) {
    const u = newId();
    await admin.query(
      `INSERT INTO iam.user_account (id, email_normalized, display_name, status) VALUES ($1,$2,'racer','ACTIVE')`,
      [u, email],
    );
    await admin.query(`INSERT INTO iam.user_credential (user_account_id, password_hash) VALUES ($1,$2)`, [
      u,
      hash ?? (await HASHER.hash(password)),
    ]);
    await member(T_A, ENT_A1, u);
    return u;
  }
  const counts = async (u: string) =>
    (
      await admin.query<{ s: number; x: number }>(
        `SELECT (SELECT count(*)::int FROM iam.auth_session WHERE user_account_id = $1) AS s,
                (SELECT count(*)::int FROM iam.auth_session_secret x JOIN iam.auth_session s ON s.id = x.session_id WHERE s.user_account_id = $1) AS x`,
        [u],
      )
    ).rows[0];
  const racing = (afterVerify: () => Promise<void>): AuthService =>
    new AuthService({
      pool,
      policy: POLICY,
      keyRing: KEYS,
      nowMs: () => clockMs,
      hasher: {
        hash: (p) => HASHER.hash(p),
        needsRehash: (h) => HASHER.needsRehash(h),
        verify: async (encoded, password) => {
          const ok = await HASHER.verify(encoded, password);
          if (encoded !== undefined && ok) await afterVerify(); // the reset lands between verification and issuance
          return ok;
        },
      },
    });

  it('issues no session when the credential is reset after the password was verified', async () => {
    const pw = 'race-password-12345';
    const u = await racer('race1@example.test', pw);
    const reset = async () => {
      await admin.query('UPDATE iam.user_credential SET password_hash = $2 WHERE user_account_id = $1', [
        u,
        await HASHER.hash('reset-by-someone-99'),
      ]);
    };
    const before = await counts(u);
    await expect(
      racing(reset).login({ email: 'race1@example.test', password: pw, tenantSlug: 'tenant-a' }, meta()),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
    expect(await counts(u)).toEqual(before);
    expect(before).toEqual({ s: 0, x: 0 });
  });

  it('a normal login with an unchanged credential still issues', async () => {
    const pw = 'steady-password-12345';
    const u = await racer('race2@example.test', pw);
    const r = await racing(async () => undefined).login(
      { email: 'race2@example.test', password: pw, tenantSlug: 'tenant-a' },
      meta(),
    );
    expect(r.status).toBe('AUTHENTICATED');
    expect(await counts(u)).toEqual({ s: 1, x: 1 });
  });

  it('the rehash path is atomic: success when the verified hash still matches, nothing when it changed', async () => {
    const weak = createPasswordHasher({ memoryKib: 512, timeCost: 1, parallelism: 1 });
    const pw = 'rehash-password-12345';
    const oldHash = await weak.hash(pw);
    const u = await racer('race3@example.test', pw, oldHash);
    const hashOf = async () =>
      (
        await admin.query<{ password_hash: string }>(
          'SELECT password_hash FROM iam.user_credential WHERE user_account_id = $1',
          [u],
        )
      ).rows[0]?.password_hash;

    const ok = await racing(async () => undefined).login(
      { email: 'race3@example.test', password: pw, tenantSlug: 'tenant-a' },
      meta(),
    );
    expect(ok.status).toBe('AUTHENTICATED');
    expect(await hashOf()).toContain('m=1024,t=1,p=1'); // upgraded together with the issuance

    // again with a weak hash, but the credential is replaced after verification: no rehash, no session
    await admin.query('UPDATE iam.user_credential SET password_hash = $2 WHERE user_account_id = $1', [
      u,
      oldHash,
    ]);
    const replacement = await weak.hash('someone-elses-password-1');
    const before = await counts(u);
    await expect(
      racing(async () => {
        await admin.query('UPDATE iam.user_credential SET password_hash = $2 WHERE user_account_id = $1', [
          u,
          replacement,
        ]);
      }).login({ email: 'race3@example.test', password: pw, tenantSlug: 'tenant-a' }, meta()),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
    expect(await hashOf()).toBe(replacement);
    expect(await counts(u)).toEqual(before);
  });
});
