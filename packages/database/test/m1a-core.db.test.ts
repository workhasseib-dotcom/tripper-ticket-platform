import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { asOwner, conformance, migrate } from '../src/index.js';
import { connect, createTestDatabase, urlFor } from './harness.js';

const A = '01900000-0000-7000-8000-00000000000a';
const B = '01900000-0000-7000-8000-00000000000b';
const USER_A = '01900000-0000-7000-8000-00000000001a';
const USER_B = '01900000-0000-7000-8000-00000000001b';
const USER_A2 = '01900000-0000-7000-8000-00000000001c';
const ENTITY_A = '01900000-0000-7000-8000-00000000002a';
const ENTITY_B = '01900000-0000-7000-8000-00000000002b';
const ENTITY_A2 = '01900000-0000-7000-8000-00000000002c';
const MEMBER_A = '01900000-0000-7000-8000-00000000003a';
const MEMBER_B = '01900000-0000-7000-8000-00000000003b';
const MEMBER_A2 = '01900000-0000-7000-8000-00000000003c';
const ROLE_A = '01900000-0000-7000-8000-00000000004a';
const ROLE_B = '01900000-0000-7000-8000-00000000004b';
const POLICY_A = '01900000-0000-7000-8000-00000000005a';
const POLICY_B = '01900000-0000-7000-8000-00000000005b';
const AUDIT_A = '01900000-0000-7000-8000-00000000006a';
const AUDIT_B = '01900000-0000-7000-8000-00000000006b';
const OUTBOX_A = '01900000-0000-7000-8000-00000000007a';
const OUTBOX_B = '01900000-0000-7000-8000-00000000007b';

let db: Awaited<ReturnType<typeof createTestDatabase>>;
let client: pg.Client;

async function expectError(sql: string, pattern: RegExp, params: unknown[] = []): Promise<void> {
  await client.query('SAVEPOINT expected_error');
  await expect(client.query(sql, params)).rejects.toThrow(pattern);
  await client.query('ROLLBACK TO SAVEPOINT expected_error');
}

async function asTenant<T>(tenant: string, fn: () => Promise<T>): Promise<T> {
  await client.query('BEGIN');
  try {
    await client.query('SET LOCAL ROLE app_api');
    await client.query(`SELECT set_config('app.tenant_id', $1, true)`, [tenant]);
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
    `INSERT INTO tenancy.tenant (id, slug, display_name, status) VALUES
       ($1, 'tenant-a', 'Tenant A', 'ACTIVE'), ($2, 'tenant-b', 'Tenant B', 'ACTIVE')`,
    [A, B],
  );
  await client.query(
    `INSERT INTO iam.user_account (id, email_normalized, display_name, status) VALUES
       ($1, 'a@example.test', 'User A', 'ACTIVE'), ($2, 'b@example.test', 'User B', 'ACTIVE'),
       ($3, 'a2@example.test', 'User A2', 'ACTIVE')`,
    [USER_A, USER_B, USER_A2],
  );
  await client.query(
    `INSERT INTO tenancy.business_entity (tenant_id, id, code, legal_name, status) VALUES
       ($1, $2, 'A', 'Entity A', 'ACTIVE'), ($3, $4, 'B', 'Entity B', 'ACTIVE')`,
    [A, ENTITY_A, B, ENTITY_B],
  );
  await client.query(
    `INSERT INTO iam.entity_membership
       (tenant_id, id, user_account_id, business_entity_id, kind, status) VALUES
       ($1, $2, $3, $4, 'STAFF', 'ACTIVE'), ($5, $6, $7, $8, 'STAFF', 'ACTIVE'),
       ($1, $9, $10, $4, 'STAFF', 'ACTIVE')`,
    [A, MEMBER_A, USER_A, ENTITY_A, B, MEMBER_B, USER_B, ENTITY_B, MEMBER_A2, USER_A2],
  );
  await client.query(
    `INSERT INTO iam.role (tenant_id, id, key, name, status) VALUES
       ($1, $2, 'owner', 'Owner', 'ACTIVE'), ($3, $4, 'owner', 'Owner', 'ACTIVE')`,
    [A, ROLE_A, B, ROLE_B],
  );
  await client.query(
    `INSERT INTO iam.permission (key, description) VALUES ('tenancy.read', 'Read tenant records')`,
  );
  await client.query(
    `INSERT INTO iam.role_permission (tenant_id, role_id, permission_key) VALUES
       ($1, $2, 'tenancy.read'), ($3, $4, 'tenancy.read')`,
    [A, ROLE_A, B, ROLE_B],
  );
  await client.query(
    `INSERT INTO iam.membership_role
       (tenant_id, membership_id, role_id, business_entity_id, scope) VALUES
       ($1, $2, $3, $4, 'GLOBAL'), ($5, $6, $7, $8, 'GLOBAL')`,
    [A, MEMBER_A, ROLE_A, ENTITY_A, B, MEMBER_B, ROLE_B, ENTITY_B],
  );
  await client.query(
    `INSERT INTO rules.policy_version
       (tenant_id, id, policy_key, version, status, document, created_by_membership_id) VALUES
       ($1, $2, 'security.session', 1, 'DRAFT', '{"ttl":900}', $3),
       ($4, $5, 'security.session', 1, 'DRAFT', '{"ttl":600}', $6)`,
    [A, POLICY_A, MEMBER_A, B, POLICY_B, MEMBER_B],
  );
  await client.query(
    `UPDATE rules.policy_version
     SET status = 'APPROVED', approved_by_membership_id = created_by_membership_id,
         approved_at = clock_timestamp()
     WHERE id IN ($1, $2)`,
    [POLICY_A, POLICY_B],
  );
  await client.query(
    `INSERT INTO audit.event
       (tenant_id, id, actor_type, actor_account_id, actor_membership_id, action, subject_type,
        subject_id, request_id, correlation_id, metadata) VALUES
       ($1, $2, 'USER', $3, $4, 'iam.membership.created', 'iam.entity_membership', $4, $2, $2, '{}'),
       ($5, $6, 'USER', $7, $8, 'iam.membership.created', 'iam.entity_membership', $8, $6, $6, '{}')`,
    [A, AUDIT_A, USER_A, MEMBER_A, B, AUDIT_B, USER_B, MEMBER_B],
  );
  await client.query(
    `INSERT INTO outbox.event
       (tenant_id, id, event_type, aggregate_type, aggregate_id, payload, idempotency_key, status) VALUES
       ($1, $2, 'iam.membership.created', 'iam.entity_membership', $3, '{}', 'member-a-v1', 'PENDING'),
       ($4, $5, 'iam.membership.created', 'iam.entity_membership', $6, '{}', 'member-b-v1', 'PENDING')`,
    [A, OUTBOX_A, MEMBER_A, B, OUTBOX_B, MEMBER_B],
  );
});

afterAll(async () => {
  await client?.end();
  await db?.drop();
});

describe('M1-A catalog and role conformance', () => {
  it('conforms with FORCE RLS, composite tenant keys and pinned role attributes', async () => {
    expect(await asOwner(client, () => conformance(client))).toEqual([]);
    const { rows } = await client.query<{ rolname: string; rolsuper: boolean; rolbypassrls: boolean }>(
      `SELECT rolname, rolsuper, rolbypassrls FROM pg_roles
       WHERE rolname IN ('app_api', 'app_worker') ORDER BY rolname`,
    );
    expect(rows).toEqual([
      { rolname: 'app_api', rolsuper: false, rolbypassrls: false },
      { rolname: 'app_worker', rolsuper: false, rolbypassrls: false },
    ]);
  });

  it('denies role creation, DDL and RLS disablement to runtime roles', async () => {
    await asTenant(A, async () => {
      await expectError('CREATE ROLE escaped', /permission denied/);
      await expectError('CREATE TABLE tenancy.escaped (id integer)', /permission denied/);
      await expectError('ALTER TABLE tenancy.business_entity DISABLE ROW LEVEL SECURITY', /must be owner/);
    });
  });

  it('restores FORCE RLS after successful FK validation and after rollback', async () => {
    const rlsState = async () =>
      (
        await client.query<{ relation: string; relrowsecurity: boolean; relforcerowsecurity: boolean }>(
          `SELECT oid::regclass::text AS relation, relrowsecurity, relforcerowsecurity
           FROM pg_class
           WHERE oid IN ('audit.event'::regclass, 'iam.entity_membership'::regclass)
           ORDER BY relation`,
        )
      ).rows;

    const forced = [
      { relation: 'audit.event', relrowsecurity: true, relforcerowsecurity: true },
      { relation: 'iam.entity_membership', relrowsecurity: true, relforcerowsecurity: true },
    ];
    expect(await rlsState()).toEqual(forced);
    expect(
      (
        await client.query<{ convalidated: boolean }>(
          `SELECT convalidated FROM pg_constraint
           WHERE conname = 'audit_event_actor_membership_identity_fkey'`,
        )
      ).rows[0],
    ).toEqual({ convalidated: true });

    await client.query('BEGIN');
    try {
      await client.query('SET LOCAL ROLE tos_owner');
      await client.query('LOCK TABLE audit.event, iam.entity_membership IN ACCESS EXCLUSIVE MODE');
      await client.query('ALTER TABLE audit.event NO FORCE ROW LEVEL SECURITY');
      await client.query('ALTER TABLE iam.entity_membership NO FORCE ROW LEVEL SECURITY');
      expect(await rlsState()).toEqual([
        { relation: 'audit.event', relrowsecurity: true, relforcerowsecurity: false },
        { relation: 'iam.entity_membership', relrowsecurity: true, relforcerowsecurity: false },
      ]);
      await expect(client.query('SELECT 1 / 0')).rejects.toThrow(/division by zero/);
    } finally {
      await client.query('ROLLBACK');
    }

    expect(await rlsState()).toEqual(forced);
    await asTenant(A, async () => {
      expect((await client.query('SELECT id FROM audit.event ORDER BY id')).rows).toEqual([{ id: AUDIT_A }]);
    });
  });
});

describe('M1-A tenant and business-entity isolation', () => {
  it('isolates SELECT, INSERT, UPDATE and DELETE between tenant A and tenant B', async () => {
    await asTenant(A, async () => {
      expect((await client.query('SELECT id FROM tenancy.business_entity')).rows).toEqual([{ id: ENTITY_A }]);
      await expectError(
        `INSERT INTO tenancy.business_entity (tenant_id, code, legal_name, status)
         VALUES ($1, 'SPOOF', 'Spoofed', 'ACTIVE')`,
        /row-level security/,
        [B],
      );
      expect(
        (
          await client.query('UPDATE tenancy.business_entity SET legal_name = legal_name WHERE id = $1', [
            ENTITY_B,
          ])
        ).rowCount,
      ).toBe(0);
      await expectError(
        'UPDATE tenancy.business_entity SET tenant_id = $1 WHERE id = $2',
        /row-level security/,
        [B, ENTITY_A],
      );
      expect(
        (await client.query('DELETE FROM tenancy.business_entity WHERE id = $1', [ENTITY_B])).rowCount,
      ).toBe(0);
    });
  });

  it('fails closed for missing and empty tenant context', async () => {
    await client.query('BEGIN');
    try {
      await client.query('SET LOCAL ROLE app_api');
      expect((await client.query('SELECT * FROM tenancy.business_entity')).rowCount).toBe(0);
      await client.query(`SELECT set_config('app.tenant_id', '', true)`);
      expect((await client.query('SELECT * FROM iam.entity_membership')).rowCount).toBe(0);
      await expectError(
        `INSERT INTO iam.role (tenant_id, key, name, status) VALUES ($1, 'missing', 'Missing', 'ACTIVE')`,
        /row-level security/,
        [A],
      );
    } finally {
      await client.query('ROLLBACK');
      await client.query('RESET ROLE');
    }
  });

  it('rejects cross-tenant business-entity, membership and role references', async () => {
    await asTenant(A, async () => {
      await expectError(
        `INSERT INTO iam.entity_membership
          (tenant_id, user_account_id, business_entity_id, kind, status)
         VALUES ($1, $2, $3, 'STAFF', 'ACTIVE')`,
        /foreign key/,
        [A, USER_A, ENTITY_B],
      );
      await expectError(
        `INSERT INTO iam.membership_role
          (tenant_id, membership_id, role_id, business_entity_id, scope)
         VALUES ($1, $2, $3, $4, 'GLOBAL')`,
        /foreign key/,
        [A, MEMBER_A, ROLE_B, ENTITY_A],
      );
      await client.query(
        `INSERT INTO tenancy.business_entity (tenant_id, id, code, legal_name, status)
         VALUES ($1, $2, 'A2', 'Entity A2', 'ACTIVE')`,
        [A, ENTITY_A2],
      );
      await expectError(
        `INSERT INTO iam.membership_role
          (tenant_id, membership_id, role_id, business_entity_id, scope)
         VALUES ($1, $2, $3, $4, 'GLOBAL')`,
        /foreign key/,
        [A, MEMBER_A, ROLE_A, ENTITY_A2],
      );
    });
  });
});

describe('M1-A policy, audit and outbox invariants', () => {
  it('requires every new policy version to enter as an unapproved DRAFT', async () => {
    await asTenant(A, async () => {
      await client.query(
        `INSERT INTO rules.policy_version
          (tenant_id, policy_key, version, status, document, created_by_membership_id)
         VALUES ($1, 'review.valid-draft', 1, 'DRAFT', '{}', $2)`,
        [A, MEMBER_A],
      );
      await expectError(
        `INSERT INTO rules.policy_version
          (tenant_id, policy_key, version, status, document, created_by_membership_id,
           approved_by_membership_id, approved_at)
         VALUES ($1, 'review.fake-approval', 1, 'DRAFT', '{}', $2, $2, clock_timestamp())`,
        /DRAFT|approval/,
        [A, MEMBER_A],
      );
      for (const status of ['APPROVED', 'ACTIVE', 'SUPERSEDED']) {
        await expectError(
          `INSERT INTO rules.policy_version
            (tenant_id, policy_key, version, status, document, created_by_membership_id,
             approved_by_membership_id, approved_at)
           VALUES ($1, $2, 1, $3, '{}', $4, $4, clock_timestamp())`,
          /must begin in DRAFT/,
          [A, `review.direct-${status.toLowerCase()}`, status, MEMBER_A],
        );
      }
    });
  });

  it('binds USER audit provenance to the same tenant and user account', async () => {
    await asTenant(A, async () => {
      const insert = `INSERT INTO audit.event
        (tenant_id, actor_type, actor_account_id, actor_membership_id, action, subject_type,
         request_id, correlation_id)
        VALUES ($1, $2, $3, $4, 'audit.reviewed', 'audit.event', $5, $5)`;
      await client.query(insert, [A, 'USER', USER_A, null, '01900000-0000-7000-8000-000000000081']);
      await client.query(insert, [A, 'USER', USER_A, MEMBER_A, '01900000-0000-7000-8000-000000000082']);
      await client.query(insert, [A, 'SYSTEM', null, null, '01900000-0000-7000-8000-000000000083']);
      await expectError(insert, /audit_event_user_actor_account_required/, [
        A,
        'USER',
        null,
        null,
        '01900000-0000-7000-8000-000000000084',
      ]);
      await expectError(insert, /audit_event_actor_membership_identity_fkey/, [
        A,
        'USER',
        USER_A,
        MEMBER_A2,
        '01900000-0000-7000-8000-000000000085',
      ]);
      await expectError(insert, /audit_event_actor_membership_identity_fkey/, [
        A,
        'USER',
        USER_B,
        MEMBER_B,
        '01900000-0000-7000-8000-000000000086',
      ]);
      await expectError(insert, /audit_event_membership_requires_account/, [
        A,
        'SYSTEM',
        null,
        MEMBER_A,
        '01900000-0000-7000-8000-000000000087',
      ]);
    });
  });

  it('accepts only current membership-role scopes with an explicit entity target', async () => {
    await asTenant(A, async () => {
      for (const scope of ['ASSIGNED', 'OWN']) {
        await client.query(
          `INSERT INTO iam.membership_role
            (tenant_id, membership_id, role_id, business_entity_id, scope)
           VALUES ($1, $2, $3, $4, $5)`,
          [A, MEMBER_A, ROLE_A, ENTITY_A, scope],
        );
      }
      for (const scope of ['BRANCH', 'TEAM']) {
        await expectError(
          `INSERT INTO iam.membership_role
            (tenant_id, membership_id, role_id, business_entity_id, scope)
           VALUES ($1, $2, $3, $4, $5)`,
          /membership_role_supported_scope_check/,
          [A, MEMBER_A, ROLE_A, ENTITY_A, scope],
        );
      }
      await expectError(
        `INSERT INTO iam.membership_role
          (tenant_id, membership_id, role_id, business_entity_id, scope)
         VALUES ($1, $2, $3, NULL, 'GLOBAL')`,
        /null value/,
        [A, MEMBER_A, ROLE_A],
      );
    });
  });

  it('isolates policies and preserves approved policy content and history', async () => {
    await asTenant(A, async () => {
      expect((await client.query('SELECT id FROM rules.policy_version')).rows).toEqual([{ id: POLICY_A }]);
      expect(
        (await client.query('UPDATE rules.policy_version SET document = document WHERE id = $1', [POLICY_B]))
          .rowCount,
      ).toBe(0);
      await expectError(`UPDATE rules.policy_version SET document = '{"ttl":1}' WHERE id = $1`, /immutable/, [
        POLICY_A,
      ]);
      await expectError('DELETE FROM rules.policy_version WHERE id = $1', /permission denied/, [POLICY_A]);
    });
  });

  it('allows only forward policy lifecycle changes without changing approved content', async () => {
    await client.query('BEGIN');
    try {
      await client.query(`UPDATE rules.policy_version SET status = 'ACTIVE' WHERE id = $1`, [POLICY_A]);
      await client.query(`UPDATE rules.policy_version SET status = 'SUPERSEDED' WHERE id = $1`, [POLICY_A]);
      await expectError(`UPDATE rules.policy_version SET status = 'ACTIVE' WHERE id = $1`, /invalid policy/, [
        POLICY_A,
      ]);
      await expectError('DELETE FROM rules.policy_version WHERE id = $1', /historical/, [POLICY_A]);
    } finally {
      await client.query('ROLLBACK');
    }
  });

  it('requires monotonic policy version numbers per tenant and policy key', async () => {
    await asTenant(A, async () => {
      await expectError(
        `INSERT INTO rules.policy_version
          (tenant_id, policy_key, version, status, document, created_by_membership_id)
         VALUES ($1, 'security.session', 3, 'DRAFT', '{}', $2)`,
        /next monotonic version/,
        [A, MEMBER_A],
      );
      await client.query(
        `INSERT INTO rules.policy_version
          (tenant_id, policy_key, version, status, document, created_by_membership_id)
         VALUES ($1, 'security.session', 2, 'DRAFT', '{}', $2)`,
        [A, MEMBER_A],
      );
    });
  });

  it('permits at most one active version for each tenant policy key', async () => {
    await client.query('BEGIN');
    try {
      await client.query(`UPDATE rules.policy_version SET status = 'ACTIVE' WHERE id = $1`, [POLICY_A]);
      const next = '01900000-0000-7000-8000-00000000005c';
      await client.query(
        `INSERT INTO rules.policy_version
          (tenant_id, id, policy_key, version, status, document, created_by_membership_id)
         VALUES ($1, $2, 'security.session', 2, 'DRAFT', '{}', $3)`,
        [A, next, MEMBER_A],
      );
      await client.query(
        `UPDATE rules.policy_version
         SET status = 'APPROVED', approved_by_membership_id = $1, approved_at = clock_timestamp()
         WHERE id = $2`,
        [MEMBER_A, next],
      );
      await expectError(`UPDATE rules.policy_version SET status = 'ACTIVE' WHERE id = $1`, /duplicate key/, [
        next,
      ]);
    } finally {
      await client.query('ROLLBACK');
    }
  });

  it('makes audit history append-only for every database principal', async () => {
    await client.query('BEGIN');
    try {
      await expectError(`UPDATE audit.event SET metadata = '{"changed":true}' WHERE id = $1`, /append-only/, [
        AUDIT_A,
      ]);
      await expectError('DELETE FROM audit.event WHERE id = $1', /append-only/, [AUDIT_A]);
      await expectError('TRUNCATE audit.event', /append-only/);
    } finally {
      await client.query('ROLLBACK');
    }
  });

  it('isolates outbox events and enforces tenant-scoped idempotency', async () => {
    await asTenant(A, async () => {
      expect((await client.query('SELECT id FROM outbox.event')).rows).toEqual([{ id: OUTBOX_A }]);
      await expectError(
        `INSERT INTO outbox.event
          (tenant_id, event_type, aggregate_type, aggregate_id, payload, idempotency_key, status)
         VALUES ($1, 'iam.membership.created', 'iam.entity_membership', $2, '{}', 'member-a-v1', 'PENDING')`,
        /duplicate key/,
        [A, MEMBER_A],
      );
      await expectError(
        `INSERT INTO outbox.event
          (tenant_id, event_type, aggregate_type, aggregate_id, payload, idempotency_key, status)
         VALUES ($1, 'iam.membership.created', 'iam.entity_membership', $2, '{}', 'spoof', 'PENDING')`,
        /row-level security/,
        [B, MEMBER_B],
      );
    });
  });
});
