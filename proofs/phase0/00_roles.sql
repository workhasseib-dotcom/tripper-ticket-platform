-- Phase 0 gate proof: database roles (run as a superuser on a DISPOSABLE database).
-- Mirrors ARCHITECTURE §5: owner role for DDL; runtime roles without BYPASSRLS.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'tt_owner') THEN
    CREATE ROLE tt_owner NOLOGIN NOBYPASSRLS; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'tt_app') THEN
    CREATE ROLE tt_app LOGIN NOBYPASSRLS NOSUPERUSER NOCREATEDB NOCREATEROLE; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'tt_worker') THEN
    CREATE ROLE tt_worker LOGIN NOBYPASSRLS NOSUPERUSER NOCREATEDB NOCREATEROLE; END IF;
  -- owner of the few SECURITY DEFINER lookups that must run before an entity is chosen;
  -- NOLOGIN and never granted to a runtime role, so it is reachable only via those functions
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'tt_definer') THEN
    CREATE ROLE tt_definer NOLOGIN BYPASSRLS; END IF;
  -- the auth module's own connection pool: the only role that may run pre-login functions
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'tt_auth') THEN
    CREATE ROLE tt_auth LOGIN NOBYPASSRLS NOSUPERUSER NOCREATEDB NOCREATEROLE; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'tt_reporting') THEN
    CREATE ROLE tt_reporting LOGIN NOBYPASSRLS NOSUPERUSER NOCREATEDB NOCREATEROLE; END IF;
END $$;
