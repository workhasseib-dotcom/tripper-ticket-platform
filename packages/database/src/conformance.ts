import type { ClientBase } from 'pg';

/**
 * Catalog conformance checks — docs/contracts/database/conventions.v1.md §1–§3 and 05-TENANCY.md §1.
 * Each check is a query returning one row per violation. The migration runner runs them inside every
 * migration's transaction (a non-conforming migration never commits) and CI runs them after migrating from zero.
 */
export interface Violation {
  readonly check: string;
  readonly object: string;
  readonly detail: string;
}

export const OWNER_ROLE = 'tos_owner';
export const MIGRATOR_ROLE = 'tos_migrator';
export const RESOLVER_ROLE = 'tos_resolver';
export const RUNTIME_ROLES = [
  'app_api',
  'app_auth',
  'app_ingress',
  'app_worker',
  'app_field',
  'app_portal',
  'app_reporting',
  'app_relay',
] as const;
export const NOLOGIN_ROLES = [OWNER_ROLE, RESOLVER_ROLE] as const;
const ALL_ROLES = [...NOLOGIN_ROLES, MIGRATOR_ROLE, ...RUNTIME_ROLES];

/** The only tenant policy expression accepted (contract §2), exactly as PostgreSQL prints it back. */
export const TENANT_PREDICATE = '(tenant_id = sys.current_tenant_id())';

/**
 * Permissive policies other than the tenant predicate (05 §2a relay policy, field/portal assignment policies).
 * Each entry is reviewed with its migration and pins the exact expressions; anything not listed fails.
 */
export const ALLOWED_POLICIES: readonly {
  readonly table: string; // schema.table
  readonly policy: string;
  readonly using: string | null;
  readonly withCheck: string | null;
}[] = [
  // M1-B (0005): read-only membership scan for the NOLOGIN resolver role, used by the pre-tenant login lookup and
  // the exclusivity guard of administrative credential resets. Reachable only through pinned definer functions.
  {
    table: 'iam.entity_membership',
    policy: 'resolver_membership_scan',
    using: 'true',
    withCheck: null,
  },
];

/** Relations allowed in the technical `sys` schema (pinned by equality). */
export const SYS_RELATIONS = ['schema_migration', 'table_class'] as const;

// Names and expressions are compile-time constants (never input), inlined as SQL literals.
const lit = (s: string | null) => (s === null ? 'NULL' : `'${s.replace(/'/g, "''")}'`);
const list = (names: readonly string[]) => `ARRAY[${names.map(lit).join(', ')}]::text[]`;
const NOLOGIN = list(NOLOGIN_ROLES);
const ALL = list(ALL_ROLES);
const RUNTIME = list(RUNTIME_ROLES);
const OWNER = lit(OWNER_ROLE);
const MIGRATOR = lit(MIGRATOR_ROLE);
const RESOLVER = lit(RESOLVER_ROLE);
const PREDICATE = lit(TENANT_PREDICATE);
const ALLOWED = ALLOWED_POLICIES.length
  ? `(VALUES ${ALLOWED_POLICIES.map((p) => `(${lit(p.table)}, ${lit(p.policy)}, ${lit(p.using)}, ${lit(p.withCheck)})`).join(', ')})`
  : `(SELECT NULL::text, NULL::text, NULL::text, NULL::text WHERE false)`;

/** Schemas checked: everything a migration can create (system schemas excluded). */
const APP_NAMESPACES = `
  SELECT n.oid, n.nspname FROM pg_namespace n
  WHERE n.nspname NOT IN ('pg_catalog', 'information_schema') AND n.nspname NOT LIKE 'pg\\_%'`;

/**
 * Ordinary and partitioned tables in app schemas, partitions included (RLS, policies and grants are per
 * partition, never inherited). A partition takes the class registered for its partition root.
 */
const TABLES = `
  SELECT c.oid, n.nspname, c.relname, c.relrowsecurity, c.relforcerowsecurity, c.relispartition,
         coalesce(own.class, root_tc.class) AS class, own.class AS own_class
  FROM pg_class c
  JOIN (${APP_NAMESPACES}) n ON n.oid = c.relnamespace
  LEFT JOIN sys.table_class own ON own.schema_name = n.nspname AND own.table_name = c.relname
  LEFT JOIN pg_class root ON c.relispartition AND root.oid = pg_partition_root(c.oid)
  LEFT JOIN pg_namespace rn ON rn.oid = root.relnamespace
  LEFT JOIN sys.table_class root_tc ON root_tc.schema_name = rn.nspname AND root_tc.table_name = root.relname
  WHERE c.relkind IN ('r', 'p')`;

/** A column's effective base type: domains resolved, arrays reduced to their element type. */
const BASE_TYPE = `
  CASE WHEN ety.oid IS NOT NULL THEN coalesce(nullif(ety.typbasetype, 0), ety.oid)
       ELSE coalesce(nullif(ty.typbasetype, 0), ty.oid) END`;
const COLUMN_TYPES_FROM = `
  JOIN pg_type ty ON ty.oid = a.atttypid
  LEFT JOIN pg_type bty ON bty.oid = nullif(ty.typbasetype, 0)
  LEFT JOIN pg_type ety ON ety.oid = nullif(coalesce(bty.typelem, ty.typelem), 0)
    AND coalesce(bty.typcategory, ty.typcategory) = 'A'`;

const CHECKS: Record<string, string> = {
  // §1 — role attributes are pinned
  role_attributes: `
    SELECT r.rolname AS object,
           concat_ws(', ',
             CASE WHEN r.rolsuper THEN 'SUPERUSER' END,
             CASE WHEN r.rolbypassrls THEN 'BYPASSRLS' END,
             CASE WHEN r.rolcreaterole THEN 'CREATEROLE' END,
             CASE WHEN r.rolcreatedb THEN 'CREATEDB' END,
             CASE WHEN r.rolreplication THEN 'REPLICATION' END,
             CASE WHEN r.rolinherit THEN 'INHERIT' END,
             CASE WHEN r.rolcanlogin <> NOT (r.rolname = ANY (${NOLOGIN})) THEN 'wrong LOGIN attribute' END) AS detail
    FROM pg_roles r
    WHERE r.rolname = ANY (${ALL})
      AND (r.rolsuper OR r.rolbypassrls OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolinherit
           OR r.rolcanlogin = (r.rolname = ANY (${NOLOGIN})))
    UNION ALL
    SELECT x.name, 'role is missing' FROM unnest(${ALL}) AS x(name)
    WHERE NOT EXISTS (SELECT FROM pg_roles r WHERE r.rolname = x.name)`,

  // §1 — memberships pinned: migrator → owner and owner → resolver, both SET without INHERIT. A provisioning
  // administrator's ADMIN-only membership (managed PostgreSQL grants it to the creator) gives no privileges.
  role_membership: `
    SELECT m.rolname || ' → ' || g.rolname AS object,
           CASE WHEN (g.rolname, m.rolname) IN ((${OWNER}, ${MIGRATOR}), (${RESOLVER}, ${OWNER}))
                THEN 'must be SET without INHERIT' ELSE 'unexpected membership' END AS detail
    FROM pg_auth_members am
    JOIN pg_roles g ON g.oid = am.roleid
    JOIN pg_roles m ON m.oid = am.member
    WHERE (g.rolname = ANY (${ALL}) OR m.rolname = ANY (${ALL}))
      AND NOT ((g.rolname, m.rolname) IN ((${OWNER}, ${MIGRATOR}), (${RESOLVER}, ${OWNER})) AND am.set_option AND NOT am.inherit_option)
      AND NOT (NOT m.rolname = ANY (${ALL}) AND am.admin_option AND NOT am.set_option AND NOT am.inherit_option)
    UNION ALL
    SELECT x.m || ' → ' || x.g, 'membership is missing'
    FROM (VALUES (${OWNER}, ${MIGRATOR}), (${RESOLVER}, ${OWNER})) AS x(g, m)
    WHERE NOT EXISTS (SELECT FROM pg_auth_members am JOIN pg_roles g ON g.oid = am.roleid JOIN pg_roles m ON m.oid = am.member
                      WHERE g.rolname = x.g AND m.rolname = x.m)`,

  // §1 — runtime, migrator and resolver roles own nothing except the resolver's definer functions
  ownership: `
    SELECT format('%s %I.%I', 'relation', n.nspname, c.relname) AS object, 'owned by ' || r.rolname AS detail
    FROM pg_class c JOIN (${APP_NAMESPACES}) n ON n.oid = c.relnamespace JOIN pg_roles r ON r.oid = c.relowner
    WHERE r.rolname <> ${OWNER}
    UNION ALL
    SELECT format('function %I.%I', n.nspname, p.proname), 'owned by ' || r.rolname
    FROM pg_proc p JOIN (${APP_NAMESPACES}) n ON n.oid = p.pronamespace JOIN pg_roles r ON r.oid = p.proowner
    WHERE r.rolname NOT IN (${OWNER}, ${RESOLVER})
    UNION ALL
    SELECT format('schema %I', n.nspname), 'owned by ' || r.rolname
    FROM pg_namespace n JOIN pg_roles r ON r.oid = n.nspowner
    WHERE n.nspname NOT IN ('pg_catalog', 'information_schema', 'public') AND n.nspname NOT LIKE 'pg\\_%' AND r.rolname <> ${OWNER}
    UNION ALL
    SELECT 'large object ' || l.oid, 'large objects are not used (no RLS); owned by ' || pg_get_userbyid(l.lomowner)
    FROM pg_largeobject_metadata l`,

  // nothing lives in public
  public_schema_empty: `
    SELECT format('%I.%I', 'public', c.relname) AS object, 'objects belong in a context schema' AS detail
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public'
    UNION ALL
    SELECT format('public.%I()', p.proname), 'functions belong in a context schema'
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public'`,

  // every table is classified; sys holds only the runner's relations; registrations point at real tables
  table_registered: `
    SELECT format('%I.%I', nspname, relname) AS object, 'not registered in sys.table_class' AS detail
    FROM (${TABLES}) t WHERE class IS NULL AND nspname <> 'sys'
    UNION ALL
    SELECT format('%I.%I', 'sys', c.relname), 'sys holds only ' || array_to_string(${list(SYS_RELATIONS)}, ', ')
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'sys' AND c.relkind IN ('r', 'p', 'v', 'm', 'f') AND NOT c.relname = ANY (${list(SYS_RELATIONS)})
    UNION ALL
    SELECT format('%I.%I', tc.schema_name, tc.table_name), 'registered in sys.table_class but does not exist'
    FROM sys.table_class tc
    WHERE to_regclass(format('%I.%I', tc.schema_name, tc.table_name)) IS NULL
    UNION ALL
    SELECT format('%I.%I', t.nspname, t.relname), 'has a tenant_id column, so it must be classified tenant'
    FROM (${TABLES}) t
    WHERE coalesce(t.class, 'unregistered') <> 'tenant'
      AND EXISTS (SELECT FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'tenant_id' AND NOT a.attisdropped)`,

  // relation kinds without row security are not allowed; views run with the caller's rights
  relation_kinds: `
    SELECT format('%I.%I', n.nspname, c.relname) AS object,
           CASE c.relkind WHEN 'm' THEN 'materialized views cannot carry RLS — use a table with RLS or a security_invoker view'
                          WHEN 'f' THEN 'foreign tables are not allowed'
                          ELSE 'views must be created WITH (security_invoker = true)' END AS detail
    FROM pg_class c JOIN (${APP_NAMESPACES}) n ON n.oid = c.relnamespace
    WHERE c.relkind IN ('m', 'f')
       OR (c.relkind = 'v' AND NOT coalesce(c.reloptions, '{}') && ARRAY['security_invoker=true', 'security_invoker=on'])`,

  // §2 — tenant tables: tenant_id uuid NOT NULL
  tenant_column: `
    SELECT format('%I.%I', t.nspname, t.relname) AS object, 'tenant table needs tenant_id uuid NOT NULL' AS detail
    FROM (${TABLES}) t
    WHERE t.class = 'tenant' AND NOT EXISTS (
      SELECT FROM pg_attribute a
      WHERE a.attrelid = t.oid AND a.attname = 'tenant_id' AND a.atttypid = 'uuid'::regtype AND a.attnotnull AND NOT a.attisdropped)`,

  // §2 — RLS enabled and forced on the table and on every partition, at least one policy, and every permissive
  // policy is exactly the tenant predicate (or explicitly allow-listed). Restrictive policies only narrow access.
  tenant_rls: `
    SELECT format('%I.%I', t.nspname, t.relname) AS object,
           concat_ws(', ',
             CASE WHEN NOT t.relrowsecurity THEN 'RLS not enabled' END,
             CASE WHEN NOT t.relforcerowsecurity THEN 'RLS not forced' END,
             CASE WHEN NOT EXISTS (SELECT FROM pg_policy p WHERE p.polrelid = t.oid AND p.polpermissive) THEN 'no permissive policy' END) AS detail
    FROM (${TABLES}) t
    WHERE t.class = 'tenant'
      AND (NOT t.relrowsecurity OR NOT t.relforcerowsecurity OR NOT EXISTS (SELECT FROM pg_policy p WHERE p.polrelid = t.oid AND p.polpermissive))
    UNION ALL
    SELECT format('%I.%I policy %I', t.nspname, t.relname, p.polname),
           'permissive policy must be exactly ' || ${PREDICATE} || ' in USING and WITH CHECK, or be allow-listed'
    FROM (${TABLES}) t JOIN pg_policy p ON p.polrelid = t.oid
    CROSS JOIN LATERAL (SELECT pg_get_expr(p.polqual, p.polrelid) AS q, pg_get_expr(p.polwithcheck, p.polrelid) AS w) e
    WHERE t.class = 'tenant' AND p.polpermissive
      AND NOT ((e.q IS NULL OR e.q = ${PREDICATE}) AND (e.w IS NULL OR e.w = ${PREDICATE}) AND (e.q IS NOT NULL OR e.w IS NOT NULL))
      AND NOT EXISTS (SELECT FROM ${ALLOWED} AS al(tbl, pol, u, wc)
                      WHERE al.tbl = format('%I.%I', t.nspname, t.relname) AND al.pol = p.polname
                        AND al.u IS NOT DISTINCT FROM e.q AND al.wc IS NOT DISTINCT FROM e.w)`,

  // §2 — UNIQUE (tenant_id, id) so children can reference (tenant_id, x_id)
  tenant_unique_id: `
    SELECT format('%I.%I', t.nspname, t.relname) AS object, 'needs UNIQUE (tenant_id, id)' AS detail
    FROM (${TABLES}) t
    WHERE t.class = 'tenant' AND NOT EXISTS (
      SELECT FROM pg_index i
      WHERE i.indrelid = t.oid AND i.indisunique AND i.indnkeyatts = 2 AND i.indpred IS NULL
        AND (SELECT array_agg(a.attname::text ORDER BY k.ord) FROM unnest(i.indkey) WITH ORDINALITY k(attnum, ord)
             JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = k.attnum) = ARRAY['tenant_id', 'id'])`,

  // §2 — every FK from a tenant table to a tenant table is composite with tenant_id first on both sides
  tenant_composite_fk: `
    SELECT format('%I.%I %I', t.nspname, t.relname, con.conname) AS object,
           'FK between tenant tables must be (tenant_id, …) → (tenant_id, …)' AS detail
    FROM pg_constraint con
    JOIN (${TABLES}) t ON t.oid = con.conrelid
    JOIN (${TABLES}) ref ON ref.oid = con.confrelid
    WHERE con.contype = 'f' AND t.class = 'tenant' AND ref.class = 'tenant'
      AND ((SELECT attname FROM pg_attribute WHERE attrelid = con.conrelid AND attnum = con.conkey[1]) IS DISTINCT FROM 'tenant_id'
        OR (SELECT attname FROM pg_attribute WHERE attrelid = con.confrelid AND attnum = con.confkey[1]) IS DISTINCT FROM 'tenant_id')
    UNION ALL
    SELECT format('%I.%I %I', t.nspname, t.relname, con.conname), 'global or technical tables must not reference tenant tables'
    FROM pg_constraint con
    JOIN (${TABLES}) t ON t.oid = con.conrelid
    JOIN (${TABLES}) ref ON ref.oid = con.confrelid
    WHERE con.contype = 'f' AND t.class IN ('global', 'technical') AND ref.class = 'tenant'`,

  // §3 — money columns are bigint; no floating point or money type anywhere (domains and arrays included);
  // FX rates numeric(20,10)
  column_types: `
    SELECT format('%I.%I.%I', t.nspname, t.relname, a.attname) AS object,
           CASE WHEN a.attname LIKE '%\\_minor' AND a.atttypid <> 'bigint'::regtype THEN '*_minor must be bigint'
                WHEN ${BASE_TYPE} IN ('real'::regtype, 'double precision'::regtype) THEN 'floating point is not allowed'
                WHEN ${BASE_TYPE} = 'money'::regtype THEN 'the money type is not allowed'
                ELSE 'rate columns must be numeric(20,10)' END AS detail
    FROM (${TABLES}) t
    JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum > 0 AND NOT a.attisdropped
    ${COLUMN_TYPES_FROM}
    WHERE NOT t.relispartition
      AND ((a.attname LIKE '%\\_minor' AND a.atttypid <> 'bigint'::regtype)
       OR ${BASE_TYPE} IN ('real'::regtype, 'double precision'::regtype, 'money'::regtype)
       OR (a.attname ~ '(^|_)rate$' AND NOT (a.atttypid = 'numeric'::regtype AND a.atttypmod = ((20 << 16) | 10) + 4)))`,

  // §3 — status columns: NOT NULL and a CHECK on that column alone listing its values (generated from contracts)
  status_check: `
    SELECT format('%I.%I.%I', t.nspname, t.relname, a.attname) AS object,
           'status column needs NOT NULL and a CHECK (<column> IN (…values…)) on that column alone' AS detail
    FROM (${TABLES}) t JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum > 0 AND NOT a.attisdropped
    WHERE NOT t.relispartition AND (a.attname = 'status' OR a.attname LIKE '%\\_status')
      AND (NOT a.attnotnull OR NOT EXISTS (
        SELECT FROM pg_constraint c
        WHERE c.conrelid = t.oid AND c.contype = 'c' AND c.conkey = ARRAY[a.attnum]
          AND pg_get_constraintdef(c.oid) ~ ('^CHECK \\(\\(' || a.attname || ' = ANY \\(ARRAY\\[.+\\]\\)\\)\\)$')))`,

  // §2 — definer functions pin search_path and are owned by the NOLOGIN resolver role (which owns no tables)
  definer_functions: `
    SELECT format('%I.%I', n.nspname, p.proname) AS object,
           CASE WHEN NOT EXISTS (SELECT FROM unnest(coalesce(p.proconfig, '{}')) cfg WHERE cfg LIKE 'search\\_path=%')
                THEN 'SECURITY DEFINER without a pinned search_path' ELSE 'SECURITY DEFINER must be owned by ' || ${RESOLVER} END AS detail
    FROM pg_proc p JOIN (${APP_NAMESPACES}) n ON n.oid = p.pronamespace JOIN pg_roles r ON r.oid = p.proowner
    WHERE p.prosecdef
      AND (NOT EXISTS (SELECT FROM unnest(coalesce(p.proconfig, '{}')) cfg WHERE cfg LIKE 'search\\_path=%') OR r.rolname <> ${RESOLVER})`,

  // functions are never executable by PUBLIC (grants are explicit per role)
  function_public_execute: `
    SELECT format('%I.%I', n.nspname, p.proname) AS object, 'EXECUTE granted to PUBLIC' AS detail
    FROM pg_proc p JOIN (${APP_NAMESPACES}) n ON n.oid = p.pronamespace
    WHERE EXISTS (SELECT FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) x WHERE x.grantee = 0 AND x.privilege_type = 'EXECUTE')`,

  // §1 — runtime roles never receive DDL-like privileges, anywhere
  runtime_privileges: `
    SELECT format('%I.%I', n.nspname, c.relname) AS object, r.rolname || ' has ' || x.privilege_type AS detail
    FROM pg_class c JOIN (${APP_NAMESPACES}) n ON n.oid = c.relnamespace
    CROSS JOIN LATERAL aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) x
    JOIN pg_roles r ON r.oid = x.grantee
    WHERE c.relkind IN ('r', 'p', 'v') AND r.rolname = ANY (${RUNTIME}) AND x.privilege_type IN ('TRUNCATE', 'REFERENCES', 'TRIGGER')
    UNION ALL
    SELECT format('schema %I', n.nspname), r.rolname || ' has CREATE'
    FROM pg_namespace n JOIN pg_roles r ON r.rolname = ANY (${RUNTIME})
    WHERE has_schema_privilege(r.oid, n.oid, 'CREATE') AND n.nspname NOT LIKE 'pg\\_%'
    UNION ALL
    SELECT format('database %I', current_database()), r.rolname || ' has ' || x.priv
    FROM pg_roles r CROSS JOIN (VALUES ('CREATE'), ('TEMPORARY')) AS x(priv)
    WHERE r.rolname = ANY (${RUNTIME}) AND has_database_privilege(r.oid, current_database(), x.priv)`,
};

export const CHECK_NAMES = Object.keys(CHECKS);

export class ConformanceSetupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConformanceSetupError';
  }
}

/** Runs every check; an empty result means the database conforms. Fails if the classification table is missing. */
export async function conformance(client: ClientBase): Promise<Violation[]> {
  const ready = await client.query<{ ok: boolean }>(
    `SELECT to_regclass('sys.table_class') IS NOT NULL AS ok`,
  );
  if (!ready.rows[0]?.ok)
    throw new ConformanceSetupError('sys.table_class is missing — the database is not migrated');
  const out: Violation[] = [];
  for (const [check, sql] of Object.entries(CHECKS)) {
    const { rows } = await client.query<{ object: string; detail: string }>(sql);
    for (const row of rows) out.push({ check, object: row.object, detail: row.detail });
  }
  return out;
}
