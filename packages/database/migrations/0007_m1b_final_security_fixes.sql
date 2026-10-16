-- M1-B final security fixes (second independent review of 7645cfe). Forward-only; 0001-0006 unchanged.
--
--  1. Administrative password/MFA reset: the TARGET must hold an ACTIVE STAFF membership in the same authoritative
--     business entity the actor is authorized in (not merely "a member of the tenant").
--  2. Session administration: authorization for another user's session comes from the TARGET SESSION's own entity.
--     Unbound (multi-entity) sessions of other users fail closed; no tenant-wide mechanism is invented.
--  3. Login/reset race: auth_session_issue is a compare-and-set on the credential row. The session is issued only if the
--     current password_hash still equals the hash the password was verified against; rehash uses the same comparison.
--
-- The functions are owned by tos_resolver; as schema owner tos_owner drops and re-creates them, grants, and hands them back.

DROP FUNCTION iam.auth_session_issue(uuid, uuid, integer, integer, integer, text, text, uuid, uuid);
DROP FUNCTION iam.auth_session_revoke(uuid, uuid, bytea, integer, uuid, uuid, uuid, uuid);
DROP FUNCTION iam.auth_sessions_revoke_user(uuid, uuid, bytea, integer, uuid, uuid, uuid, uuid);
DROP FUNCTION iam._auth_admin_gate(uuid, uuid, bytea, integer, uuid, uuid, uuid, uuid, text);

-- Attestation: the application verified the password against p_verified_hash (required, never NULL).
CREATE FUNCTION iam.auth_session_issue(p_user uuid, p_entity uuid, p_idle integer, p_abs integer, p_pending integer,
                                       p_verified_hash text, p_new_hash text, p_request uuid, p_corr uuid)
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
  v_hash text;
BEGIN
  IF p_idle < 1 OR p_abs < p_idle OR p_pending < 1 OR p_pending > p_abs THEN
    RAISE EXCEPTION 'invalid session policy' USING ERRCODE = '22023';
  END IF;
  -- Compare-and-set on the credential: the session may be issued only if the CURRENT hash is still the exact hash the
  -- password was verified against. The row lock also serializes with a concurrent reset (which then ends this session).
  -- Failure is indistinguishable from any other denial.
  SELECT c.password_hash INTO v_hash FROM iam.user_credential c WHERE c.user_account_id = p_user FOR UPDATE;
  IF p_verified_hash IS NULL OR v_hash IS DISTINCT FROM p_verified_hash THEN
    IF EXISTS (SELECT 1 FROM iam.entity_membership m WHERE m.tenant_id = v_tenant AND m.user_account_id = p_user) THEN
      PERFORM iam._auth_audit(v_tenant, p_user, NULL, 'auth.login.failed', 'iam.user_account', p_user, p_request, p_corr,
                              '{"reason":"invalid_credentials"}'::jsonb);
    END IF;
    outcome := 'DENIED'; RETURN NEXT; RETURN;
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
    WHERE c.user_account_id = p_user AND c.password_hash = p_verified_hash;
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
  -- authorization entity: the actor's bound entity, else the caller-named one; the actor must hold the permission there
  v_entity := coalesce(c.business_entity_id, p_entity);
  v_reason := CASE
    WHEN c.mfa_enrollment_required OR (c.mfa_required AND c.assurance <> 'MFA')
         OR (iam._auth_is_privileged(p_tenant, c.user_account_id) AND c.assurance <> 'MFA') THEN 'mfa_required'
    WHEN p_target IS NULL OR p_target = c.user_account_id THEN 'invalid_target'
    WHEN c.business_entity_id IS NOT NULL AND p_entity IS NOT NULL AND p_entity <> c.business_entity_id THEN 'wrong_entity_scope'
    WHEN NOT iam._auth_has_permission(p_tenant, c.user_account_id, c.membership_id, v_entity, p_permission,
                                      c.assurance = 'MFA') THEN 'no_grant'
    -- the target must be an ACTIVE STAFF member of THAT entity (the current authentication surface is STAFF only)
    WHEN NOT EXISTS (SELECT 1 FROM iam.entity_membership m
                     WHERE m.tenant_id = p_tenant AND m.user_account_id = p_target AND m.business_entity_id = v_entity
                       AND m.status = 'ACTIVE' AND m.kind = 'STAFF') THEN 'target_not_in_entity'
    -- and of no other tenant (a tenant does not own a shared identity's credentials)
    WHEN EXISTS (SELECT 1 FROM iam.entity_membership m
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

-- Revokes one session: the actor's own, or another user's when the actor holds iam.sessions.manage in the entity the
-- TARGET SESSION is bound to (taken from the session row; the caller-supplied entity is ignored). Another user's
-- unbound session fails closed. Returns OK | NONE | DENIED | STALE.
CREATE FUNCTION iam.auth_session_revoke(p_tenant uuid, p_session uuid, p_secret bytea, p_leeway integer,
                                        p_request uuid, p_corr uuid, p_target_session uuid, p_entity uuid)
  RETURNS text
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  c record;
  v_owner uuid;
  v_target_entity uuid;
  v_reason text;
BEGIN
  SELECT * INTO c FROM iam._auth_check_session(p_tenant, p_session, p_secret, p_leeway, false, p_request, p_corr);
  IF c.outcome <> 'OK' OR NOT c.secret_current THEN
    RETURN 'STALE';
  END IF;
  IF c.mfa_enrollment_required OR (c.mfa_required AND c.assurance <> 'MFA') THEN
    RETURN 'DENIED';
  END IF;
  SELECT s.user_account_id, s.business_entity_id INTO v_owner, v_target_entity
  FROM iam.auth_session s WHERE s.tenant_id = p_tenant AND s.id = p_target_session;
  IF v_owner IS NULL THEN
    RETURN 'NONE';
  END IF;
  IF v_owner <> c.user_account_id THEN
    v_reason := CASE
      WHEN v_target_entity IS NULL THEN 'target_session_unbound'
      WHEN iam._auth_is_privileged(p_tenant, c.user_account_id) AND c.assurance <> 'MFA' THEN 'mfa_required'
      WHEN NOT iam._auth_has_permission(p_tenant, c.user_account_id, c.membership_id, v_target_entity,
                                        'iam.sessions.manage', c.assurance = 'MFA') THEN 'no_grant' END;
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

-- Revokes every ACTIVE session of a user. Self: tenant-wide. Another user: each target session is evaluated against ITS
-- OWN entity (the actor must hold iam.sessions.manage there); sessions of other entities, and unbound sessions, are left
-- alone. Returns the number revoked, or -1 when the actor was authorized for none of the target's active sessions.
CREATE FUNCTION iam.auth_sessions_revoke_user(p_tenant uuid, p_session uuid, p_secret bytea, p_leeway integer,
                                              p_request uuid, p_corr uuid, p_target_user uuid, p_entity uuid)
  RETURNS integer
  LANGUAGE plpgsql SECURITY DEFINER
  SET search_path = pg_catalog
  AS $$
DECLARE
  c record;
  v_privileged_gap boolean;
  v_row record;
  v_n integer := 0;
  v_seen integer := 0;
BEGIN
  SELECT * INTO c FROM iam._auth_check_session(p_tenant, p_session, p_secret, p_leeway, false, p_request, p_corr);
  IF c.outcome <> 'OK' OR NOT c.secret_current OR c.mfa_enrollment_required OR (c.mfa_required AND c.assurance <> 'MFA') THEN
    RETURN -1;
  END IF;
  IF p_target_user = c.user_account_id THEN
    FOR v_row IN SELECT s.id FROM iam.auth_session s
                 WHERE s.tenant_id = p_tenant AND s.user_account_id = p_target_user AND s.status = 'ACTIVE' LOOP
      IF iam._auth_revoke_session(p_tenant, v_row.id, 'USER_REVOKED', 'auth.session.revoked', c.user_account_id,
                                  c.membership_id, p_target_user, p_request, p_corr) THEN
        v_n := v_n + 1;
      END IF;
    END LOOP;
    RETURN v_n;
  END IF;
  v_privileged_gap := iam._auth_is_privileged(p_tenant, c.user_account_id) AND c.assurance <> 'MFA';
  FOR v_row IN SELECT s.id, s.business_entity_id FROM iam.auth_session s
               WHERE s.tenant_id = p_tenant AND s.user_account_id = p_target_user AND s.status = 'ACTIVE' ORDER BY s.id LOOP
    v_seen := v_seen + 1;
    IF v_row.business_entity_id IS NOT NULL AND NOT v_privileged_gap
       AND iam._auth_has_permission(p_tenant, c.user_account_id, c.membership_id, v_row.business_entity_id,
                                    'iam.sessions.manage', c.assurance = 'MFA') THEN
      IF iam._auth_revoke_session(p_tenant, v_row.id, 'ADMIN_REVOKED', 'auth.session.revoked', c.user_account_id,
                                  c.membership_id, p_target_user, p_request, p_corr) THEN
        v_n := v_n + 1;
      END IF;
    END IF;
  END LOOP;
  IF v_seen > 0 AND v_n = 0 THEN
    PERFORM iam._auth_audit(p_tenant, c.user_account_id, c.membership_id, 'auth.authorization.denied', 'iam.auth_session',
                            p_session, p_request, p_corr,
                            pg_catalog.jsonb_build_object('permission', 'iam.sessions.manage', 'reason', 'no_grant'));
    RETURN -1;
  END IF;
  RETURN v_n;
END
$$;

GRANT EXECUTE ON FUNCTION
  iam.auth_session_issue(uuid, uuid, integer, integer, integer, text, text, uuid, uuid),
  iam.auth_session_revoke(uuid, uuid, bytea, integer, uuid, uuid, uuid, uuid),
  iam.auth_sessions_revoke_user(uuid, uuid, bytea, integer, uuid, uuid, uuid, uuid)
  TO app_auth;

GRANT CREATE ON SCHEMA iam TO tos_resolver;
ALTER FUNCTION iam.auth_session_issue(uuid, uuid, integer, integer, integer, text, text, uuid, uuid) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_session_revoke(uuid, uuid, bytea, integer, uuid, uuid, uuid, uuid) OWNER TO tos_resolver;
ALTER FUNCTION iam.auth_sessions_revoke_user(uuid, uuid, bytea, integer, uuid, uuid, uuid, uuid) OWNER TO tos_resolver;
ALTER FUNCTION iam._auth_admin_gate(uuid, uuid, bytea, integer, uuid, uuid, uuid, uuid, text) OWNER TO tos_resolver;
REVOKE CREATE ON SCHEMA iam FROM tos_resolver;
