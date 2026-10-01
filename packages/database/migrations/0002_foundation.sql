-- Foundation helpers used by every later migration (database contract §2–§4).

-- Tenant context of the current transaction (05 §1 rule 2). An empty value left on a pooled connection
-- yields NULL, so policies fail closed. Plain SQL, fully qualified, so the planner can inline it.
CREATE FUNCTION sys.current_tenant_id() RETURNS uuid
  LANGUAGE sql STABLE PARALLEL SAFE
  AS $$ SELECT NULLIF(pg_catalog.current_setting('app.tenant_id', true), '')::pg_catalog.uuid $$;

-- For definer functions and triggers that must refuse to run without a tenant context.
CREATE FUNCTION sys.require_tenant_id() RETURNS uuid
  LANGUAGE plpgsql STABLE
  SET search_path = pg_catalog
  AS $$
DECLARE
  t uuid := sys.current_tenant_id();
BEGIN
  IF t IS NULL THEN
    RAISE EXCEPTION 'tenant context is not set' USING ERRCODE = '42501';
  END IF;
  RETURN t;
END
$$;

-- UUIDv7 (RFC 9562) until the server provides one (PostgreSQL 18 has uuidv7()). Not a secret.
-- overlay/substring use SQL-standard syntax (PLACING/FROM) and resolve through the pinned search_path.
CREATE FUNCTION sys.uuidv7() RETURNS uuid
  LANGUAGE sql VOLATILE PARALLEL SAFE
  SET search_path = pg_catalog
  AS $$
  SELECT pg_catalog.encode(
    pg_catalog.set_bit(pg_catalog.set_bit(
      overlay(pg_catalog.uuid_send(pg_catalog.gen_random_uuid())
        PLACING substring(pg_catalog.int8send(
          pg_catalog.floor(EXTRACT(epoch FROM pg_catalog.clock_timestamp()) * 1000)::bigint) FROM 3)
        FROM 1 FOR 6),
      52, 1), 53, 1),
    'hex')::pg_catalog.uuid
$$;

-- Append-only guard (contract §4): attach as BEFORE UPDATE OR DELETE (row) and BEFORE TRUNCATE (statement).
CREATE FUNCTION sys.forbid_mutation() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
  AS $$
BEGIN
  RAISE EXCEPTION '%.% is append-only (% refused)', TG_TABLE_SCHEMA, TG_TABLE_NAME, TG_OP
    USING ERRCODE = '42501';
END
$$;

GRANT USAGE ON SCHEMA sys TO app_api, app_ingress, app_worker, app_field, app_portal, app_reporting, app_relay;
GRANT EXECUTE ON FUNCTION sys.current_tenant_id(), sys.require_tenant_id(), sys.uuidv7()
  TO app_api, app_ingress, app_worker, app_field, app_portal, app_reporting, app_relay;
