-- M1-A: canonical tenant, business-entity, IAM, policy, audit and outbox foundations.

CREATE TABLE tenancy.tenant (
  id uuid PRIMARY KEY DEFAULT sys.uuidv7(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  display_name text NOT NULL CHECK (length(btrim(display_name)) > 0),
  status text NOT NULL CHECK (status IN ('PROVISIONING', 'ACTIVE', 'SUSPENDED', 'OFFBOARDING', 'CLOSED')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE iam.user_account (
  id uuid PRIMARY KEY DEFAULT sys.uuidv7(),
  email_normalized text NOT NULL UNIQUE CHECK (email_normalized = lower(btrim(email_normalized))),
  display_name text NOT NULL CHECK (length(btrim(display_name)) > 0),
  status text NOT NULL CHECK (status IN ('ACTIVE', 'DISABLED')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE tenancy.business_entity (
  tenant_id uuid NOT NULL REFERENCES tenancy.tenant (id),
  id uuid NOT NULL DEFAULT sys.uuidv7(),
  code text NOT NULL CHECK (code ~ '^[A-Z0-9][A-Z0-9_-]{0,31}$'),
  legal_name text NOT NULL CHECK (length(btrim(legal_name)) > 0),
  status text NOT NULL CHECK (status IN ('DRAFT', 'ACTIVE', 'INACTIVE', 'ARCHIVED')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, code)
);

CREATE TABLE iam.entity_membership (
  tenant_id uuid NOT NULL REFERENCES tenancy.tenant (id),
  id uuid NOT NULL DEFAULT sys.uuidv7(),
  user_account_id uuid NOT NULL REFERENCES iam.user_account (id),
  business_entity_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('STAFF', 'DRIVER', 'SUPPLIER', 'CUSTOMER', 'INTEGRATION')),
  status text NOT NULL CHECK (status IN ('INVITED', 'ACTIVE', 'SUSPENDED', 'CLOSED')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, id, business_entity_id),
  UNIQUE (tenant_id, user_account_id, business_entity_id),
  FOREIGN KEY (tenant_id, business_entity_id)
    REFERENCES tenancy.business_entity (tenant_id, id)
);

CREATE TABLE iam.role (
  tenant_id uuid NOT NULL REFERENCES tenancy.tenant (id),
  id uuid NOT NULL DEFAULT sys.uuidv7(),
  key text NOT NULL CHECK (key ~ '^[a-z][a-z0-9_.-]{1,63}$'),
  name text NOT NULL CHECK (length(btrim(name)) > 0),
  status text NOT NULL CHECK (status IN ('DRAFT', 'ACTIVE', 'INACTIVE', 'ARCHIVED')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, key)
);

CREATE TABLE iam.permission (
  key text PRIMARY KEY CHECK (key ~ '^[a-z][a-z0-9_.-]{1,127}$'),
  description text NOT NULL CHECK (length(btrim(description)) > 0)
);

CREATE TABLE iam.role_permission (
  tenant_id uuid NOT NULL REFERENCES tenancy.tenant (id),
  id uuid NOT NULL DEFAULT sys.uuidv7(),
  role_id uuid NOT NULL,
  permission_key text NOT NULL REFERENCES iam.permission (key),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, role_id, permission_key),
  FOREIGN KEY (tenant_id, role_id) REFERENCES iam.role (tenant_id, id)
);

CREATE TABLE iam.membership_role (
  tenant_id uuid NOT NULL REFERENCES tenancy.tenant (id),
  id uuid NOT NULL DEFAULT sys.uuidv7(),
  membership_id uuid NOT NULL,
  role_id uuid NOT NULL,
  business_entity_id uuid NOT NULL,
  scope text NOT NULL CHECK (scope IN ('GLOBAL', 'BRANCH', 'TEAM', 'ASSIGNED', 'OWN')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, membership_id, role_id, business_entity_id, scope),
  FOREIGN KEY (tenant_id, membership_id, business_entity_id)
    REFERENCES iam.entity_membership (tenant_id, id, business_entity_id),
  FOREIGN KEY (tenant_id, role_id) REFERENCES iam.role (tenant_id, id),
  FOREIGN KEY (tenant_id, business_entity_id) REFERENCES tenancy.business_entity (tenant_id, id)
);

CREATE TABLE rules.policy_version (
  tenant_id uuid NOT NULL REFERENCES tenancy.tenant (id),
  id uuid NOT NULL DEFAULT sys.uuidv7(),
  policy_key text NOT NULL CHECK (policy_key ~ '^[a-z][a-z0-9_.-]{1,127}$'),
  version integer NOT NULL CHECK (version > 0),
  status text NOT NULL CHECK (status IN ('DRAFT', 'APPROVED', 'ACTIVE', 'SUPERSEDED')),
  document jsonb NOT NULL CHECK (jsonb_typeof(document) = 'object'),
  created_by_membership_id uuid NOT NULL,
  approved_by_membership_id uuid,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  approved_at timestamptz,
  effective_from timestamptz,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, policy_key, version),
  FOREIGN KEY (tenant_id, created_by_membership_id)
    REFERENCES iam.entity_membership (tenant_id, id),
  FOREIGN KEY (tenant_id, approved_by_membership_id)
    REFERENCES iam.entity_membership (tenant_id, id),
  CHECK ((status = 'DRAFT' AND approved_by_membership_id IS NULL AND approved_at IS NULL)
      OR (status <> 'DRAFT' AND approved_by_membership_id IS NOT NULL AND approved_at IS NOT NULL))
);

CREATE FUNCTION rules.guard_policy_version_mutation() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
  AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'policy versions are historical and cannot be deleted' USING ERRCODE = '42501';
  END IF;
  IF NEW.tenant_id <> OLD.tenant_id OR NEW.id <> OLD.id OR NEW.policy_key <> OLD.policy_key
     OR NEW.version <> OLD.version OR NEW.created_by_membership_id <> OLD.created_by_membership_id
     OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'policy version identity and provenance are immutable' USING ERRCODE = '42501';
  END IF;
  IF OLD.status <> 'DRAFT' AND (NEW.document <> OLD.document
     OR NEW.approved_by_membership_id IS DISTINCT FROM OLD.approved_by_membership_id
     OR NEW.approved_at IS DISTINCT FROM OLD.approved_at) THEN
    RAISE EXCEPTION 'approved policy version content and approval provenance are immutable' USING ERRCODE = '42501';
  END IF;
  IF NOT (OLD.status = NEW.status
       OR (OLD.status = 'DRAFT' AND NEW.status = 'APPROVED')
       OR (OLD.status = 'APPROVED' AND NEW.status = 'ACTIVE')
       OR (OLD.status = 'ACTIVE' AND NEW.status = 'SUPERSEDED')) THEN
    RAISE EXCEPTION 'invalid policy version transition % -> %', OLD.status, NEW.status USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$$;

CREATE TRIGGER policy_version_guard
  BEFORE UPDATE OR DELETE ON rules.policy_version
  FOR EACH ROW EXECUTE FUNCTION rules.guard_policy_version_mutation();

CREATE FUNCTION rules.enforce_policy_version_sequence() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
  AS $$
DECLARE
  expected integer;
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(NEW.tenant_id::text || ':' || NEW.policy_key, 0));
  SELECT coalesce(max(p.version), 0) + 1 INTO expected
  FROM rules.policy_version p
  WHERE p.tenant_id = NEW.tenant_id AND p.policy_key = NEW.policy_key;
  IF NEW.version <> expected THEN
    RAISE EXCEPTION 'policy version must be the next monotonic version (expected %, got %)', expected, NEW.version
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$$;

CREATE TRIGGER policy_version_sequence
  BEFORE INSERT ON rules.policy_version
  FOR EACH ROW EXECUTE FUNCTION rules.enforce_policy_version_sequence();

CREATE UNIQUE INDEX policy_version_one_active
  ON rules.policy_version (tenant_id, policy_key)
  WHERE status = 'ACTIVE';

CREATE TABLE audit.event (
  tenant_id uuid NOT NULL REFERENCES tenancy.tenant (id),
  id uuid NOT NULL DEFAULT sys.uuidv7(),
  actor_type text NOT NULL CHECK (actor_type IN ('USER', 'SYSTEM', 'INTEGRATION', 'AI')),
  actor_account_id uuid REFERENCES iam.user_account (id),
  actor_membership_id uuid,
  action text NOT NULL CHECK (action ~ '^[a-z][a-z0-9_.-]{1,127}$'),
  subject_type text NOT NULL CHECK (subject_type ~ '^[a-z][a-z0-9_.-]{1,127}$'),
  subject_id uuid,
  request_id uuid NOT NULL,
  correlation_id uuid NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, actor_membership_id)
    REFERENCES iam.entity_membership (tenant_id, id)
);

CREATE TRIGGER audit_event_no_update_delete
  BEFORE UPDATE OR DELETE ON audit.event
  FOR EACH ROW EXECUTE FUNCTION sys.forbid_mutation();
CREATE TRIGGER audit_event_no_truncate
  BEFORE TRUNCATE ON audit.event
  FOR EACH STATEMENT EXECUTE FUNCTION sys.forbid_mutation();

CREATE TABLE outbox.event (
  tenant_id uuid NOT NULL REFERENCES tenancy.tenant (id),
  id uuid NOT NULL DEFAULT sys.uuidv7(),
  event_type text NOT NULL CHECK (event_type ~ '^[a-z][a-z0-9_.-]{1,127}$'),
  aggregate_type text NOT NULL CHECK (aggregate_type ~ '^[a-z][a-z0-9_.-]{1,127}$'),
  aggregate_id uuid NOT NULL,
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'),
  idempotency_key text,
  status text NOT NULL CHECK (status IN ('PENDING', 'PROCESSING', 'PUBLISHED', 'FAILED')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  available_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  published_at timestamptz,
  last_error text,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, event_type, idempotency_key)
);

INSERT INTO sys.table_class (schema_name, table_name, class, reason) VALUES
  ('tenancy', 'tenant', 'global', 'non-PII tenant registry used to establish tenant context'),
  ('iam', 'user_account', 'global', 'one identity may hold memberships in several tenants'),
  ('iam', 'permission', 'global', 'platform-defined stable permission catalogue'),
  ('tenancy', 'business_entity', 'tenant', 'legal or operational entity inside one tenant'),
  ('iam', 'entity_membership', 'tenant', 'user membership scoped to a tenant business entity'),
  ('iam', 'role', 'tenant', 'tenant-editable permission bundle'),
  ('iam', 'role_permission', 'tenant', 'tenant role to global permission relationship'),
  ('iam', 'membership_role', 'tenant', 'tenant and entity scoped role assignment'),
  ('rules', 'policy_version', 'tenant', 'immutable versioned tenant policy document'),
  ('audit', 'event', 'tenant', 'append-only tenant audit history'),
  ('outbox', 'event', 'tenant', 'transactional tenant event delivery foundation');

ALTER TABLE tenancy.business_entity ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenancy.business_entity FORCE ROW LEVEL SECURITY;
ALTER TABLE iam.entity_membership ENABLE ROW LEVEL SECURITY;
ALTER TABLE iam.entity_membership FORCE ROW LEVEL SECURITY;
ALTER TABLE iam.role ENABLE ROW LEVEL SECURITY;
ALTER TABLE iam.role FORCE ROW LEVEL SECURITY;
ALTER TABLE iam.role_permission ENABLE ROW LEVEL SECURITY;
ALTER TABLE iam.role_permission FORCE ROW LEVEL SECURITY;
ALTER TABLE iam.membership_role ENABLE ROW LEVEL SECURITY;
ALTER TABLE iam.membership_role FORCE ROW LEVEL SECURITY;
ALTER TABLE rules.policy_version ENABLE ROW LEVEL SECURITY;
ALTER TABLE rules.policy_version FORCE ROW LEVEL SECURITY;
ALTER TABLE audit.event ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit.event FORCE ROW LEVEL SECURITY;
ALTER TABLE outbox.event ENABLE ROW LEVEL SECURITY;
ALTER TABLE outbox.event FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON tenancy.business_entity
  USING (tenant_id = sys.current_tenant_id()) WITH CHECK (tenant_id = sys.current_tenant_id());
CREATE POLICY tenant_isolation ON iam.entity_membership
  USING (tenant_id = sys.current_tenant_id()) WITH CHECK (tenant_id = sys.current_tenant_id());
CREATE POLICY tenant_isolation ON iam.role
  USING (tenant_id = sys.current_tenant_id()) WITH CHECK (tenant_id = sys.current_tenant_id());
CREATE POLICY tenant_isolation ON iam.role_permission
  USING (tenant_id = sys.current_tenant_id()) WITH CHECK (tenant_id = sys.current_tenant_id());
CREATE POLICY tenant_isolation ON iam.membership_role
  USING (tenant_id = sys.current_tenant_id()) WITH CHECK (tenant_id = sys.current_tenant_id());
CREATE POLICY tenant_isolation ON rules.policy_version
  USING (tenant_id = sys.current_tenant_id()) WITH CHECK (tenant_id = sys.current_tenant_id());
CREATE POLICY tenant_isolation ON audit.event
  USING (tenant_id = sys.current_tenant_id()) WITH CHECK (tenant_id = sys.current_tenant_id());
CREATE POLICY tenant_isolation ON outbox.event
  USING (tenant_id = sys.current_tenant_id()) WITH CHECK (tenant_id = sys.current_tenant_id());

GRANT USAGE ON SCHEMA tenancy, iam, rules, audit, outbox TO app_api;
GRANT USAGE ON SCHEMA tenancy, iam, audit, outbox TO app_worker;
GRANT SELECT ON iam.permission TO app_api, app_worker;
GRANT SELECT, INSERT, UPDATE, DELETE ON tenancy.business_entity, iam.entity_membership,
  iam.role, iam.role_permission, iam.membership_role TO app_api;
GRANT SELECT, INSERT, UPDATE ON rules.policy_version TO app_api;
GRANT SELECT, INSERT ON audit.event TO app_api, app_worker;
GRANT SELECT, INSERT ON outbox.event TO app_api;
GRANT SELECT, INSERT, UPDATE ON outbox.event TO app_worker;
