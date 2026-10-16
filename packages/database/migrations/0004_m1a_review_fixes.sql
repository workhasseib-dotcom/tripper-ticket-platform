-- M1-A independent-review corrections: lifecycle entry, actor provenance and supported role scopes.

CREATE FUNCTION rules.require_policy_version_draft_insert() RETURNS trigger
  LANGUAGE plpgsql
  SET search_path = pg_catalog
  AS $$
BEGIN
  IF NEW.status <> 'DRAFT' THEN
    RAISE EXCEPTION 'new policy versions must begin in DRAFT' USING ERRCODE = '23514';
  END IF;
  IF NEW.approved_by_membership_id IS NOT NULL
     OR NEW.approved_at IS NOT NULL
     OR NEW.effective_from IS NOT NULL THEN
    RAISE EXCEPTION 'new DRAFT policy versions cannot carry approval or activation provenance'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$$;

CREATE TRIGGER policy_version_00_require_draft
  BEFORE INSERT ON rules.policy_version
  FOR EACH ROW EXECUTE FUNCTION rules.require_policy_version_draft_insert();

ALTER TABLE iam.entity_membership
  ADD CONSTRAINT entity_membership_tenant_id_id_user_account_id_key
  UNIQUE (tenant_id, id, user_account_id);

DO $$
DECLARE
  invalid_relations text;
BEGIN
  SELECT pg_catalog.string_agg(c.oid::pg_catalog.regclass::text, ', ' ORDER BY c.oid::pg_catalog.regclass::text)
    INTO invalid_relations
  FROM pg_catalog.pg_class c
  WHERE c.oid IN ('audit.event'::pg_catalog.regclass, 'iam.entity_membership'::pg_catalog.regclass)
    AND (c.relrowsecurity IS DISTINCT FROM true OR c.relforcerowsecurity IS DISTINCT FROM true);
  IF invalid_relations IS NOT NULL THEN
    RAISE EXCEPTION 'FK validation relations must begin with ENABLE and FORCE RLS: %', invalid_relations
      USING ERRCODE = '55000';
  END IF;
END
$$;

ALTER TABLE audit.event
  DROP CONSTRAINT event_tenant_id_actor_membership_id_fkey,
  ADD CONSTRAINT audit_event_user_actor_account_required
    CHECK (actor_type <> 'USER' OR actor_account_id IS NOT NULL),
  ADD CONSTRAINT audit_event_membership_requires_account
    CHECK (actor_membership_id IS NULL OR actor_account_id IS NOT NULL),
  ADD CONSTRAINT audit_event_actor_membership_identity_fkey
    FOREIGN KEY (tenant_id, actor_membership_id, actor_account_id)
    REFERENCES iam.entity_membership (tenant_id, id, user_account_id)
    NOT VALID;

LOCK TABLE audit.event, iam.entity_membership IN ACCESS EXCLUSIVE MODE;
ALTER TABLE audit.event NO FORCE ROW LEVEL SECURITY;
ALTER TABLE iam.entity_membership NO FORCE ROW LEVEL SECURITY;
ALTER TABLE audit.event VALIDATE CONSTRAINT audit_event_actor_membership_identity_fkey;
ALTER TABLE iam.entity_membership FORCE ROW LEVEL SECURITY;
ALTER TABLE audit.event FORCE ROW LEVEL SECURITY;

DO $$
DECLARE
  invalid_relations text;
BEGIN
  SELECT pg_catalog.string_agg(c.oid::pg_catalog.regclass::text, ', ' ORDER BY c.oid::pg_catalog.regclass::text)
    INTO invalid_relations
  FROM pg_catalog.pg_class c
  WHERE c.oid IN ('audit.event'::pg_catalog.regclass, 'iam.entity_membership'::pg_catalog.regclass)
    AND (c.relrowsecurity IS DISTINCT FROM true OR c.relforcerowsecurity IS DISTINCT FROM true);
  IF invalid_relations IS NOT NULL THEN
    RAISE EXCEPTION 'RLS state was not restored after FK validation: %', invalid_relations
      USING ERRCODE = '55000';
  END IF;
END
$$;

ALTER TABLE iam.membership_role
  DROP CONSTRAINT membership_role_scope_check,
  ADD CONSTRAINT membership_role_supported_scope_check
    CHECK (scope IN ('GLOBAL', 'ASSIGNED', 'OWN'));
