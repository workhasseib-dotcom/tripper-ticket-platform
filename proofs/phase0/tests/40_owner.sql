-- Even the table owner cannot rewrite money history (trigger-level immutability).
\set ON_ERROR_STOP 1
SET ROLE tt_owner;
SET app.business_entity_id = 'aaaaaaaa-0000-0000-0000-000000000001';
DO $$ BEGIN
  UPDATE tt.payment_record SET amount_minor = 1;
  RAISE EXCEPTION 'FAIL  O1 owner update of payment_record succeeded';
EXCEPTION WHEN raise_exception THEN
  IF SQLERRM LIKE 'append-only%' THEN RAISE NOTICE 'PASS  O1 owner UPDATE of payment_record rejected by trigger';
  ELSE RAISE; END IF;
END $$;
DO $$ BEGIN
  DELETE FROM tt.financial_entry;
  RAISE EXCEPTION 'FAIL  O2 owner delete of ledger succeeded';
EXCEPTION WHEN raise_exception THEN
  IF SQLERRM LIKE 'append-only%' THEN RAISE NOTICE 'PASS  O2 owner DELETE of financial_entry rejected by trigger';
  ELSE RAISE; END IF;
END $$;
DO $$ BEGIN
  TRUNCATE tt.audit_event;
  RAISE EXCEPTION 'FAIL  O3 owner truncate succeeded';
EXCEPTION WHEN raise_exception THEN
  IF SQLERRM LIKE 'append-only%' THEN RAISE NOTICE 'PASS  O3 owner TRUNCATE of audit_event rejected by trigger';
  ELSE RAISE; END IF;
END $$;
DO $$ BEGIN
  UPDATE tt.booking SET sell_currency = 'JPY' WHERE id = 'a1000000-0000-0000-0000-000000000001';
  RAISE EXCEPTION 'FAIL  O4 owner changed booking sell currency';
EXCEPTION WHEN raise_exception THEN
  IF SQLERRM LIKE '%immutable%' THEN RAISE NOTICE 'PASS  O4 booking sell currency immutable even for the owner (trigger)';
  ELSE RAISE; END IF;
END $$;
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['finance_request','payment_record','financial_entry'] LOOP
    BEGIN
      EXECUTE format('TRUNCATE tt.%I CASCADE', t);
      RAISE EXCEPTION 'FAIL  O5 owner truncated %', t;
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM LIKE 'append-only table ' || t || ':%' THEN RAISE NOTICE 'PASS  O5 owner TRUNCATE of % rejected by its own trigger', t;
      ELSE RAISE; END IF;
    END;
  END LOOP;
END $$;
RESET ROLE;

-- O6 default privileges: a function created later by the owner is NOT executable by PUBLIC
SET ROLE tt_owner;
CREATE FUNCTION tt.o6_probe() RETURNS int LANGUAGE sql AS 'SELECT 1';
DO $$ BEGIN
  IF has_function_privilege('tt_reporting', 'tt.o6_probe()', 'EXECUTE') OR has_function_privilege('tt_app', 'tt.o6_probe()', 'EXECUTE') THEN
    RAISE EXCEPTION 'FAIL  O6 a new owner function is executable by PUBLIC'; END IF;
  RAISE NOTICE 'PASS  O6 functions created later by the owner are not PUBLIC-executable (global default privileges)';
END $$;
DROP FUNCTION tt.o6_probe();
RESET ROLE;
-- O7 audit time is server time even for a role with full INSERT (trigger layer, behind the column grant)
SET ROLE tt_owner;
SET app.business_entity_id = 'aaaaaaaa-0000-0000-0000-000000000001';
SET app.user_id = 'a0000000-0000-0000-0000-00000000f001';
INSERT INTO tt.audit_event (business_entity_id, actor_user_id, action, resource_type, occurred_at)
VALUES ('aaaaaaaa-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000f001', 'app.test.backdate', 'x', '2001-01-01');
DO $$ BEGIN
  IF (SELECT occurred_at FROM tt.audit_event WHERE action = 'app.test.backdate') < now() - interval '1 minute' THEN
    RAISE EXCEPTION 'FAIL  O7 audit event was backdated'; END IF;
  RAISE NOTICE 'PASS  O7 audit occurred_at is forced to server time (even with full INSERT)';
END $$;
RESET ROLE;
