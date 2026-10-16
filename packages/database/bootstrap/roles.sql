SET client_min_messages = warning;
-- Cluster-level roles — docs/contracts/database/conventions.v1.md §1. Idempotent; run by a cluster administrator
-- (local: scripts/db-local.sh; CI: the database job; managed PostgreSQL: a CREATEROLE administrator). Contains no
-- passwords: they are set out of band (local: generated into .local/, never committed; hosted: secrets manager).
-- Attributes are changed only where they differ, so a non-superuser administrator can run it again.
DO $$
DECLARE
  r record;
  cur pg_roles%ROWTYPE;
  changes text;
BEGIN
  FOR r IN
    SELECT * FROM (VALUES
      ('tos_owner', false),     -- owns every schema, table and function; assumed by the migration runner only
      ('tos_resolver', false),  -- owns the pre-tenant SECURITY DEFINER resolvers (05 §2a); owns no tables
      ('tos_migrator', true),   -- login used by the migration runner; may SET ROLE tos_owner, inherits nothing
      ('app_api', true),
      ('app_auth', true),       -- authentication state (M1-B): sessions, credentials, MFA; EXECUTE on iam.auth_* only
      ('app_ingress', true),
      ('app_worker', true),
      ('app_field', true),
      ('app_portal', true),
      ('app_reporting', true),
      ('app_relay', true)
    ) AS t(name, login)
  LOOP
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = r.name) THEN
      EXECUTE format('CREATE ROLE %I %s NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS NOINHERIT',
                     r.name, CASE WHEN r.login THEN 'LOGIN' ELSE 'NOLOGIN' END);
    ELSE
      SELECT * INTO cur FROM pg_roles WHERE rolname = r.name;
      changes := concat_ws(' ',
        CASE WHEN cur.rolcanlogin <> r.login THEN CASE WHEN r.login THEN 'LOGIN' ELSE 'NOLOGIN' END END,
        CASE WHEN cur.rolsuper THEN 'NOSUPERUSER' END,
        CASE WHEN cur.rolcreatedb THEN 'NOCREATEDB' END,
        CASE WHEN cur.rolcreaterole THEN 'NOCREATEROLE' END,
        CASE WHEN cur.rolreplication THEN 'NOREPLICATION' END,
        CASE WHEN cur.rolbypassrls THEN 'NOBYPASSRLS' END,
        CASE WHEN cur.rolinherit THEN 'NOINHERIT' END);
      IF changes <> '' THEN
        EXECUTE format('ALTER ROLE %I %s', r.name, changes);
      END IF;
    END IF;
  END LOOP;
END
$$;

-- The runner switches to tos_owner explicitly (SET LOCAL ROLE) and never holds its privileges implicitly.
GRANT tos_owner TO tos_migrator WITH INHERIT FALSE, SET TRUE;
-- Migrations hand resolver functions to tos_resolver (ALTER FUNCTION … OWNER TO needs SET on the new owner).
GRANT tos_resolver TO tos_owner WITH INHERIT FALSE, SET TRUE;
