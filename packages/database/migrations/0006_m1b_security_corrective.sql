-- M1-B security corrective (independent review of 647c266, CHANGES_REQUIRED). Forward-only; 0001-0005 unchanged.
--
-- Threat model: a raw database connection as a runtime role (SQL injection or a compromised handler in the business
-- API) must not be able to forge an authenticated session, upgrade PASSWORD -> MFA, read or reset another member's
-- credentials, or lock accounts. Two independent controls:
--
--  1. Separation of duties. Authentication state is reachable only through the new runtime role `app_auth`
--     (EXECUTE on the auth_* functions below, no table grants). `app_api` (business surface) loses every grant it had
--     on sessions and every EXECUTE on auth functions. The two irreducible attestations ("the password was verified",
--     "the TOTP code was verified") can only be made by app_auth, whose credentials the business surface never holds.
--  2. Proof binding. Every post-login function requires the caller to present the session secret itself (not its
--     hash, so a leaked table cannot be replayed). The database re-validates the session (status, expiry, rotation,
--     user, tenant, membership) and derives the acting user FROM THE SESSION: no function accepts "act as user X".
--     Administrative operations additionally re-check the actor's permission and MFA assurance in SQL, so even an
--     app_auth caller cannot reset a member without holding a valid, MFA-satisfied session of an authorized actor.
--     Secrets are generated inside the database and returned once; callers cannot choose them. Audit rows for these
--     operations are written by the functions themselves in the same transaction.

-- ---------------------------------------------------------------------------------------------------------------
-- Drop every M1-B 0005 caller-facing function except the pre-tenant resolver (replaced by proof-bound ones below)
-- ---------------------------------------------------------------------------------------------------------------
DROP FUNCTION iam.auth_record_login_outcome(uuid, boolean, integer, integer);
DROP FUNCTION iam.auth_user_state(uuid);
DROP FUNCTION iam.auth_get_credential(uuid);
DROP FUNCTION iam.auth_upgrade_password_hash(uuid, text, text);
DROP FUNCTION iam.auth_set_own_password(uuid, text);
DROP FUNCTION iam.auth_admin_set_password(uuid, text);
DROP FUNCTION iam.auth_mfa_state(uuid);
DROP FUNCTION iam.auth_totp_begin(uuid, uuid, bytea, text);
DROP FUNCTION iam.auth_totp_get(uuid, text);
DROP FUNCTION iam.auth_totp_activate(uuid, uuid, bigint, bytea[]);
DROP FUNCTION iam.auth_totp_consume_step(uuid, uuid, bigint);
DROP FUNCTION iam.auth_recovery_consume(uuid, bytea);
DROP FUNCTION iam.auth_recovery_replace(uuid, bytea[]);
DROP FUNCTION iam.auth_mfa_record_outcome(uuid, boolean, integer, integer);
DROP FUNCTION iam.auth_totp_revoke(uuid, boolean);
DROP FUNCTION iam.auth_record_platform_event(text, uuid, text, uuid, uuid, uuid, jsonb);
DROP FUNCTION iam.auth_assert_exclusive_member(uuid);
DROP FUNCTION iam.auth_assert_member(uuid);
-- Re-created below so that it is granted to app_auth only (the resolver owns the 0005 version; app_api's EXECUTE goes with it).
DROP FUNCTION iam.auth_resolve_login(text, text);

-- Sessions and their secrets: no runtime role may touch the tables any more.
REVOKE ALL ON iam.auth_session, iam.auth_session_secret FROM app_api;

-- ---------------------------------------------------------------------------------------------------------------
-- Role privileges: app_auth reaches state only through functions; the resolver role does the table work.
-- ---------------------------------------------------------------------------------------------------------------
GRANT USAGE ON SCHEMA iam TO app_auth;

GRANT SELECT, INSERT, UPDATE ON iam.auth_session, iam.auth_session_secret TO tos_resolver;
GRANT INSERT ON audit.event TO tos_resolver;
GRANT SELECT ON iam.membership_role, iam.role, iam.role_permission, iam.permission, tenancy.business_entity
  TO tos_resolver;

-- ---------------------------------------------------------------------------------------------------------------
-- Internal helpers (executable by nobody but the resolver owner)
-- ---------------------------------------------------------------------------------------------------------------

-- Pre-tenant: password material for a login attempt. Returns a row only when the identity has a credential AND an
-- ACTIVE membership in the named tenant; every other case returns nothing (callers then verify against a dummy hash,
-- so unknown account, unknown tenant and non-member are indistinguishable). app_auth only.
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
CREATE FUNCTION iam._auth_new_secret() RETURNS bytea
  LANGUAGE sql VOLATILE SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
  -- three CSPRNG UUIDs (pg_strong_random) hashed to 256 bits; the result is returned once and only its hash is kept
  SELECT pg_catalog.sha256(pg_catalog.uuid_send(pg_catalog.gen_random_uuid())
                        || pg_catalog.uuid_send(pg_catalog.gen_random_uuid())
                        || pg_catalog.uuid_send(pg_catalog.gen_random_uuid()))
$$;

CREATE FUNCTION iam._auth_audit(p_tenant uuid, p_user uuid, p_membership uuid, p_action text, p_subject_type text,
                                p_subject_id uuid, p_request uuid, p_corr uuid, p_metadata jsonb) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
BEGIN
  INSERT INTO audit.event (tenant_id, actor_type, actor_account_id, actor_membership_id, action, subject_type,
                           subject_id, request_id, correlation_id, metadata)
  VALUES (p_tenant, 'USER', p_user, p_membership, p_action, p_subject_type, p_subject_id, p_request, p_corr,
          coalesce(p_metadata, '{}'::jsonb));
END
$$;

CREATE FUNCTION iam._auth_is_privileged(p_tenant uuid, p_user uuid) RETURNS boolean
  LANGUAGE plpgsql STABLE SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM iam.entity_membership m
    JOIN iam.membership_role mr
      ON mr.tenant_id = m.tenant_id AND mr.membership_id = m.id AND mr.business_entity_id = m.business_entity_id
    JOIN iam.role r ON r.tenant_id = mr.tenant_id AND r.id = mr.role_id
    WHERE m.tenant_id = p_tenant AND m.user_account_id = p_user AND m.status = 'ACTIVE' AND r.status = 'ACTIVE'
      AND (r.requires_mfa OR EXISTS (
            SELECT 1 FROM iam.role_permission rp JOIN iam.permission p ON p.key = rp.permission_key
            WHERE rp.tenant_id = r.tenant_id AND rp.role_id = r.id AND p.requires_mfa)));
END
$$;

-- GLOBAL-scope grant check used by administrative operations (OWN/ASSIGNED need resource attributes and are not
-- administrative). Roles or permissions that require MFA grant only to an MFA-verified actor.
CREATE FUNCTION iam._auth_has_permission(p_tenant uuid, p_user uuid, p_membership uuid, p_entity uuid,
                                         p_permission text, p_mfa boolean) RETURNS boolean
  LANGUAGE plpgsql STABLE SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
BEGIN
  IF p_entity IS NULL THEN
    RETURN false;
  END IF;
  RETURN EXISTS (
    SELECT 1
    FROM iam.entity_membership m
    JOIN iam.membership_role mr
      ON mr.tenant_id = m.tenant_id AND mr.membership_id = m.id AND mr.business_entity_id = m.business_entity_id
    JOIN iam.role r ON r.tenant_id = mr.tenant_id AND r.id = mr.role_id
    JOIN iam.role_permission rp ON rp.tenant_id = r.tenant_id AND rp.role_id = r.id
    JOIN iam.permission p ON p.key = rp.permission_key
    JOIN tenancy.business_entity be ON be.tenant_id = m.tenant_id AND be.id = m.business_entity_id
    WHERE m.tenant_id = p_tenant AND m.user_account_id = p_user AND m.business_entity_id = p_entity
      AND m.status = 'ACTIVE' AND r.status = 'ACTIVE' AND be.status = 'ACTIVE'
      AND rp.permission_key = p_permission AND mr.scope = 'GLOBAL'
      AND (p_membership IS NULL OR m.id = p_membership)
      AND (p_mfa OR NOT (r.requires_mfa OR p.requires_mfa)));
END
$$;

CREATE FUNCTION iam._auth_revoke_session(p_tenant uuid, p_session uuid, p_reason text, p_action text, p_actor uuid,
                                         p_membership uuid, p_target_user uuid, p_request uuid, p_corr uuid)
  RETURNS boolean
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  v_rows integer;
BEGIN
  UPDATE iam.auth_session s
  SET status = 'REVOKED', revoked_at = pg_catalog.clock_timestamp(), revoked_reason = p_reason
  WHERE s.tenant_id = p_tenant AND s.id = p_session AND s.status = 'ACTIVE';
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows = 1 THEN
    PERFORM iam._auth_audit(p_tenant, p_actor, p_membership, p_action, 'iam.auth_session', p_session, p_request, p_corr,
      pg_catalog.jsonb_build_object('reason', p_reason, 'target_session_id', p_session)
      || CASE WHEN p_target_user IS NULL THEN '{}'::jsonb
              ELSE pg_catalog.jsonb_build_object('target_user_account_id', p_target_user) END);
  END IF;
  RETURN v_rows = 1;
END
$$;

-- Validates a presented session secret under the tenant context and applies every rule. Side effects that must
-- survive a failed validation (revocations and their audit rows) are written here; the caller commits.
-- outcome: OK | UNKNOWN | REVOKED | EXPIRED | REUSE
CREATE FUNCTION iam._auth_check_session(p_tenant uuid, p_session uuid, p_secret bytea, p_leeway integer,
                                        p_lock boolean, p_request uuid, p_corr uuid)
  RETURNS TABLE (outcome text, session_id uuid, user_account_id uuid, membership_id uuid, business_entity_id uuid,
                 assurance text, mfa_required boolean, mfa_enrollment_required boolean, created_at timestamptz,
                 idle_expires_at timestamptz, absolute_expires_at timestamptz, last_seen_at timestamptz,
                 rotated_at timestamptz, secret_current boolean, now_ts timestamptz)
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
#variable_conflict use_column
DECLARE
  v_tenant uuid := sys.require_tenant_id();
  s iam.auth_session%ROWTYPE;
  sec iam.auth_session_secret%ROWTYPE;
  v_now timestamptz := pg_catalog.clock_timestamp();
  v_age double precision;
  v_user_status text;
  v_valid_after timestamptz;
  v_tenant_status text;
BEGIN
  now_ts := v_now;
  IF p_tenant IS DISTINCT FROM v_tenant OR p_secret IS NULL OR pg_catalog.length(p_secret) <> 32 OR p_leeway < 0 THEN
    outcome := 'UNKNOWN'; RETURN NEXT; RETURN;
  END IF;
  IF p_lock THEN
    SELECT * INTO s FROM iam.auth_session x WHERE x.tenant_id = v_tenant AND x.id = p_session FOR UPDATE;
  ELSE
    SELECT * INTO s FROM iam.auth_session x WHERE x.tenant_id = v_tenant AND x.id = p_session;
  END IF;
  IF NOT FOUND THEN
    outcome := 'UNKNOWN'; RETURN NEXT; RETURN;
  END IF;
  SELECT * INTO sec FROM iam.auth_session_secret x
  WHERE x.tenant_id = v_tenant AND x.session_id = p_session
    AND x.secret_hash = pg_catalog.sha256('session-secret:v1:'::bytea || p_secret);
  IF NOT FOUND THEN
    outcome := 'UNKNOWN'; RETURN NEXT; RETURN;
  END IF;

  session_id := s.id; user_account_id := s.user_account_id; membership_id := s.membership_id;
  business_entity_id := s.business_entity_id; assurance := s.assurance; mfa_required := s.mfa_required;
  mfa_enrollment_required := s.mfa_enrollment_required; created_at := s.created_at;
  idle_expires_at := s.idle_expires_at; absolute_expires_at := s.absolute_expires_at;
  last_seen_at := s.last_seen_at; rotated_at := s.rotated_at; secret_current := sec.status = 'CURRENT';

  IF sec.status = 'RETIRED' THEN
    v_age := EXTRACT(epoch FROM v_now - sec.retired_at);
    IF s.status = 'ACTIVE' AND v_age > p_leeway THEN
      PERFORM iam._auth_revoke_session(v_tenant, s.id, 'REUSE_DETECTED', 'auth.session.reuse_detected',
                                       s.user_account_id, s.membership_id, NULL, p_request, p_corr);
      outcome := 'REUSE'; RETURN NEXT; RETURN;
    END IF;
    IF s.status <> 'ACTIVE' OR v_age > p_leeway THEN
      outcome := 'REVOKED'; RETURN NEXT; RETURN;
    END IF;
  END IF;
  IF s.status <> 'ACTIVE' THEN
    outcome := 'REVOKED'; RETURN NEXT; RETURN;
  END IF;
  IF v_now >= s.absolute_expires_at OR v_now >= s.idle_expires_at THEN
    outcome := 'EXPIRED'; RETURN NEXT; RETURN;
  END IF;

  SELECT ua.status, ua.sessions_valid_after INTO v_user_status, v_valid_after
  FROM iam.user_account ua WHERE ua.id = s.user_account_id;
  SELECT t.status INTO v_tenant_status FROM tenancy.tenant t WHERE t.id = v_tenant;
  IF NOT EXISTS (SELECT 1 FROM iam.entity_membership m
                 WHERE m.tenant_id = v_tenant AND m.user_account_id = s.user_account_id) THEN
    PERFORM iam._auth_revoke_session(v_tenant, s.id, 'MEMBERSHIP_INACTIVE', 'auth.session.revoked',
                                     s.user_account_id, s.membership_id, NULL, p_request, p_corr);
    outcome := 'REVOKED'; RETURN NEXT; RETURN;
  END IF;
  IF v_user_status IS DISTINCT FROM 'ACTIVE' THEN
    PERFORM iam._auth_revoke_session(v_tenant, s.id, 'USER_DISABLED', 'auth.session.revoked',
                                     s.user_account_id, s.membership_id, NULL, p_request, p_corr);
    outcome := 'REVOKED'; RETURN NEXT; RETURN;
  END IF;
  IF v_tenant_status IS DISTINCT FROM 'ACTIVE' THEN
    PERFORM iam._auth_revoke_session(v_tenant, s.id, 'TENANT_INACTIVE', 'auth.session.revoked',
                                     s.user_account_id, s.membership_id, NULL, p_request, p_corr);
    outcome := 'REVOKED'; RETURN NEXT; RETURN;
  END IF;
  IF s.created_at < v_valid_after THEN
    PERFORM iam._auth_revoke_session(v_tenant, s.id, 'SUPERSEDED', 'auth.session.revoked',
                                     s.user_account_id, s.membership_id, NULL, p_request, p_corr);
    outcome := 'REVOKED'; RETURN NEXT; RETURN;
  END IF;
  IF s.membership_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM iam.entity_membership m
       JOIN tenancy.business_entity be ON be.tenant_id = m.tenant_id AND be.id = m.business_entity_id
       WHERE m.tenant_id = v_tenant AND m.id = s.membership_id AND m.user_account_id = s.user_account_id
         AND m.status = 'ACTIVE' AND be.status = 'ACTIVE') THEN
    PERFORM iam._auth_revoke_session(v_tenant, s.id, 'MEMBERSHIP_INACTIVE', 'auth.session.revoked',
                                     s.user_account_id, s.membership_id, NULL, p_request, p_corr);
    outcome := 'REVOKED'; RETURN NEXT; RETURN;
  END IF;
  outcome := 'OK';
  RETURN NEXT;
END
$$;

-- Rotation primitive for callers that already validated (and hold the row lock of) the session.
CREATE FUNCTION iam._auth_rotate_secret(p_tenant uuid, p_session uuid) RETURNS bytea
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  v_secret bytea := iam._auth_new_secret();
  v_rows integer;
BEGIN
  UPDATE iam.auth_session_secret x SET status = 'RETIRED', retired_at = pg_catalog.clock_timestamp()
  WHERE x.tenant_id = p_tenant AND x.session_id = p_session AND x.status = 'CURRENT';
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RAISE EXCEPTION 'session has no current secret to rotate' USING ERRCODE = '55000';
  END IF;
  INSERT INTO iam.auth_session_secret (tenant_id, session_id, secret_hash, status)
  VALUES (p_tenant, p_session, pg_catalog.sha256('session-secret:v1:'::bytea || v_secret), 'CURRENT');
  UPDATE iam.auth_session s SET rotated_at = pg_catalog.clock_timestamp()
  WHERE s.tenant_id = p_tenant AND s.id = p_session;
  RETURN v_secret;
END
$$;

-- MFA upgrade + rotation, used only by the verification functions below after they established the proof.
CREATE FUNCTION iam._auth_upgrade_to_mfa(p_tenant uuid, p_session uuid, p_idle integer, p_abs integer)
  RETURNS TABLE (secret bytea, expires_at timestamptz)
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
#variable_conflict use_column
DECLARE
  v_expires timestamptz;
BEGIN
  UPDATE iam.auth_session s
  SET assurance = 'MFA', mfa_verified_at = pg_catalog.clock_timestamp(), mfa_required = true,
      mfa_enrollment_required = false,
      absolute_expires_at = s.created_at + pg_catalog.make_interval(secs => p_abs),
      idle_expires_at = least(pg_catalog.clock_timestamp() + pg_catalog.make_interval(secs => p_idle),
                              s.created_at + pg_catalog.make_interval(secs => p_abs)),
      last_seen_at = pg_catalog.clock_timestamp()
  WHERE s.tenant_id = p_tenant AND s.id = p_session AND s.status = 'ACTIVE'
  RETURNING s.idle_expires_at INTO v_expires;
  IF v_expires IS NULL THEN
    RAISE EXCEPTION 'session is not active' USING ERRCODE = '55000';
  END IF;
  secret := iam._auth_rotate_secret(p_tenant, p_session);
  expires_at := v_expires;
  RETURN NEXT;
END
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Pre-session (login) functions: attestations of app_auth
-- ---------------------------------------------------------------------------------------------------------------

-- Failed password attempt for a resolved (user, tenant): counts toward lockout (when p_count) and audits.
CREATE FUNCTION iam.auth_record_login_failure(p_user uuid, p_tenant uuid, p_reason text, p_count boolean,
                                              p_max integer, p_lock_seconds integer, p_request uuid, p_corr uuid)
  RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  v_tenant uuid := sys.require_tenant_id();
BEGIN
  IF p_tenant IS DISTINCT FROM v_tenant THEN
    RAISE EXCEPTION 'tenant context mismatch' USING ERRCODE = '42501';
  END IF;
  IF p_reason NOT IN ('invalid_credentials', 'account_locked', 'user_disabled', 'tenant_inactive', 'no_active_membership') THEN
    RAISE EXCEPTION 'unsupported failure reason' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM iam.entity_membership m
                 WHERE m.tenant_id = v_tenant AND m.user_account_id = p_user) THEN
    RAISE EXCEPTION 'identity is not a member of the tenant context' USING ERRCODE = '42501';
  END IF;
  IF p_count THEN
    IF p_max < 1 OR p_lock_seconds < 1 THEN
      RAISE EXCEPTION 'invalid lockout policy' USING ERRCODE = '22023';
    END IF;
    UPDATE iam.user_credential c
    SET failed_attempts = CASE WHEN c.failed_attempts + 1 >= p_max THEN 0 ELSE c.failed_attempts + 1 END,
        locked_until = CASE WHEN c.failed_attempts + 1 >= p_max
                            THEN pg_catalog.clock_timestamp() + pg_catalog.make_interval(secs => p_lock_seconds)
                            ELSE c.locked_until END
    WHERE c.user_account_id = p_user;
  END IF;
  PERFORM iam._auth_audit(v_tenant, p_user, NULL, 'auth.login.failed', 'iam.user_account', p_user, p_request, p_corr,
                          pg_catalog.jsonb_build_object('reason', p_reason));
END
$$;

-- Pre-tenant failure (unknown account/tenant/non-member): platform audit only. Fixed reason, no free text.
CREATE FUNCTION iam.auth_record_platform_failure(p_request uuid, p_corr uuid) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
BEGIN
  INSERT INTO audit.platform_event (action, subject_type, request_id, correlation_id, metadata)
  VALUES ('auth.login.failed', 'auth.login', p_request, p_corr, '{"reason":"unknown_principal"}'::jsonb);
END
$$;

-- Issues a session after the application verified the password (attestation). Everything else is decided here:
-- eligibility (active user, tenant, lockout, STAFF membership in an active entity), privilege and factor state,
-- lifetime, secret generation, audit. Optional transparent password re-hash is applied only against the known old hash.
CREATE FUNCTION iam.auth_session_issue(p_user uuid, p_entity uuid, p_idle integer, p_abs integer, p_pending integer,
                                       p_old_hash text, p_new_hash text, p_request uuid, p_corr uuid)
  RETURNS TABLE (outcome text, session_id uuid, secret bytea, expires_at timestamptz)
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
#variable_conflict use_column
DECLARE
  v_tenant uuid := sys.require_tenant_id();
  v_user_status text;
  v_tenant_status text;
  v_locked boolean;
  v_members uuid[];
  v_entities uuid[];
  v_membership uuid;
  v_entity uuid;
  v_privileged boolean;
  v_factor boolean;
  v_required boolean;
  v_enroll boolean;
  v_id uuid := sys.uuidv7();
  v_secret bytea;
  v_idle integer;
  v_abs integer;
  v_expires timestamptz;
  v_reason text;
  v_action text;
BEGIN
  IF p_idle < 1 OR p_abs < p_idle OR p_pending < 1 OR p_pending > p_abs THEN
    RAISE EXCEPTION 'invalid session policy' USING ERRCODE = '22023';
  END IF;
  SELECT ua.status INTO v_user_status FROM iam.user_account ua WHERE ua.id = p_user;
  SELECT t.status INTO v_tenant_status FROM tenancy.tenant t WHERE t.id = v_tenant;
  SELECT coalesce(c.locked_until > pg_catalog.clock_timestamp(), false) INTO v_locked
  FROM iam.user_credential c WHERE c.user_account_id = p_user;
  SELECT pg_catalog.array_agg(m.id ORDER BY m.id), pg_catalog.array_agg(m.business_entity_id ORDER BY m.id)
    INTO v_members, v_entities
  FROM iam.entity_membership m
  JOIN tenancy.business_entity be ON be.tenant_id = m.tenant_id AND be.id = m.business_entity_id
  WHERE m.tenant_id = v_tenant AND m.user_account_id = p_user AND m.status = 'ACTIVE' AND m.kind = 'STAFF'
    AND be.status = 'ACTIVE' AND (p_entity IS NULL OR m.business_entity_id = p_entity);

  v_reason := CASE WHEN v_user_status IS DISTINCT FROM 'ACTIVE' THEN 'user_disabled'
                   WHEN v_tenant_status IS DISTINCT FROM 'ACTIVE' THEN 'tenant_inactive'
                   WHEN v_locked IS NULL OR v_locked THEN 'account_locked'
                   WHEN v_members IS NULL THEN 'no_active_membership' END;
  IF v_reason IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM iam.entity_membership m WHERE m.tenant_id = v_tenant AND m.user_account_id = p_user) THEN
      PERFORM iam._auth_audit(v_tenant, p_user, NULL, 'auth.login.failed', 'iam.user_account', p_user, p_request, p_corr,
                              pg_catalog.jsonb_build_object('reason', v_reason));
    END IF;
    outcome := 'DENIED'; RETURN NEXT; RETURN;
  END IF;

  IF pg_catalog.cardinality(v_members) = 1 THEN
    v_membership := v_members[1];
    v_entity := v_entities[1];
  END IF;
  IF p_new_hash IS NOT NULL THEN
    UPDATE iam.user_credential c SET password_hash = p_new_hash
    WHERE c.user_account_id = p_user AND c.password_hash = p_old_hash;
  END IF;
  UPDATE iam.user_credential c SET failed_attempts = 0, locked_until = NULL WHERE c.user_account_id = p_user;

  v_privileged := iam._auth_is_privileged(v_tenant, p_user);
  v_factor := EXISTS (SELECT 1 FROM iam.mfa_totp_factor f WHERE f.user_account_id = p_user AND f.status = 'ACTIVE');
  v_required := v_privileged OR v_factor;
  v_enroll := v_required AND NOT v_factor;
  v_idle := CASE WHEN v_required THEN p_pending ELSE p_idle END;
  v_abs := CASE WHEN v_required THEN p_pending ELSE p_abs END;
  v_secret := iam._auth_new_secret();

  INSERT INTO iam.auth_session (tenant_id, id, user_account_id, membership_id, business_entity_id, status, assurance,
                                mfa_required, mfa_enrollment_required, idle_expires_at, absolute_expires_at,
                                created_request_id)
  VALUES (v_tenant, v_id, p_user, v_membership, v_entity, 'ACTIVE', 'PASSWORD', v_required, v_enroll,
          pg_catalog.clock_timestamp() + pg_catalog.make_interval(secs => v_idle),
          pg_catalog.clock_timestamp() + pg_catalog.make_interval(secs => v_abs), p_request)
  RETURNING iam.auth_session.idle_expires_at INTO v_expires;
  INSERT INTO iam.auth_session_secret (tenant_id, session_id, secret_hash, status)
  VALUES (v_tenant, v_id, pg_catalog.sha256('session-secret:v1:'::bytea || v_secret), 'CURRENT');

  v_action := CASE WHEN v_enroll THEN 'auth.login.mfa_enrollment_required'
                   WHEN v_required THEN 'auth.login.mfa_required' ELSE 'auth.login.succeeded' END;
  PERFORM iam._auth_audit(v_tenant, p_user, v_membership, v_action, 'iam.auth_session', v_id, p_request, p_corr,
    pg_catalog.jsonb_build_object('method', 'password', 'session_id', v_id, 'privileged', v_privileged));
  outcome := CASE WHEN v_enroll THEN 'MFA_ENROLLMENT_REQUIRED' WHEN v_required THEN 'MFA_REQUIRED' ELSE 'AUTHENTICATED' END;
  session_id := v_id; secret := v_secret; expires_at := v_expires;
  RETURN NEXT;
END
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Session functions (proof-bound: tenant context + session id + secret)
-- ---------------------------------------------------------------------------------------------------------------

CREATE FUNCTION iam.auth_session_authenticate(p_tenant uuid, p_session uuid, p_secret bytea, p_leeway integer,
                                              p_idle integer, p_rotation integer, p_request uuid, p_corr uuid)
  RETURNS TABLE (outcome text, session_id uuid, user_account_id uuid, membership_id uuid, business_entity_id uuid,
                 assurance text, mfa_required boolean, mfa_enrollment_required boolean, rotation_due boolean,
                 expires_at timestamptz)
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
#variable_conflict use_column
DECLARE
  c record;
  v_pending boolean;
  v_expires timestamptz;
BEGIN
  SELECT * INTO c FROM iam._auth_check_session(p_tenant, p_session, p_secret, p_leeway, false, p_request, p_corr);
  outcome := c.outcome;
  IF c.outcome <> 'OK' THEN
    RETURN NEXT; RETURN;
  END IF;
  v_pending := c.assurance = 'PASSWORD' AND (c.mfa_required OR c.mfa_enrollment_required);
  v_expires := c.idle_expires_at;
  IF NOT v_pending AND c.secret_current AND EXTRACT(epoch FROM c.now_ts - c.last_seen_at) > 60 THEN
    UPDATE iam.auth_session s
    SET last_seen_at = pg_catalog.clock_timestamp(),
        idle_expires_at = least(pg_catalog.clock_timestamp() + pg_catalog.make_interval(secs => p_idle), s.absolute_expires_at)
    WHERE s.tenant_id = p_tenant AND s.id = p_session AND s.status = 'ACTIVE'
    RETURNING s.idle_expires_at INTO v_expires;
  END IF;
  session_id := c.session_id; user_account_id := c.user_account_id; membership_id := c.membership_id;
  business_entity_id := c.business_entity_id; assurance := c.assurance; mfa_required := c.mfa_required;
  mfa_enrollment_required := c.mfa_enrollment_required;
  rotation_due := NOT v_pending AND c.secret_current AND EXTRACT(epoch FROM c.now_ts - c.rotated_at) > p_rotation;
  expires_at := v_expires;
  RETURN NEXT;
END
$$;

CREATE FUNCTION iam.auth_session_rotate(p_tenant uuid, p_session uuid, p_secret bytea, p_leeway integer,
                                        p_request uuid, p_corr uuid)
  RETURNS TABLE (outcome text, secret bytea, expires_at timestamptz)
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
#variable_conflict use_column
DECLARE
  c record;
BEGIN
  SELECT * INTO c FROM iam._auth_check_session(p_tenant, p_session, p_secret, p_leeway, true, p_request, p_corr);
  IF c.outcome <> 'OK' OR NOT c.secret_current THEN
    outcome := CASE WHEN c.outcome = 'OK' THEN 'STALE' ELSE c.outcome END;
    RETURN NEXT; RETURN;
  END IF;
  secret := iam._auth_rotate_secret(p_tenant, p_session);
  expires_at := c.idle_expires_at;
  outcome := 'OK';
  PERFORM iam._auth_audit(p_tenant, c.user_account_id, c.membership_id, 'auth.session.rotated', 'iam.auth_session',
                          p_session, p_request, p_corr, pg_catalog.jsonb_build_object('session_id', p_session));
  RETURN NEXT;
END
$$;

CREATE FUNCTION iam.auth_session_logout(p_tenant uuid, p_session uuid, p_secret bytea, p_leeway integer,
                                        p_request uuid, p_corr uuid) RETURNS boolean
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  c record;
BEGIN
  SELECT * INTO c FROM iam._auth_check_session(p_tenant, p_session, p_secret, p_leeway, true, p_request, p_corr);
  IF c.outcome <> 'OK' OR NOT c.secret_current THEN
    RETURN false;
  END IF;
  RETURN iam._auth_revoke_session(p_tenant, p_session, 'LOGOUT', 'auth.logout', c.user_account_id, c.membership_id,
                                  NULL, p_request, p_corr);
END
$$;

-- Revokes one session: the actor's own, or any session of the tenant when the actor holds iam.sessions.manage
-- (checked here, with the actor's MFA assurance). Returns OK | NONE | DENIED | STALE.
CREATE FUNCTION iam.auth_session_revoke(p_tenant uuid, p_session uuid, p_secret bytea, p_leeway integer,
                                        p_request uuid, p_corr uuid, p_target_session uuid, p_entity uuid)
  RETURNS text
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  c record;
  v_owner uuid;
  v_entity uuid;
  v_reason text;
BEGIN
  SELECT * INTO c FROM iam._auth_check_session(p_tenant, p_session, p_secret, p_leeway, false, p_request, p_corr);
  IF c.outcome <> 'OK' OR NOT c.secret_current THEN
    RETURN 'STALE';
  END IF;
  IF c.mfa_enrollment_required OR (c.mfa_required AND c.assurance <> 'MFA') THEN
    RETURN 'DENIED';
  END IF;
  SELECT s.user_account_id INTO v_owner FROM iam.auth_session s WHERE s.tenant_id = p_tenant AND s.id = p_target_session;
  IF v_owner IS NULL THEN
    RETURN 'NONE';
  END IF;
  IF v_owner <> c.user_account_id THEN
    v_entity := coalesce(c.business_entity_id, p_entity);
    v_reason := CASE
      WHEN c.business_entity_id IS NOT NULL AND p_entity IS NOT NULL AND p_entity <> c.business_entity_id THEN 'wrong_entity_scope'
      WHEN iam._auth_is_privileged(p_tenant, c.user_account_id) AND c.assurance <> 'MFA' THEN 'mfa_required'
      WHEN NOT iam._auth_has_permission(p_tenant, c.user_account_id, c.membership_id, v_entity, 'iam.sessions.manage',
                                        c.assurance = 'MFA') THEN 'no_grant' END;
    IF v_reason IS NOT NULL THEN
      PERFORM iam._auth_audit(p_tenant, c.user_account_id, c.membership_id, 'auth.authorization.denied', 'iam.auth_session',
                              p_session, p_request, p_corr,
                              pg_catalog.jsonb_build_object('permission', 'iam.sessions.manage', 'reason', v_reason));
      RETURN 'DENIED';
    END IF;
  END IF;
  IF iam._auth_revoke_session(p_tenant, p_target_session,
       CASE WHEN v_owner = c.user_account_id THEN 'USER_REVOKED' ELSE 'ADMIN_REVOKED' END,
       'auth.session.revoked', c.user_account_id, c.membership_id, v_owner, p_request, p_corr) THEN
    RETURN 'OK';
  END IF;
  RETURN 'NONE';
END
$$;

-- Revokes every ACTIVE session of a user in the tenant: the actor's own, or another's with iam.sessions.manage.
-- Returns the number revoked, or -1 when denied.
CREATE FUNCTION iam.auth_sessions_revoke_user(p_tenant uuid, p_session uuid, p_secret bytea, p_leeway integer,
                                              p_request uuid, p_corr uuid, p_target_user uuid, p_entity uuid)
  RETURNS integer
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  c record;
  v_entity uuid;
  v_ids uuid[];
  v_reason text;
  v_id uuid;
BEGIN
  SELECT * INTO c FROM iam._auth_check_session(p_tenant, p_session, p_secret, p_leeway, false, p_request, p_corr);
  IF c.outcome <> 'OK' OR NOT c.secret_current OR c.mfa_enrollment_required OR (c.mfa_required AND c.assurance <> 'MFA') THEN
    RETURN -1;
  END IF;
  IF p_target_user <> c.user_account_id THEN
    v_entity := coalesce(c.business_entity_id, p_entity);
    IF (c.business_entity_id IS NOT NULL AND p_entity IS NOT NULL AND p_entity <> c.business_entity_id)
       OR (iam._auth_is_privileged(p_tenant, c.user_account_id) AND c.assurance <> 'MFA')
       OR NOT iam._auth_has_permission(p_tenant, c.user_account_id, c.membership_id, v_entity, 'iam.sessions.manage',
                                       c.assurance = 'MFA') THEN
      PERFORM iam._auth_audit(p_tenant, c.user_account_id, c.membership_id, 'auth.authorization.denied', 'iam.auth_session',
                              p_session, p_request, p_corr,
                              pg_catalog.jsonb_build_object('permission', 'iam.sessions.manage', 'reason', 'no_grant'));
      RETURN -1;
    END IF;
  END IF;
  v_reason := CASE WHEN p_target_user = c.user_account_id THEN 'USER_REVOKED' ELSE 'ADMIN_REVOKED' END;
  SELECT pg_catalog.array_agg(s.id) INTO v_ids FROM iam.auth_session s
  WHERE s.tenant_id = p_tenant AND s.user_account_id = p_target_user AND s.status = 'ACTIVE';
  IF v_ids IS NULL THEN
    RETURN 0;
  END IF;
  FOREACH v_id IN ARRAY v_ids LOOP
    PERFORM iam._auth_revoke_session(p_tenant, v_id, v_reason, 'auth.session.revoked', c.user_account_id,
                                     c.membership_id, p_target_user, p_request, p_corr);
  END LOOP;
  RETURN pg_catalog.cardinality(v_ids);
END
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Credentials (proof-bound: the user is the session's user)
-- ---------------------------------------------------------------------------------------------------------------

CREATE FUNCTION iam.auth_credential_get(p_tenant uuid, p_session uuid, p_secret bytea, p_leeway integer,
                                        p_request uuid, p_corr uuid)
  RETURNS TABLE (password_hash text, locked boolean)
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
#variable_conflict use_column
DECLARE
  c record;
BEGIN
  SELECT * INTO c FROM iam._auth_check_session(p_tenant, p_session, p_secret, p_leeway, false, p_request, p_corr);
  IF c.outcome <> 'OK' OR NOT c.secret_current OR c.mfa_enrollment_required OR (c.mfa_required AND c.assurance <> 'MFA') THEN
    RETURN;
  END IF;
  RETURN QUERY SELECT x.password_hash, coalesce(x.locked_until > pg_catalog.clock_timestamp(), false)
               FROM iam.user_credential x WHERE x.user_account_id = c.user_account_id;
END
$$;

-- Own password change. The application verified the current password (attestation) and read the stored hash through
-- auth_credential_get; the old hash must still match, so a concurrent change cannot be overwritten blindly. Ends every
-- session of the user in every tenant (sessions_valid_after) and the actor's tenant sessions explicitly; the user logs in again.
CREATE FUNCTION iam.auth_password_change(p_tenant uuid, p_session uuid, p_secret bytea, p_leeway integer,
                                         p_request uuid, p_corr uuid, p_old_hash text, p_new_hash text) RETURNS text
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  c record;
  v_rows integer;
  v_id uuid;
BEGIN
  SELECT * INTO c FROM iam._auth_check_session(p_tenant, p_session, p_secret, p_leeway, true, p_request, p_corr);
  IF c.outcome <> 'OK' OR NOT c.secret_current THEN
    RETURN 'STALE';
  END IF;
  IF c.mfa_enrollment_required OR (c.mfa_required AND c.assurance <> 'MFA') THEN
    RETURN 'DENIED';
  END IF;
  UPDATE iam.user_credential x
  SET password_hash = p_new_hash, password_changed_at = pg_catalog.clock_timestamp(), failed_attempts = 0, locked_until = NULL
  WHERE x.user_account_id = c.user_account_id AND x.password_hash = p_old_hash;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RETURN 'DENIED';
  END IF;
  UPDATE iam.user_account ua SET sessions_valid_after = pg_catalog.clock_timestamp() WHERE ua.id = c.user_account_id;
  FOR v_id IN SELECT s.id FROM iam.auth_session s
              WHERE s.tenant_id = p_tenant AND s.user_account_id = c.user_account_id AND s.status = 'ACTIVE' LOOP
    PERFORM iam._auth_revoke_session(p_tenant, v_id, 'PASSWORD_CHANGED', 'auth.session.revoked', c.user_account_id,
                                     c.membership_id, NULL, p_request, p_corr);
  END LOOP;
  PERFORM iam._auth_audit(p_tenant, c.user_account_id, c.membership_id, 'auth.password.changed', 'iam.user_account',
                          c.user_account_id, p_request, p_corr, '{}'::jsonb);
  RETURN 'OK';
END
$$;

-- Wrong current password during a change: counts toward the session user's lockout (never another account's).
CREATE FUNCTION iam.auth_password_failure(p_tenant uuid, p_session uuid, p_secret bytea, p_leeway integer,
                                          p_request uuid, p_corr uuid, p_max integer, p_lock_seconds integer) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  c record;
BEGIN
  SELECT * INTO c FROM iam._auth_check_session(p_tenant, p_session, p_secret, p_leeway, false, p_request, p_corr);
  IF c.outcome <> 'OK' OR NOT c.secret_current THEN
    RETURN;
  END IF;
  IF p_max < 1 OR p_lock_seconds < 1 THEN
    RAISE EXCEPTION 'invalid lockout policy' USING ERRCODE = '22023';
  END IF;
  UPDATE iam.user_credential x
  SET failed_attempts = CASE WHEN x.failed_attempts + 1 >= p_max THEN 0 ELSE x.failed_attempts + 1 END,
      locked_until = CASE WHEN x.failed_attempts + 1 >= p_max
                          THEN pg_catalog.clock_timestamp() + pg_catalog.make_interval(secs => p_lock_seconds)
                          ELSE x.locked_until END
  WHERE x.user_account_id = c.user_account_id;
  PERFORM iam._auth_audit(p_tenant, c.user_account_id, c.membership_id, 'auth.password.change_failed', 'iam.user_account',
                          c.user_account_id, p_request, p_corr, '{"reason":"invalid_credentials"}'::jsonb);
END
$$;

-- Shared actor gate of the administrative functions: a valid, current, MFA-satisfied session of an actor who holds
-- the permission for the entity; target is a different member of this tenant who belongs to no other tenant.
CREATE FUNCTION iam._auth_admin_gate(p_tenant uuid, p_session uuid, p_secret bytea, p_leeway integer, p_request uuid,
                                     p_corr uuid, p_target uuid, p_entity uuid, p_permission text)
  RETURNS TABLE (ok boolean, actor uuid, actor_membership uuid)
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
#variable_conflict use_column
DECLARE
  c record;
  v_entity uuid;
  v_reason text;
BEGIN
  ok := false;
  SELECT * INTO c FROM iam._auth_check_session(p_tenant, p_session, p_secret, p_leeway, true, p_request, p_corr);
  IF c.outcome <> 'OK' OR NOT c.secret_current THEN
    RETURN NEXT; RETURN;  -- not an authenticated actor: nothing to attribute an audit row to
  END IF;
  v_entity := coalesce(c.business_entity_id, p_entity);
  v_reason := CASE
    WHEN c.mfa_enrollment_required OR (c.mfa_required AND c.assurance <> 'MFA')
         OR (iam._auth_is_privileged(p_tenant, c.user_account_id) AND c.assurance <> 'MFA') THEN 'mfa_required'
    WHEN p_target IS NULL OR p_target = c.user_account_id THEN 'invalid_target'
    WHEN c.business_entity_id IS NOT NULL AND p_entity IS NOT NULL AND p_entity <> c.business_entity_id THEN 'wrong_entity_scope'
    WHEN NOT iam._auth_has_permission(p_tenant, c.user_account_id, c.membership_id, v_entity, p_permission,
                                      c.assurance = 'MFA') THEN 'no_grant'
    -- the target must be a member of this tenant and of no other (a tenant does not own a shared identity's credentials)
    WHEN NOT EXISTS (SELECT 1 FROM iam.entity_membership m WHERE m.tenant_id = p_tenant AND m.user_account_id = p_target)
         OR EXISTS (SELECT 1 FROM iam.entity_membership m
                    WHERE m.user_account_id = p_target AND m.tenant_id <> p_tenant AND m.status <> 'CLOSED')
      THEN 'target_not_exclusive_member'
    END;
  IF v_reason IS NOT NULL THEN
    PERFORM iam._auth_audit(p_tenant, c.user_account_id, c.membership_id, 'auth.authorization.denied', 'iam.auth_session',
                            p_session, p_request, p_corr,
                            pg_catalog.jsonb_build_object('permission', p_permission, 'reason', v_reason));
    RETURN NEXT; RETURN;
  END IF;
  ok := true; actor := c.user_account_id; actor_membership := c.membership_id;
  RETURN NEXT;
END
$$;

CREATE FUNCTION iam._auth_end_user_sessions(p_tenant uuid, p_user uuid, p_reason text, p_actor uuid, p_membership uuid,
                                            p_request uuid, p_corr uuid) RETURNS integer
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  v_id uuid;
  v_n integer := 0;
BEGIN
  UPDATE iam.user_account ua SET sessions_valid_after = pg_catalog.clock_timestamp() WHERE ua.id = p_user;
  FOR v_id IN SELECT s.id FROM iam.auth_session s
              WHERE s.tenant_id = p_tenant AND s.user_account_id = p_user AND s.status = 'ACTIVE' LOOP
    IF iam._auth_revoke_session(p_tenant, v_id, p_reason, 'auth.session.revoked', p_actor, p_membership, p_user,
                                p_request, p_corr) THEN
      v_n := v_n + 1;
    END IF;
  END LOOP;
  RETURN v_n;
END
$$;

CREATE FUNCTION iam.auth_admin_set_password(p_tenant uuid, p_session uuid, p_secret bytea, p_leeway integer,
                                            p_request uuid, p_corr uuid, p_target uuid, p_entity uuid, p_hash text)
  RETURNS text
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  g record;
BEGIN
  SELECT * INTO g FROM iam._auth_admin_gate(p_tenant, p_session, p_secret, p_leeway, p_request, p_corr, p_target,
                                            p_entity, 'iam.members.manage');
  IF NOT g.ok THEN
    RETURN 'DENIED';
  END IF;
  INSERT INTO iam.user_credential (user_account_id, password_hash) VALUES (p_target, p_hash)
  ON CONFLICT (user_account_id) DO UPDATE
  SET password_hash = excluded.password_hash, password_changed_at = pg_catalog.clock_timestamp(),
      failed_attempts = 0, locked_until = NULL;
  PERFORM iam._auth_end_user_sessions(p_tenant, p_target, 'PASSWORD_CHANGED', g.actor, g.actor_membership, p_request, p_corr);
  PERFORM iam._auth_audit(p_tenant, g.actor, g.actor_membership, 'auth.password.reset', 'iam.user_account', p_target,
                          p_request, p_corr, pg_catalog.jsonb_build_object('target_user_account_id', p_target));
  RETURN 'OK';
END
$$;

CREATE FUNCTION iam.auth_admin_reset_mfa(p_tenant uuid, p_session uuid, p_secret bytea, p_leeway integer,
                                         p_request uuid, p_corr uuid, p_target uuid, p_entity uuid) RETURNS text
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  g record;
  v_rows integer;
BEGIN
  SELECT * INTO g FROM iam._auth_admin_gate(p_tenant, p_session, p_secret, p_leeway, p_request, p_corr, p_target,
                                            p_entity, 'iam.members.manage');
  IF NOT g.ok THEN
    RETURN 'DENIED';
  END IF;
  UPDATE iam.mfa_totp_factor f
  SET status = 'REVOKED', revoked_at = pg_catalog.clock_timestamp(),
      revoked_reason = CASE WHEN f.status = 'PENDING' THEN 'ENROLLMENT_ABANDONED' ELSE 'ADMIN_RESET' END
  WHERE f.user_account_id = p_target AND f.status IN ('PENDING', 'ACTIVE');
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  UPDATE iam.mfa_recovery_code r SET revoked_at = pg_catalog.clock_timestamp()
  WHERE r.user_account_id = p_target AND r.used_at IS NULL AND r.revoked_at IS NULL;
  UPDATE iam.user_credential x SET mfa_failed_attempts = 0, mfa_locked_until = NULL WHERE x.user_account_id = p_target;
  PERFORM iam._auth_end_user_sessions(p_tenant, p_target, 'MFA_CHANGED', g.actor, g.actor_membership, p_request, p_corr);
  PERFORM iam._auth_audit(p_tenant, g.actor, g.actor_membership, 'auth.mfa.reset', 'iam.user_account', p_target,
                          p_request, p_corr, pg_catalog.jsonb_build_object('target_user_account_id', p_target, 'method', 'totp'));
  RETURN CASE WHEN v_rows > 0 THEN 'OK' ELSE 'NONE' END;
END
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- TOTP (proof-bound; the verification of a code is the application's attestation, consumed atomically here)
-- ---------------------------------------------------------------------------------------------------------------

CREATE FUNCTION iam.auth_totp_factor_get(p_tenant uuid, p_session uuid, p_secret bytea, p_leeway integer,
                                         p_request uuid, p_corr uuid, p_status text)
  RETURNS TABLE (factor_id uuid, secret_ciphertext bytea, key_id text, locked boolean)
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
#variable_conflict use_column
DECLARE
  c record;
BEGIN
  IF p_status NOT IN ('PENDING', 'ACTIVE') THEN
    RAISE EXCEPTION 'unsupported factor status' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO c FROM iam._auth_check_session(p_tenant, p_session, p_secret, p_leeway, false, p_request, p_corr);
  IF c.outcome <> 'OK' OR NOT c.secret_current THEN
    RETURN;
  END IF;
  RETURN QUERY
  SELECT f.id, f.secret_ciphertext, f.key_id,
         coalesce((SELECT x.mfa_locked_until > pg_catalog.clock_timestamp() FROM iam.user_credential x
                   WHERE x.user_account_id = c.user_account_id), false)
  FROM iam.mfa_totp_factor f WHERE f.user_account_id = c.user_account_id AND f.status = p_status;
END
$$;

-- Starts enrollment. A session that owes MFA for an existing factor must verify it first.
CREATE FUNCTION iam.auth_totp_begin(p_tenant uuid, p_session uuid, p_secret bytea, p_leeway integer, p_request uuid,
                                    p_corr uuid, p_factor uuid, p_ciphertext bytea, p_key_id text) RETURNS text
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  c record;
BEGIN
  SELECT * INTO c FROM iam._auth_check_session(p_tenant, p_session, p_secret, p_leeway, true, p_request, p_corr);
  IF c.outcome <> 'OK' OR NOT c.secret_current THEN
    RETURN 'STALE';
  END IF;
  IF c.mfa_required AND NOT c.mfa_enrollment_required AND c.assurance <> 'MFA' THEN
    RETURN 'DENIED';
  END IF;
  IF EXISTS (SELECT 1 FROM iam.mfa_totp_factor f WHERE f.user_account_id = c.user_account_id AND f.status = 'ACTIVE') THEN
    RETURN 'ACTIVE_EXISTS';
  END IF;
  UPDATE iam.mfa_totp_factor f
  SET status = 'REVOKED', revoked_at = pg_catalog.clock_timestamp(), revoked_reason = 'ENROLLMENT_ABANDONED'
  WHERE f.user_account_id = c.user_account_id AND f.status = 'PENDING';
  INSERT INTO iam.mfa_totp_factor (id, user_account_id, status, secret_ciphertext, key_id)
  VALUES (p_factor, c.user_account_id, 'PENDING', p_ciphertext, p_key_id);
  PERFORM iam._auth_audit(p_tenant, c.user_account_id, c.membership_id, 'auth.mfa.enrollment_started',
                          'iam.mfa_totp_factor', p_factor, p_request, p_corr,
                          pg_catalog.jsonb_build_object('factor_id', p_factor, 'method', 'totp'));
  RETURN 'OK';
END
$$;

-- Failed code (TOTP or recovery) for the session's user: lockout counter and audit.
CREATE FUNCTION iam.auth_mfa_failure(p_tenant uuid, p_session uuid, p_secret bytea, p_leeway integer, p_request uuid,
                                     p_corr uuid, p_method text, p_enrollment boolean, p_max integer, p_lock_seconds integer)
  RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  c record;
BEGIN
  IF p_method NOT IN ('totp', 'recovery_code') OR p_max < 1 OR p_lock_seconds < 1 THEN
    RAISE EXCEPTION 'invalid MFA failure report' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO c FROM iam._auth_check_session(p_tenant, p_session, p_secret, p_leeway, false, p_request, p_corr);
  IF c.outcome <> 'OK' OR NOT c.secret_current THEN
    RETURN;
  END IF;
  UPDATE iam.user_credential x
  SET mfa_failed_attempts = CASE WHEN x.mfa_failed_attempts + 1 >= p_max THEN 0 ELSE x.mfa_failed_attempts + 1 END,
      mfa_locked_until = CASE WHEN x.mfa_failed_attempts + 1 >= p_max
                              THEN pg_catalog.clock_timestamp() + pg_catalog.make_interval(secs => p_lock_seconds)
                              ELSE x.mfa_locked_until END
  WHERE x.user_account_id = c.user_account_id;
  PERFORM iam._auth_audit(p_tenant, c.user_account_id, c.membership_id,
    CASE WHEN p_enrollment THEN 'auth.mfa.enrollment_failed' ELSE 'auth.mfa.failed' END,
    'iam.auth_session', p_session, p_request, p_corr,
    pg_catalog.jsonb_build_object('method', p_method, 'reason', 'invalid_code', 'session_id', p_session));
END
$$;

-- Confirms enrollment (attestation: the code matched time step p_step). Atomically: pending factor -> ACTIVE (step
-- consumed), recovery codes stored, session upgraded to MFA and its secret rotated. outcome: OK | DENIED | LOCKED
CREATE FUNCTION iam.auth_totp_confirm(p_tenant uuid, p_session uuid, p_secret bytea, p_leeway integer, p_request uuid,
                                      p_corr uuid, p_factor uuid, p_step bigint, p_recovery_hashes bytea[],
                                      p_idle integer, p_abs integer)
  RETURNS TABLE (outcome text, secret bytea, expires_at timestamptz)
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
#variable_conflict use_column
DECLARE
  c record;
  u record;
  v_rows integer;
  h bytea;
BEGIN
  SELECT * INTO c FROM iam._auth_check_session(p_tenant, p_session, p_secret, p_leeway, true, p_request, p_corr);
  IF c.outcome <> 'OK' OR NOT c.secret_current
     OR (c.mfa_required AND NOT c.mfa_enrollment_required AND c.assurance <> 'MFA') THEN
    outcome := 'DENIED'; RETURN NEXT; RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM iam.user_credential x WHERE x.user_account_id = c.user_account_id
             AND x.mfa_locked_until > pg_catalog.clock_timestamp()) THEN
    outcome := 'LOCKED'; RETURN NEXT; RETURN;
  END IF;
  UPDATE iam.mfa_totp_factor f
  SET status = 'ACTIVE', confirmed_at = pg_catalog.clock_timestamp(), last_used_step = p_step
  WHERE f.id = p_factor AND f.user_account_id = c.user_account_id AND f.status = 'PENDING';
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    outcome := 'DENIED'; RETURN NEXT; RETURN;
  END IF;
  UPDATE iam.mfa_recovery_code r SET revoked_at = pg_catalog.clock_timestamp()
  WHERE r.user_account_id = c.user_account_id AND r.used_at IS NULL AND r.revoked_at IS NULL;
  FOREACH h IN ARRAY p_recovery_hashes LOOP
    INSERT INTO iam.mfa_recovery_code (user_account_id, code_hash) VALUES (c.user_account_id, h);
  END LOOP;
  UPDATE iam.user_credential x SET mfa_failed_attempts = 0, mfa_locked_until = NULL WHERE x.user_account_id = c.user_account_id;
  SELECT * INTO u FROM iam._auth_upgrade_to_mfa(p_tenant, p_session, p_idle, p_abs);
  PERFORM iam._auth_audit(p_tenant, c.user_account_id, c.membership_id, 'auth.mfa.activated', 'iam.mfa_totp_factor',
                          p_factor, p_request, p_corr,
                          pg_catalog.jsonb_build_object('factor_id', p_factor, 'method', 'totp',
                                                        'recovery_codes_remaining', pg_catalog.cardinality(p_recovery_hashes)));
  outcome := 'OK'; secret := u.secret; expires_at := u.expires_at;
  RETURN NEXT;
END
$$;

-- Completes MFA for a password-only session: TOTP (attestation of the matched step; the step is consumed atomically,
-- strictly increasing) ... outcome: OK | DENIED | LOCKED | REPLAY
CREATE FUNCTION iam.auth_mfa_complete_totp(p_tenant uuid, p_session uuid, p_secret bytea, p_leeway integer,
                                           p_request uuid, p_corr uuid, p_factor uuid, p_step bigint,
                                           p_idle integer, p_abs integer)
  RETURNS TABLE (outcome text, secret bytea, expires_at timestamptz)
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
#variable_conflict use_column
DECLARE
  c record;
  u record;
  v_rows integer;
BEGIN
  SELECT * INTO c FROM iam._auth_check_session(p_tenant, p_session, p_secret, p_leeway, true, p_request, p_corr);
  IF c.outcome <> 'OK' OR NOT c.secret_current OR c.assurance = 'MFA'
     OR NOT (c.mfa_required OR c.mfa_enrollment_required) THEN
    outcome := 'DENIED'; RETURN NEXT; RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM iam.user_credential x WHERE x.user_account_id = c.user_account_id
             AND x.mfa_locked_until > pg_catalog.clock_timestamp()) THEN
    outcome := 'LOCKED'; RETURN NEXT; RETURN;
  END IF;
  UPDATE iam.mfa_totp_factor f SET last_used_step = p_step
  WHERE f.id = p_factor AND f.user_account_id = c.user_account_id AND f.status = 'ACTIVE'
    AND (f.last_used_step IS NULL OR f.last_used_step < p_step);
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    outcome := 'REPLAY'; RETURN NEXT; RETURN;
  END IF;
  UPDATE iam.user_credential x SET mfa_failed_attempts = 0, mfa_locked_until = NULL WHERE x.user_account_id = c.user_account_id;
  SELECT * INTO u FROM iam._auth_upgrade_to_mfa(p_tenant, p_session, p_idle, p_abs);
  PERFORM iam._auth_audit(p_tenant, c.user_account_id, c.membership_id, 'auth.mfa.verified', 'iam.auth_session',
                          p_session, p_request, p_corr,
                          pg_catalog.jsonb_build_object('method', 'totp', 'session_id', p_session));
  IF iam._auth_is_privileged(p_tenant, c.user_account_id) THEN
    PERFORM iam._auth_audit(p_tenant, c.user_account_id, c.membership_id, 'auth.privileged.authenticated',
                            'iam.auth_session', p_session, p_request, p_corr,
                            pg_catalog.jsonb_build_object('method', 'totp', 'session_id', p_session, 'assurance', 'MFA'));
  END IF;
  outcome := 'OK'; secret := u.secret; expires_at := u.expires_at;
  RETURN NEXT;
END
$$;

-- ... or a single-use recovery code, verified entirely in the database (the code hash is the proof).
CREATE FUNCTION iam.auth_mfa_complete_recovery(p_tenant uuid, p_session uuid, p_secret bytea, p_leeway integer,
                                               p_request uuid, p_corr uuid, p_code_hash bytea, p_idle integer, p_abs integer)
  RETURNS TABLE (outcome text, secret bytea, expires_at timestamptz)
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
#variable_conflict use_column
DECLARE
  c record;
  u record;
  v_rows integer;
  v_left integer;
BEGIN
  SELECT * INTO c FROM iam._auth_check_session(p_tenant, p_session, p_secret, p_leeway, true, p_request, p_corr);
  IF c.outcome <> 'OK' OR NOT c.secret_current OR c.assurance = 'MFA'
     OR NOT (c.mfa_required OR c.mfa_enrollment_required) THEN
    outcome := 'DENIED'; RETURN NEXT; RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM iam.user_credential x WHERE x.user_account_id = c.user_account_id
             AND x.mfa_locked_until > pg_catalog.clock_timestamp()) THEN
    outcome := 'LOCKED'; RETURN NEXT; RETURN;
  END IF;
  UPDATE iam.mfa_recovery_code r SET used_at = pg_catalog.clock_timestamp()
  WHERE r.user_account_id = c.user_account_id AND r.code_hash = p_code_hash AND r.used_at IS NULL AND r.revoked_at IS NULL
    AND EXISTS (SELECT 1 FROM iam.mfa_totp_factor f WHERE f.user_account_id = c.user_account_id AND f.status = 'ACTIVE');
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    outcome := 'REPLAY'; RETURN NEXT; RETURN;
  END IF;
  UPDATE iam.user_credential x SET mfa_failed_attempts = 0, mfa_locked_until = NULL WHERE x.user_account_id = c.user_account_id;
  SELECT * INTO u FROM iam._auth_upgrade_to_mfa(p_tenant, p_session, p_idle, p_abs);
  SELECT count(*)::integer INTO v_left FROM iam.mfa_recovery_code r
  WHERE r.user_account_id = c.user_account_id AND r.used_at IS NULL AND r.revoked_at IS NULL;
  PERFORM iam._auth_audit(p_tenant, c.user_account_id, c.membership_id, 'auth.mfa.verified', 'iam.auth_session',
                          p_session, p_request, p_corr,
                          pg_catalog.jsonb_build_object('method', 'recovery_code', 'session_id', p_session));
  PERFORM iam._auth_audit(p_tenant, c.user_account_id, c.membership_id, 'auth.recovery_code.used', 'iam.user_account',
                          c.user_account_id, p_request, p_corr,
                          pg_catalog.jsonb_build_object('recovery_codes_remaining', v_left));
  IF iam._auth_is_privileged(p_tenant, c.user_account_id) THEN
    PERFORM iam._auth_audit(p_tenant, c.user_account_id, c.membership_id, 'auth.privileged.authenticated',
                            'iam.auth_session', p_session, p_request, p_corr,
                            pg_catalog.jsonb_build_object('method', 'recovery_code', 'session_id', p_session, 'assurance', 'MFA'));
  END IF;
  outcome := 'OK'; secret := u.secret; expires_at := u.expires_at;
  RETURN NEXT;
END
$$;

-- New recovery codes; needs an MFA-verified session and a freshly consumed TOTP step (attestation). OK | DENIED | REPLAY
CREATE FUNCTION iam.auth_recovery_regenerate(p_tenant uuid, p_session uuid, p_secret bytea, p_leeway integer,
                                             p_request uuid, p_corr uuid, p_factor uuid, p_step bigint, p_hashes bytea[])
  RETURNS text
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  c record;
  v_rows integer;
  h bytea;
BEGIN
  SELECT * INTO c FROM iam._auth_check_session(p_tenant, p_session, p_secret, p_leeway, true, p_request, p_corr);
  IF c.outcome <> 'OK' OR NOT c.secret_current OR c.assurance <> 'MFA' THEN
    RETURN 'DENIED';
  END IF;
  UPDATE iam.mfa_totp_factor f SET last_used_step = p_step
  WHERE f.id = p_factor AND f.user_account_id = c.user_account_id AND f.status = 'ACTIVE'
    AND (f.last_used_step IS NULL OR f.last_used_step < p_step);
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RETURN 'REPLAY';
  END IF;
  UPDATE iam.mfa_recovery_code r SET revoked_at = pg_catalog.clock_timestamp()
  WHERE r.user_account_id = c.user_account_id AND r.used_at IS NULL AND r.revoked_at IS NULL;
  FOREACH h IN ARRAY p_hashes LOOP
    INSERT INTO iam.mfa_recovery_code (user_account_id, code_hash) VALUES (c.user_account_id, h);
  END LOOP;
  PERFORM iam._auth_audit(p_tenant, c.user_account_id, c.membership_id, 'auth.recovery_codes.regenerated',
                          'iam.user_account', c.user_account_id, p_request, p_corr,
                          pg_catalog.jsonb_build_object('recovery_codes_remaining', pg_catalog.cardinality(p_hashes)));
  RETURN 'OK';
END
$$;

-- Self-service removal of the TOTP factor: MFA-verified session + freshly consumed step. Ends all the user's sessions.
CREATE FUNCTION iam.auth_totp_revoke_self(p_tenant uuid, p_session uuid, p_secret bytea, p_leeway integer,
                                          p_request uuid, p_corr uuid, p_factor uuid, p_step bigint) RETURNS text
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  c record;
  v_rows integer;
BEGIN
  SELECT * INTO c FROM iam._auth_check_session(p_tenant, p_session, p_secret, p_leeway, true, p_request, p_corr);
  IF c.outcome <> 'OK' OR NOT c.secret_current OR c.assurance <> 'MFA' THEN
    RETURN 'DENIED';
  END IF;
  UPDATE iam.mfa_totp_factor f SET last_used_step = p_step
  WHERE f.id = p_factor AND f.user_account_id = c.user_account_id AND f.status = 'ACTIVE'
    AND (f.last_used_step IS NULL OR f.last_used_step < p_step);
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN
    RETURN 'REPLAY';
  END IF;
  UPDATE iam.mfa_totp_factor f
  SET status = 'REVOKED', revoked_at = pg_catalog.clock_timestamp(), revoked_reason = 'USER_REVOKED'
  WHERE f.user_account_id = c.user_account_id AND f.status IN ('PENDING', 'ACTIVE');
  UPDATE iam.mfa_recovery_code r SET revoked_at = pg_catalog.clock_timestamp()
  WHERE r.user_account_id = c.user_account_id AND r.used_at IS NULL AND r.revoked_at IS NULL;
  UPDATE iam.user_credential x SET mfa_failed_attempts = 0, mfa_locked_until = NULL WHERE x.user_account_id = c.user_account_id;
  PERFORM iam._auth_end_user_sessions(p_tenant, c.user_account_id, 'MFA_CHANGED', c.user_account_id, c.membership_id,
                                      p_request, p_corr);
  PERFORM iam._auth_audit(p_tenant, c.user_account_id, c.membership_id, 'auth.mfa.revoked', 'iam.user_account',
                          c.user_account_id, p_request, p_corr, '{"method":"totp"}'::jsonb);
  RETURN 'OK';
END
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Ownership and grants: callable functions to app_auth only; owner = resolver; helpers to nobody.
-- ---------------------------------------------------------------------------------------------------------------

GRANT EXECUTE ON FUNCTION
  iam.auth_resolve_login(text, text),
  iam.auth_record_login_failure(uuid, uuid, text, boolean, integer, integer, uuid, uuid),
  iam.auth_record_platform_failure(uuid, uuid),
  iam.auth_session_issue(uuid, uuid, integer, integer, integer, text, text, uuid, uuid),
  iam.auth_session_authenticate(uuid, uuid, bytea, integer, integer, integer, uuid, uuid),
  iam.auth_session_rotate(uuid, uuid, bytea, integer, uuid, uuid),
  iam.auth_session_logout(uuid, uuid, bytea, integer, uuid, uuid),
  iam.auth_session_revoke(uuid, uuid, bytea, integer, uuid, uuid, uuid, uuid),
  iam.auth_sessions_revoke_user(uuid, uuid, bytea, integer, uuid, uuid, uuid, uuid),
  iam.auth_credential_get(uuid, uuid, bytea, integer, uuid, uuid),
  iam.auth_password_change(uuid, uuid, bytea, integer, uuid, uuid, text, text),
  iam.auth_password_failure(uuid, uuid, bytea, integer, uuid, uuid, integer, integer),
  iam.auth_admin_set_password(uuid, uuid, bytea, integer, uuid, uuid, uuid, uuid, text),
  iam.auth_admin_reset_mfa(uuid, uuid, bytea, integer, uuid, uuid, uuid, uuid),
  iam.auth_totp_factor_get(uuid, uuid, bytea, integer, uuid, uuid, text),
  iam.auth_totp_begin(uuid, uuid, bytea, integer, uuid, uuid, uuid, bytea, text),
  iam.auth_mfa_failure(uuid, uuid, bytea, integer, uuid, uuid, text, boolean, integer, integer),
  iam.auth_totp_confirm(uuid, uuid, bytea, integer, uuid, uuid, uuid, bigint, bytea[], integer, integer),
  iam.auth_mfa_complete_totp(uuid, uuid, bytea, integer, uuid, uuid, uuid, bigint, integer, integer),
  iam.auth_mfa_complete_recovery(uuid, uuid, bytea, integer, uuid, uuid, bytea, integer, integer),
  iam.auth_recovery_regenerate(uuid, uuid, bytea, integer, uuid, uuid, uuid, bigint, bytea[]),
  iam.auth_totp_revoke_self(uuid, uuid, bytea, integer, uuid, uuid, uuid, bigint)
  TO app_auth;

GRANT CREATE ON SCHEMA iam TO tos_resolver;
ALTER FUNCTION iam.auth_resolve_login(text, text) OWNER TO tos_resolver;
ALTER FUNCTION iam._auth_new_secret() OWNER TO tos_resolver;
ALTER FUNCTION iam._auth_audit(uuid, uuid, uuid, text, text, uuid, uuid, uuid, jsonb) OWNER TO tos_resolver;
ALTER FUNCTION iam._auth_is_privileged(uuid, uuid) OWNER TO tos_resolver;
ALTER FUNCTION iam._auth_has_permission(uuid, uuid, uuid, uuid, text, boolean) OWNER TO tos_resolver;
ALTER FUNCTION iam._auth_revoke_session(uuid, uuid, text, text, uuid, uuid, uuid, uuid, uuid) OWNER TO tos_resolver;
ALTER FUNCTION iam._auth_check_session(uuid, uuid, bytea, integer, boolean, uuid, uuid) OWNER TO tos_resolver;
ALTER FUNCTION iam._auth_rotate_secret(uuid, uuid) OWNER TO tos_resolver;
ALTER FUNCTION iam._auth_upgrade_to_mfa(uuid, uuid, integer, integer) OWNER TO tos_resolver;
ALTER FUNCTION iam._auth_admin_gate(uuid, uuid, bytea, integer, uuid, uuid, uuid, uuid, text) OWNER TO tos_resolver;
ALTER FUNCTION iam._auth_end_user_sessions(uuid, uuid, text, uuid, uuid, uuid, uuid) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_record_login_failure(uuid, uuid, text, boolean, integer, integer, uuid, uuid) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_record_platform_failure(uuid, uuid) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_session_issue(uuid, uuid, integer, integer, integer, text, text, uuid, uuid) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_session_authenticate(uuid, uuid, bytea, integer, integer, integer, uuid, uuid) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_session_rotate(uuid, uuid, bytea, integer, uuid, uuid) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_session_logout(uuid, uuid, bytea, integer, uuid, uuid) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_session_revoke(uuid, uuid, bytea, integer, uuid, uuid, uuid, uuid) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_sessions_revoke_user(uuid, uuid, bytea, integer, uuid, uuid, uuid, uuid) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_credential_get(uuid, uuid, bytea, integer, uuid, uuid) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_password_change(uuid, uuid, bytea, integer, uuid, uuid, text, text) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_password_failure(uuid, uuid, bytea, integer, uuid, uuid, integer, integer) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_admin_set_password(uuid, uuid, bytea, integer, uuid, uuid, uuid, uuid, text) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_admin_reset_mfa(uuid, uuid, bytea, integer, uuid, uuid, uuid, uuid) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_totp_factor_get(uuid, uuid, bytea, integer, uuid, uuid, text) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_totp_begin(uuid, uuid, bytea, integer, uuid, uuid, uuid, bytea, text) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_mfa_failure(uuid, uuid, bytea, integer, uuid, uuid, text, boolean, integer, integer) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_totp_confirm(uuid, uuid, bytea, integer, uuid, uuid, uuid, bigint, bytea[], integer, integer) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_mfa_complete_totp(uuid, uuid, bytea, integer, uuid, uuid, uuid, bigint, integer, integer) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_mfa_complete_recovery(uuid, uuid, bytea, integer, uuid, uuid, bytea, integer, integer) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_recovery_regenerate(uuid, uuid, bytea, integer, uuid, uuid, uuid, bigint, bytea[]) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_totp_revoke_self(uuid, uuid, bytea, integer, uuid, uuid, uuid, bigint) OWNER TO tos_resolver;
REVOKE CREATE ON SCHEMA iam FROM tos_resolver;
