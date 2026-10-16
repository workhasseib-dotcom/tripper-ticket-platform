-- M1-B: first-party authentication (sessions, password credentials, TOTP MFA), IAM enforcement support and
-- security audit. Forward-only; extends the M1-A identity model (user_account, entity_membership, role,
-- permission, role_permission, membership_role) and never creates a parallel one.
--
-- Data placement (05 §3):
--   global  : credentials, TOTP factors, recovery codes, pre-tenant security audit. Reachable by runtime roles ONLY
--             through SECURITY DEFINER functions owned by tos_resolver (05 §2a): no runtime role has a table grant,
--             so a compromised API connection cannot read password hashes or TOTP ciphertext in bulk.
--   tenant  : sessions and session secrets (FORCE RLS, composite tenant keys). A session token names its tenant;
--             the lookup runs under that tenant's RLS, so a forged tenant simply finds nothing.

-- ---------------------------------------------------------------------------------------------------------------
-- Additions to M1-A tables
-- ---------------------------------------------------------------------------------------------------------------

-- Sessions created before this instant are void for the user in every tenant (password change/reset, MFA reset).
ALTER TABLE iam.user_account
  ADD COLUMN sessions_valid_after timestamptz NOT NULL DEFAULT '1970-01-01T00:00:00Z';

-- Platform-defined permission keys that always require a verified second factor. Authoritative: tenants cannot
-- weaken it by editing their roles. (Seeding the catalogue from contracts is outside M1-B.)
ALTER TABLE iam.permission ADD COLUMN requires_mfa boolean NOT NULL DEFAULT false;
-- Tenant-editable: a role can only add the MFA requirement for its holders, never remove a permission's own.
ALTER TABLE iam.role ADD COLUMN requires_mfa boolean NOT NULL DEFAULT false;

-- ---------------------------------------------------------------------------------------------------------------
-- Global credential tables
-- ---------------------------------------------------------------------------------------------------------------

CREATE TABLE iam.user_credential (
  user_account_id uuid PRIMARY KEY REFERENCES iam.user_account (id),
  password_hash text NOT NULL CHECK (password_hash LIKE '$argon2id$%' AND length(password_hash) BETWEEN 40 AND 512),
  password_changed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  failed_attempts integer NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
  locked_until timestamptz,
  mfa_failed_attempts integer NOT NULL DEFAULT 0 CHECK (mfa_failed_attempts >= 0),
  mfa_locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE iam.mfa_totp_factor (
  id uuid PRIMARY KEY,
  user_account_id uuid NOT NULL REFERENCES iam.user_account (id),
  status text NOT NULL CHECK (status IN ('PENDING', 'ACTIVE', 'REVOKED')),
  -- AES-256-GCM envelope produced by the application (version | iv | tag | ciphertext); never plaintext.
  secret_ciphertext bytea NOT NULL CHECK (length(secret_ciphertext) BETWEEN 30 AND 512),
  key_id text NOT NULL CHECK (key_id ~ '^[A-Za-z0-9._-]{1,64}$'),
  -- RFC 6238 time step of the last accepted code; a code is accepted only for a strictly later step (replay).
  last_used_step bigint,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  confirmed_at timestamptz,
  revoked_at timestamptz,
  revoked_reason text CHECK (revoked_reason IN ('USER_REVOKED', 'ADMIN_RESET', 'ENROLLMENT_ABANDONED')),
  UNIQUE (id, user_account_id),
  CHECK ((status = 'PENDING' AND confirmed_at IS NULL AND revoked_at IS NULL AND revoked_reason IS NULL)
      OR (status = 'ACTIVE' AND confirmed_at IS NOT NULL AND revoked_at IS NULL AND revoked_reason IS NULL)
      OR (status = 'REVOKED' AND revoked_at IS NOT NULL AND revoked_reason IS NOT NULL))
);

-- At most one live (pending or active) factor per person.
CREATE UNIQUE INDEX mfa_totp_factor_one_live ON iam.mfa_totp_factor (user_account_id)
  WHERE status IN ('PENDING', 'ACTIVE');

CREATE TABLE iam.mfa_recovery_code (
  id uuid PRIMARY KEY DEFAULT sys.uuidv7(),
  user_account_id uuid NOT NULL REFERENCES iam.user_account (id),
  -- SHA-256 of a 80-bit random code (domain-separated); the code itself is shown once and never stored.
  code_hash bytea NOT NULL UNIQUE CHECK (length(code_hash) = 32),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  used_at timestamptz,
  revoked_at timestamptz
);
CREATE INDEX mfa_recovery_code_user ON iam.mfa_recovery_code (user_account_id);

-- Pre-tenant security audit (05 §2a): login attempts that cannot be attributed to a tenant safely.
CREATE TABLE audit.platform_event (
  id uuid PRIMARY KEY DEFAULT sys.uuidv7(),
  actor_account_id uuid REFERENCES iam.user_account (id),
  action text NOT NULL CHECK (action ~ '^auth\.[a-z][a-z0-9_.-]{1,120}$'),
  subject_type text NOT NULL CHECK (subject_type ~ '^[a-z][a-z0-9_.-]{1,127}$'),
  subject_id uuid,
  request_id uuid NOT NULL,
  correlation_id uuid NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object')
);
CREATE TRIGGER platform_event_no_update_delete
  BEFORE UPDATE OR DELETE ON audit.platform_event
  FOR EACH ROW EXECUTE FUNCTION sys.forbid_mutation();
CREATE TRIGGER platform_event_no_truncate
  BEFORE TRUNCATE ON audit.platform_event
  FOR EACH STATEMENT EXECUTE FUNCTION sys.forbid_mutation();

-- ---------------------------------------------------------------------------------------------------------------
-- Tenant session tables
-- ---------------------------------------------------------------------------------------------------------------

CREATE TABLE iam.auth_session (
  tenant_id uuid NOT NULL REFERENCES tenancy.tenant (id),
  id uuid NOT NULL,
  user_account_id uuid NOT NULL REFERENCES iam.user_account (id),
  membership_id uuid,
  business_entity_id uuid,
  status text NOT NULL CHECK (status IN ('ACTIVE', 'REVOKED')),
  assurance text NOT NULL CHECK (assurance IN ('PASSWORD', 'MFA')),
  mfa_required boolean NOT NULL,
  mfa_enrollment_required boolean NOT NULL,
  mfa_verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  last_seen_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  rotated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  idle_expires_at timestamptz NOT NULL,
  absolute_expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  revoked_reason text CHECK (revoked_reason IN ('LOGOUT', 'USER_REVOKED', 'ADMIN_REVOKED', 'REUSE_DETECTED',
    'PASSWORD_CHANGED', 'MFA_CHANGED', 'USER_DISABLED', 'TENANT_INACTIVE', 'MEMBERSHIP_INACTIVE', 'SUPERSEDED')),
  created_request_id uuid NOT NULL,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id, membership_id, user_account_id)
    REFERENCES iam.entity_membership (tenant_id, id, user_account_id),
  FOREIGN KEY (tenant_id, membership_id, business_entity_id)
    REFERENCES iam.entity_membership (tenant_id, id, business_entity_id),
  CHECK ((membership_id IS NULL) = (business_entity_id IS NULL)),
  CHECK (idle_expires_at <= absolute_expires_at),
  CHECK ((assurance = 'MFA') = (mfa_verified_at IS NOT NULL)),
  CHECK (NOT (mfa_enrollment_required AND assurance = 'MFA')),
  CHECK ((status = 'ACTIVE' AND revoked_at IS NULL AND revoked_reason IS NULL)
      OR (status = 'REVOKED' AND revoked_at IS NOT NULL AND revoked_reason IS NOT NULL))
);
CREATE INDEX auth_session_user ON iam.auth_session (tenant_id, user_account_id, status);

CREATE TABLE iam.auth_session_secret (
  tenant_id uuid NOT NULL REFERENCES tenancy.tenant (id),
  id uuid NOT NULL DEFAULT sys.uuidv7(),
  session_id uuid NOT NULL,
  -- SHA-256 of a 256-bit random secret; the secret exists only in the client's cookie.
  secret_hash bytea NOT NULL CHECK (length(secret_hash) = 32),
  status text NOT NULL CHECK (status IN ('CURRENT', 'RETIRED')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  retired_at timestamptz,
  PRIMARY KEY (id),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, session_id, secret_hash),
  FOREIGN KEY (tenant_id, session_id) REFERENCES iam.auth_session (tenant_id, id),
  CHECK ((status = 'CURRENT' AND retired_at IS NULL) OR (status = 'RETIRED' AND retired_at IS NOT NULL))
);
-- Exactly one current secret per session: concurrent rotations cannot both win.
CREATE UNIQUE INDEX auth_session_secret_one_current ON iam.auth_session_secret (tenant_id, session_id)
  WHERE status = 'CURRENT';

CREATE FUNCTION iam.guard_auth_session_update() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
  AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'sessions are historical and cannot be deleted' USING ERRCODE = '42501';
  END IF;
  IF NEW.tenant_id <> OLD.tenant_id OR NEW.id <> OLD.id OR NEW.user_account_id <> OLD.user_account_id
     OR NEW.membership_id IS DISTINCT FROM OLD.membership_id
     OR NEW.business_entity_id IS DISTINCT FROM OLD.business_entity_id
     OR NEW.created_at <> OLD.created_at OR NEW.created_request_id <> OLD.created_request_id THEN
    RAISE EXCEPTION 'session identity is immutable' USING ERRCODE = '42501';
  END IF;
  IF OLD.status = 'REVOKED' AND (NEW.status <> 'REVOKED' OR NEW.revoked_at IS DISTINCT FROM OLD.revoked_at
     OR NEW.revoked_reason IS DISTINCT FROM OLD.revoked_reason) THEN
    RAISE EXCEPTION 'a revoked session stays revoked' USING ERRCODE = '42501';
  END IF;
  IF OLD.assurance = 'MFA' AND NEW.assurance <> 'MFA' THEN
    RAISE EXCEPTION 'session assurance cannot be downgraded' USING ERRCODE = '42501';
  END IF;
  IF NEW.absolute_expires_at > OLD.created_at + interval '7 days' THEN
    RAISE EXCEPTION 'session absolute lifetime is capped at 7 days' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$$;

CREATE TRIGGER auth_session_guard
  BEFORE UPDATE OR DELETE ON iam.auth_session
  FOR EACH ROW EXECUTE FUNCTION iam.guard_auth_session_update();

CREATE FUNCTION iam.guard_auth_session_secret_update() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
  AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'session secrets are historical (reuse detection) and cannot be deleted' USING ERRCODE = '42501';
  END IF;
  IF NEW.tenant_id <> OLD.tenant_id OR NEW.id <> OLD.id OR NEW.session_id <> OLD.session_id
     OR NEW.secret_hash <> OLD.secret_hash OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'session secret identity is immutable' USING ERRCODE = '42501';
  END IF;
  IF OLD.status = 'RETIRED' AND NEW.status <> 'RETIRED' THEN
    RAISE EXCEPTION 'a retired session secret can never become current again' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$$;

CREATE TRIGGER auth_session_secret_guard
  BEFORE UPDATE OR DELETE ON iam.auth_session_secret
  FOR EACH ROW EXECUTE FUNCTION iam.guard_auth_session_secret_update();

-- ---------------------------------------------------------------------------------------------------------------
-- Classification, RLS, grants
-- ---------------------------------------------------------------------------------------------------------------

INSERT INTO sys.table_class (schema_name, table_name, class, reason) VALUES
  ('iam', 'user_credential', 'global', 'password hash of one identity; reachable only through resolver functions'),
  ('iam', 'mfa_totp_factor', 'global', 'TOTP factor of one identity (encrypted secret); resolver functions only'),
  ('iam', 'mfa_recovery_code', 'global', 'hashed single-use MFA recovery codes of one identity; resolver functions only'),
  ('audit', 'platform_event', 'global', 'append-only pre-tenant security audit (login attempts without a tenant)'),
  ('iam', 'auth_session', 'tenant', 'server-side authentication session bound to one tenant'),
  ('iam', 'auth_session_secret', 'tenant', 'hashed rotating secrets of a session (reuse detection history)');

ALTER TABLE iam.auth_session ENABLE ROW LEVEL SECURITY;
ALTER TABLE iam.auth_session FORCE ROW LEVEL SECURITY;
ALTER TABLE iam.auth_session_secret ENABLE ROW LEVEL SECURITY;
ALTER TABLE iam.auth_session_secret FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON iam.auth_session
  USING (tenant_id = sys.current_tenant_id()) WITH CHECK (tenant_id = sys.current_tenant_id());
CREATE POLICY tenant_isolation ON iam.auth_session_secret
  USING (tenant_id = sys.current_tenant_id()) WITH CHECK (tenant_id = sys.current_tenant_id());

-- No DELETE for anyone: sessions and their secret history are retained.
GRANT SELECT, INSERT, UPDATE ON iam.auth_session, iam.auth_session_secret TO app_api;

-- ---------------------------------------------------------------------------------------------------------------
-- Resolver role: the only reader/writer of the global credential tables
-- ---------------------------------------------------------------------------------------------------------------

GRANT USAGE ON SCHEMA sys, iam, tenancy, audit TO tos_resolver;
GRANT EXECUTE ON FUNCTION sys.current_tenant_id(), sys.require_tenant_id(), sys.uuidv7() TO tos_resolver;
GRANT SELECT ON tenancy.tenant TO tos_resolver;
GRANT SELECT ON iam.user_account TO tos_resolver;
GRANT UPDATE (sessions_valid_after) ON iam.user_account TO tos_resolver;
GRANT SELECT, INSERT, UPDATE ON iam.user_credential, iam.mfa_totp_factor, iam.mfa_recovery_code TO tos_resolver;
GRANT INSERT ON audit.platform_event TO tos_resolver;
GRANT SELECT ON iam.entity_membership TO tos_resolver;

-- Resolvers need to see memberships of OTHER tenants in exactly two places: the pre-tenant login lookup (is this
-- identity a member of the tenant it names) and the exclusivity guard of administrative resets (an administrator
-- of one tenant must not reset credentials of an identity that also belongs to another tenant). Read-only, and
-- only for the NOLOGIN resolver role, which is reachable solely through the pinned definer functions below.
CREATE POLICY resolver_membership_scan ON iam.entity_membership
  FOR SELECT TO tos_resolver USING (true);

-- ---------------------------------------------------------------------------------------------------------------
-- Definer functions. Every one: owned by tos_resolver, pinned search_path, fully qualified names, EXECUTE only for
-- app_api. Post-login functions refuse to run without a tenant context and for identities that are not members of
-- that tenant (sys.require_tenant_id + iam.auth_assert_member).
-- ---------------------------------------------------------------------------------------------------------------

-- Internal helpers (not granted to any runtime role).
CREATE FUNCTION iam.auth_assert_member(p_user uuid) RETURNS uuid
  LANGUAGE plpgsql STABLE SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  v_tenant uuid := sys.require_tenant_id();
BEGIN
  IF p_user IS NULL OR NOT EXISTS (
       SELECT 1 FROM iam.entity_membership m WHERE m.tenant_id = v_tenant AND m.user_account_id = p_user) THEN
    RAISE EXCEPTION 'identity is not a member of the tenant context' USING ERRCODE = '42501';
  END IF;
  RETURN v_tenant;
END
$$;

CREATE FUNCTION iam.auth_assert_exclusive_member(p_user uuid) RETURNS void
  LANGUAGE plpgsql STABLE SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  v_tenant uuid := iam.auth_assert_member(p_user);
BEGIN
  IF EXISTS (SELECT 1 FROM iam.entity_membership m
             WHERE m.user_account_id = p_user AND m.tenant_id <> v_tenant AND m.status <> 'CLOSED') THEN
    RAISE EXCEPTION 'identity also belongs to another tenant; administrative credential reset is refused'
      USING ERRCODE = '42501';
  END IF;
END
$$;

-- Pre-tenant: password material for a login attempt. Returns a row only when the identity has a credential AND an
-- ACTIVE membership in the named tenant; every other case returns nothing (callers then verify against a dummy hash,
-- so unknown account, unknown tenant and non-member are indistinguishable).
CREATE FUNCTION iam.auth_resolve_login(p_email text, p_tenant_slug text)
  RETURNS TABLE (user_account_id uuid, tenant_id uuid, password_hash text, user_status text, tenant_status text,
                 locked boolean)
  LANGUAGE plpgsql STABLE SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
BEGIN
  -- plpgsql, not sql: the migration owner is subject to FORCE RLS, and an SQL body is planned at creation.
  RETURN QUERY
  SELECT u.id, t.id, c.password_hash, u.status, t.status,
         coalesce(c.locked_until > pg_catalog.clock_timestamp(), false)
  FROM iam.user_account u
  JOIN iam.user_credential c ON c.user_account_id = u.id
  JOIN tenancy.tenant t ON t.slug = p_tenant_slug
  WHERE u.email_normalized = p_email
    AND EXISTS (SELECT 1 FROM iam.entity_membership m
                WHERE m.tenant_id = t.id AND m.user_account_id = u.id AND m.status = 'ACTIVE');
END
$$;

CREATE FUNCTION iam.auth_record_login_outcome(p_user uuid, p_success boolean, p_max_failures integer, p_lock_seconds integer)
  RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
BEGIN
  IF p_success THEN
    UPDATE iam.user_credential SET failed_attempts = 0, locked_until = NULL WHERE user_account_id = p_user;
  ELSE
    IF p_max_failures < 1 OR p_lock_seconds < 1 THEN
      RAISE EXCEPTION 'invalid lockout policy' USING ERRCODE = '22023';
    END IF;
    UPDATE iam.user_credential
    SET failed_attempts = CASE WHEN failed_attempts + 1 >= p_max_failures THEN 0 ELSE failed_attempts + 1 END,
        locked_until = CASE WHEN failed_attempts + 1 >= p_max_failures
                            THEN pg_catalog.clock_timestamp() + pg_catalog.make_interval(secs => p_lock_seconds)
                            ELSE locked_until END
    WHERE user_account_id = p_user;
  END IF;
END
$$;

-- Per-request state of an identity inside the authenticated tenant. Returns nothing (instead of raising) when the
-- identity has no membership in the tenant context, so a removed member simply fails authentication.
CREATE FUNCTION iam.auth_user_state(p_user uuid)
  RETURNS TABLE (user_status text, sessions_valid_after timestamptz, tenant_status text)
  LANGUAGE plpgsql STABLE SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  v_tenant uuid := sys.require_tenant_id();
BEGIN
  RETURN QUERY
  SELECT u.status, u.sessions_valid_after, t.status
  FROM iam.user_account u, tenancy.tenant t
  WHERE u.id = p_user AND t.id = v_tenant
    AND EXISTS (SELECT 1 FROM iam.entity_membership m WHERE m.tenant_id = v_tenant AND m.user_account_id = p_user);
END
$$;

CREATE FUNCTION iam.auth_get_credential(p_user uuid)
  RETURNS TABLE (password_hash text, locked boolean)
  LANGUAGE plpgsql STABLE SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  v_tenant uuid := iam.auth_assert_member(p_user);
BEGIN
  RETURN QUERY
  SELECT c.password_hash, coalesce(c.locked_until > pg_catalog.clock_timestamp(), false)
  FROM iam.user_credential c WHERE c.user_account_id = p_user;
END
$$;

-- Transparent re-hash after a successful verification (parameter upgrade). Does not invalidate sessions.
CREATE FUNCTION iam.auth_upgrade_password_hash(p_user uuid, p_expected_old text, p_new text) RETURNS boolean
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  v_rows integer;
BEGIN
  PERFORM iam.auth_assert_member(p_user);
  UPDATE iam.user_credential SET password_hash = p_new
  WHERE user_account_id = p_user AND password_hash = p_expected_old;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows = 1;
END
$$;

-- Password change by the account holder (the caller verified the current password) and administrative
-- set/reset (exclusive members only). Both void every session of the identity created before now.
CREATE FUNCTION iam.auth_set_own_password(p_user uuid, p_hash text) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
BEGIN
  PERFORM iam.auth_assert_member(p_user);
  UPDATE iam.user_credential
  SET password_hash = p_hash, password_changed_at = pg_catalog.clock_timestamp(), failed_attempts = 0, locked_until = NULL
  WHERE user_account_id = p_user;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'identity has no password credential' USING ERRCODE = '42501';
  END IF;
  UPDATE iam.user_account SET sessions_valid_after = pg_catalog.clock_timestamp() WHERE id = p_user;
END
$$;

CREATE FUNCTION iam.auth_admin_set_password(p_target uuid, p_hash text) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
BEGIN
  PERFORM iam.auth_assert_exclusive_member(p_target);
  INSERT INTO iam.user_credential (user_account_id, password_hash) VALUES (p_target, p_hash)
  ON CONFLICT (user_account_id) DO UPDATE
  SET password_hash = excluded.password_hash, password_changed_at = pg_catalog.clock_timestamp(),
      failed_attempts = 0, locked_until = NULL;
  UPDATE iam.user_account SET sessions_valid_after = pg_catalog.clock_timestamp() WHERE id = p_target;
END
$$;

CREATE FUNCTION iam.auth_mfa_state(p_user uuid)
  RETURNS TABLE (active_factor_id uuid, pending_factor_id uuid, recovery_codes_remaining integer, mfa_locked boolean)
  LANGUAGE plpgsql STABLE SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
BEGIN
  PERFORM iam.auth_assert_member(p_user);
  RETURN QUERY
  SELECT (SELECT f.id FROM iam.mfa_totp_factor f WHERE f.user_account_id = p_user AND f.status = 'ACTIVE'),
         (SELECT f.id FROM iam.mfa_totp_factor f WHERE f.user_account_id = p_user AND f.status = 'PENDING'),
         (SELECT count(*)::integer FROM iam.mfa_recovery_code r
          WHERE r.user_account_id = p_user AND r.used_at IS NULL AND r.revoked_at IS NULL),
         coalesce((SELECT c.mfa_locked_until > pg_catalog.clock_timestamp()
                   FROM iam.user_credential c WHERE c.user_account_id = p_user), false);
END
$$;

CREATE FUNCTION iam.auth_totp_begin(p_user uuid, p_factor_id uuid, p_ciphertext bytea, p_key_id text) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
BEGIN
  PERFORM iam.auth_assert_member(p_user);
  IF EXISTS (SELECT 1 FROM iam.mfa_totp_factor WHERE user_account_id = p_user AND status = 'ACTIVE') THEN
    RAISE EXCEPTION 'a TOTP factor is already active; revoke it first' USING ERRCODE = '55000';
  END IF;
  UPDATE iam.mfa_totp_factor
  SET status = 'REVOKED', revoked_at = pg_catalog.clock_timestamp(), revoked_reason = 'ENROLLMENT_ABANDONED'
  WHERE user_account_id = p_user AND status = 'PENDING';
  INSERT INTO iam.mfa_totp_factor (id, user_account_id, status, secret_ciphertext, key_id)
  VALUES (p_factor_id, p_user, 'PENDING', p_ciphertext, p_key_id);
END
$$;

CREATE FUNCTION iam.auth_totp_get(p_user uuid, p_status text)
  RETURNS TABLE (factor_id uuid, secret_ciphertext bytea, key_id text, last_used_step bigint)
  LANGUAGE plpgsql STABLE SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
BEGIN
  PERFORM iam.auth_assert_member(p_user);
  IF p_status NOT IN ('PENDING', 'ACTIVE') THEN
    RAISE EXCEPTION 'unsupported factor status' USING ERRCODE = '22023';
  END IF;
  RETURN QUERY
  SELECT f.id, f.secret_ciphertext, f.key_id, f.last_used_step
  FROM iam.mfa_totp_factor f WHERE f.user_account_id = p_user AND f.status = p_status;
END
$$;

-- Confirms enrollment: the pending factor becomes ACTIVE, the confirming step is consumed and the recovery codes
-- are stored (replacing any earlier ones), all in one statement sequence of the caller's transaction.
CREATE FUNCTION iam.auth_totp_activate(p_user uuid, p_factor_id uuid, p_step bigint, p_recovery_hashes bytea[])
  RETURNS boolean
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  v_rows integer;
  h bytea;
BEGIN
  PERFORM iam.auth_assert_member(p_user);
  UPDATE iam.mfa_totp_factor
  SET status = 'ACTIVE', confirmed_at = pg_catalog.clock_timestamp(), last_used_step = p_step
  WHERE id = p_factor_id AND user_account_id = p_user AND status = 'PENDING';
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RETURN false;
  END IF;
  UPDATE iam.mfa_recovery_code SET revoked_at = pg_catalog.clock_timestamp()
  WHERE user_account_id = p_user AND used_at IS NULL AND revoked_at IS NULL;
  FOREACH h IN ARRAY p_recovery_hashes LOOP
    INSERT INTO iam.mfa_recovery_code (user_account_id, code_hash) VALUES (p_user, h);
  END LOOP;
  UPDATE iam.user_credential SET mfa_failed_attempts = 0, mfa_locked_until = NULL WHERE user_account_id = p_user;
  RETURN true;
END
$$;

-- Atomic replay guard: succeeds only for a step strictly later than the last accepted one.
CREATE FUNCTION iam.auth_totp_consume_step(p_user uuid, p_factor_id uuid, p_step bigint) RETURNS boolean
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  v_rows integer;
BEGIN
  PERFORM iam.auth_assert_member(p_user);
  UPDATE iam.mfa_totp_factor SET last_used_step = p_step
  WHERE id = p_factor_id AND user_account_id = p_user AND status = 'ACTIVE'
    AND (last_used_step IS NULL OR last_used_step < p_step);
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows = 1;
END
$$;

CREATE FUNCTION iam.auth_recovery_consume(p_user uuid, p_hash bytea) RETURNS boolean
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  v_rows integer;
BEGIN
  PERFORM iam.auth_assert_member(p_user);
  UPDATE iam.mfa_recovery_code SET used_at = pg_catalog.clock_timestamp()
  WHERE user_account_id = p_user AND code_hash = p_hash AND used_at IS NULL AND revoked_at IS NULL
    AND EXISTS (SELECT 1 FROM iam.mfa_totp_factor f WHERE f.user_account_id = p_user AND f.status = 'ACTIVE');
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows = 1;
END
$$;

CREATE FUNCTION iam.auth_recovery_replace(p_user uuid, p_hashes bytea[]) RETURNS boolean
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  h bytea;
BEGIN
  PERFORM iam.auth_assert_member(p_user);
  IF NOT EXISTS (SELECT 1 FROM iam.mfa_totp_factor f WHERE f.user_account_id = p_user AND f.status = 'ACTIVE') THEN
    RETURN false;
  END IF;
  UPDATE iam.mfa_recovery_code SET revoked_at = pg_catalog.clock_timestamp()
  WHERE user_account_id = p_user AND used_at IS NULL AND revoked_at IS NULL;
  FOREACH h IN ARRAY p_hashes LOOP
    INSERT INTO iam.mfa_recovery_code (user_account_id, code_hash) VALUES (p_user, h);
  END LOOP;
  RETURN true;
END
$$;

CREATE FUNCTION iam.auth_mfa_record_outcome(p_user uuid, p_success boolean, p_max_failures integer, p_lock_seconds integer)
  RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
BEGIN
  PERFORM iam.auth_assert_member(p_user);
  IF p_success THEN
    UPDATE iam.user_credential SET mfa_failed_attempts = 0, mfa_locked_until = NULL WHERE user_account_id = p_user;
  ELSE
    IF p_max_failures < 1 OR p_lock_seconds < 1 THEN
      RAISE EXCEPTION 'invalid lockout policy' USING ERRCODE = '22023';
    END IF;
    UPDATE iam.user_credential
    SET mfa_failed_attempts = CASE WHEN mfa_failed_attempts + 1 >= p_max_failures THEN 0 ELSE mfa_failed_attempts + 1 END,
        mfa_locked_until = CASE WHEN mfa_failed_attempts + 1 >= p_max_failures
                                THEN pg_catalog.clock_timestamp() + pg_catalog.make_interval(secs => p_lock_seconds)
                                ELSE mfa_locked_until END
    WHERE user_account_id = p_user;
  END IF;
END
$$;

-- Revokes the identity's live TOTP factor and every recovery code, and voids existing sessions. p_admin = true is
-- the administrative reset of ANOTHER identity and is limited to exclusive members of the tenant context.
CREATE FUNCTION iam.auth_totp_revoke(p_user uuid, p_admin boolean) RETURNS boolean
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  v_rows integer;
BEGIN
  IF p_admin THEN
    PERFORM iam.auth_assert_exclusive_member(p_user);
  ELSE
    PERFORM iam.auth_assert_member(p_user);
  END IF;
  UPDATE iam.mfa_totp_factor
  SET status = 'REVOKED', revoked_at = pg_catalog.clock_timestamp(),
      revoked_reason = CASE WHEN status = 'PENDING' THEN 'ENROLLMENT_ABANDONED'
                            WHEN p_admin THEN 'ADMIN_RESET' ELSE 'USER_REVOKED' END
  WHERE user_account_id = p_user AND status IN ('PENDING', 'ACTIVE');
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  UPDATE iam.mfa_recovery_code SET revoked_at = pg_catalog.clock_timestamp()
  WHERE user_account_id = p_user AND used_at IS NULL AND revoked_at IS NULL;
  UPDATE iam.user_credential SET mfa_failed_attempts = 0, mfa_locked_until = NULL WHERE user_account_id = p_user;
  IF v_rows > 0 THEN
    UPDATE iam.user_account SET sessions_valid_after = pg_catalog.clock_timestamp() WHERE id = p_user;
  END IF;
  RETURN v_rows > 0;
END
$$;

CREATE FUNCTION iam.auth_record_platform_event(p_action text, p_actor uuid, p_subject_type text, p_subject_id uuid,
                                               p_request_id uuid, p_correlation_id uuid, p_metadata jsonb)
  RETURNS void
  LANGUAGE sql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
  INSERT INTO audit.platform_event (actor_account_id, action, subject_type, subject_id, request_id, correlation_id, metadata)
  VALUES (p_actor, p_action, p_subject_type, p_subject_id, p_request_id, p_correlation_id, coalesce(p_metadata, '{}'::jsonb))
$$;

-- Runtime access first (the grantor is still the owner); ALTER OWNER carries the ACL over to the resolver.
GRANT EXECUTE ON FUNCTION
  iam.auth_resolve_login(text, text),
  iam.auth_record_login_outcome(uuid, boolean, integer, integer),
  iam.auth_user_state(uuid),
  iam.auth_get_credential(uuid),
  iam.auth_upgrade_password_hash(uuid, text, text),
  iam.auth_set_own_password(uuid, text),
  iam.auth_admin_set_password(uuid, text),
  iam.auth_mfa_state(uuid),
  iam.auth_totp_begin(uuid, uuid, bytea, text),
  iam.auth_totp_get(uuid, text),
  iam.auth_totp_activate(uuid, uuid, bigint, bytea[]),
  iam.auth_totp_consume_step(uuid, uuid, bigint),
  iam.auth_recovery_consume(uuid, bytea),
  iam.auth_recovery_replace(uuid, bytea[]),
  iam.auth_mfa_record_outcome(uuid, boolean, integer, integer),
  iam.auth_totp_revoke(uuid, boolean),
  iam.auth_record_platform_event(text, uuid, text, uuid, uuid, uuid, jsonb)
  TO app_api;

-- Hand every definer function to the resolver role. ALTER ... OWNER TO needs CREATE on the schema for the new
-- owner; the privilege is granted for the hand-over only.
GRANT CREATE ON SCHEMA iam TO tos_resolver;
ALTER FUNCTION iam.auth_assert_member(uuid) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_assert_exclusive_member(uuid) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_resolve_login(text, text) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_record_login_outcome(uuid, boolean, integer, integer) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_user_state(uuid) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_get_credential(uuid) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_upgrade_password_hash(uuid, text, text) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_set_own_password(uuid, text) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_admin_set_password(uuid, text) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_mfa_state(uuid) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_totp_begin(uuid, uuid, bytea, text) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_totp_get(uuid, text) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_totp_activate(uuid, uuid, bigint, bytea[]) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_totp_consume_step(uuid, uuid, bigint) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_recovery_consume(uuid, bytea) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_recovery_replace(uuid, bytea[]) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_mfa_record_outcome(uuid, boolean, integer, integer) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_totp_revoke(uuid, boolean) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_record_platform_event(text, uuid, text, uuid, uuid, uuid, jsonb) OWNER TO tos_resolver;
REVOKE CREATE ON SCHEMA iam FROM tos_resolver;
