-- Phase 0 gate proof schema: the smallest subset of the ERD needed to prove the
-- money-integrity and database-level security rules. NOT application code.
-- Run as a superuser; objects are owned by tt_owner (never a runtime role).
SET ROLE tt_owner;
CREATE SCHEMA tt AUTHORIZATION tt_owner;
SET search_path = tt;

-- ---------- helpers ----------------------------------------------------------
CREATE FUNCTION tt.current_entity() RETURNS uuid LANGUAGE sql STABLE AS
$$ SELECT nullif(current_setting('app.business_entity_id', true), '')::uuid $$;
CREATE FUNCTION tt.current_user_id() RETURNS uuid LANGUAGE sql STABLE AS
$$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;

CREATE FUNCTION tt.reject_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'append-only table %: % is not allowed', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'P0001';
END $$;

-- ---------- global tables ----------------------------------------------------
CREATE TABLE tt.business_entity (
  id uuid PRIMARY KEY, code text UNIQUE NOT NULL,
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','SUSPENDED')));
CREATE TABLE tt.app_user (
  id uuid PRIMARY KEY, email text UNIQUE NOT NULL,
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('INVITED','ACTIVE','DISABLED','LOCKED')));

-- ---------- dual-policy tables (ERD §0.2) -------------------------------------
CREATE TABLE tt.membership (
  id uuid PRIMARY KEY, business_entity_id uuid NOT NULL REFERENCES tt.business_entity,
  user_id uuid NOT NULL REFERENCES tt.app_user,
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('INVITED','ACTIVE','SUSPENDED','REVOKED')),
  UNIQUE (user_id, business_entity_id), UNIQUE (id, business_entity_id));
CREATE TABLE tt.session (
  id uuid PRIMARY KEY, token_hash text UNIQUE NOT NULL,
  user_id uuid NOT NULL REFERENCES tt.app_user,
  business_entity_id uuid NOT NULL REFERENCES tt.business_entity,
  expires_at timestamptz NOT NULL, revoked_at timestamptz);

-- ---------- tenant tables ------------------------------------------------------
CREATE TABLE tt.booking (
  id uuid PRIMARY KEY, business_entity_id uuid NOT NULL REFERENCES tt.business_entity,
  sell_currency char(3) NOT NULL,
  collected_amount_minor bigint NOT NULL DEFAULT 0 CHECK (collected_amount_minor >= 0),
  -- stand-in for the derived FINANCE-MODEL §6 "collected amount" (full model is Batch 1+)
  UNIQUE (id, business_entity_id));

CREATE TABLE tt.finance_request (
  id uuid PRIMARY KEY, business_entity_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('refund','reversal','payout','adjustment')),
  booking_id uuid NOT NULL,
  target_payment_id uuid,                -- for kind='reversal' of a payment_record
  amount_minor bigint CHECK (amount_minor > 0),
  amount_currency char(3),
  reason text NOT NULL,
  idempotency_key text NOT NULL,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED','CANCELLED')),
  requested_by uuid NOT NULL, decided_by uuid, decided_at timestamptz,
  UNIQUE (business_entity_id, idempotency_key), UNIQUE (id, business_entity_id),
  FOREIGN KEY (booking_id, business_entity_id) REFERENCES tt.booking (id, business_entity_id),
  CHECK (kind <> 'refund' OR (amount_minor IS NOT NULL AND amount_currency IS NOT NULL)),
  CHECK (kind <> 'reversal' OR target_payment_id IS NOT NULL));

-- payment_record: THE authority for customer cash (FINANCE-MODEL §5).
CREATE TABLE tt.payment_record (
  id uuid PRIMARY KEY, business_entity_id uuid NOT NULL,
  booking_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('customer_payment','customer_refund')),
  direction text NOT NULL CHECK (direction IN ('in','out')),
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  amount_currency char(3) NOT NULL,
  reverses_payment_id uuid UNIQUE,       -- a reversal row; at most one per original
  finance_request_id uuid,
  recorded_by uuid NOT NULL, approved_by uuid,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (id, business_entity_id),
  FOREIGN KEY (booking_id, business_entity_id) REFERENCES tt.booking (id, business_entity_id),
  FOREIGN KEY (reverses_payment_id, business_entity_id) REFERENCES tt.payment_record (id, business_entity_id),
  FOREIGN KEY (finance_request_id, business_entity_id) REFERENCES tt.finance_request (id, business_entity_id),
  -- originals: payment = in, refund = out; reversals: opposite direction of the original
  CHECK (reverses_payment_id IS NOT NULL
         OR (kind = 'customer_payment' AND direction = 'in')
         OR (kind = 'customer_refund'  AND direction = 'out')),
  CHECK (reverses_payment_id IS NULL
         OR (kind = 'customer_payment' AND direction = 'out')
         OR (kind = 'customer_refund'  AND direction = 'in')));

CREATE TABLE tt.financial_entry (
  id uuid PRIMARY KEY, business_entity_id uuid NOT NULL,
  booking_id uuid NOT NULL,
  entry_type text NOT NULL CHECK (entry_type IN
    ('refund','settlement','supplier_cost','supplier_payable','partner_payable','affiliate_payable','adjustment')),
  amount_minor bigint NOT NULL CHECK (amount_minor > 0),
  amount_currency char(3) NOT NULL,
  direction text NOT NULL CHECK (direction IN ('debit','credit')),
  payment_record_id uuid,
  reversal_of uuid UNIQUE,
  finance_request_id uuid,
  posted_by uuid NOT NULL, approved_by uuid,
  UNIQUE (id, business_entity_id),
  FOREIGN KEY (booking_id, business_entity_id) REFERENCES tt.booking (id, business_entity_id),
  FOREIGN KEY (payment_record_id, business_entity_id) REFERENCES tt.payment_record (id, business_entity_id),
  FOREIGN KEY (reversal_of, business_entity_id) REFERENCES tt.financial_entry (id, business_entity_id),
  CHECK ((entry_type = 'refund') = (payment_record_id IS NOT NULL)));

CREATE TABLE tt.audit_event (
  id bigserial PRIMARY KEY, business_entity_id uuid,
  actor_user_id uuid, action text NOT NULL, resource_type text NOT NULL,
  resource_id uuid, occurred_at timestamptz NOT NULL DEFAULT clock_timestamp());

-- ---------- invariants: payment_record -------------------------------------------
CREATE FUNCTION tt.payment_record_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE orig tt.payment_record; req tt.finance_request; bk tt.booking;
        net bigint; refundable bigint;
BEGIN
  SELECT * INTO bk FROM tt.booking WHERE id = NEW.booking_id FOR UPDATE;   -- lock order: booking first
  IF NEW.amount_currency <> bk.sell_currency THEN
    RAISE EXCEPTION 'payment currency % must equal booking sell currency %', NEW.amount_currency, bk.sell_currency; END IF;

  IF NEW.reverses_payment_id IS NOT NULL THEN
    SELECT * INTO orig FROM tt.payment_record WHERE id = NEW.reverses_payment_id;  -- serialized by booking lock + UNIQUE(reverses_payment_id)
    IF orig.reverses_payment_id IS NOT NULL THEN
      RAISE EXCEPTION 'a reversal can never be reversed'; END IF;
    IF (orig.booking_id, orig.kind, orig.amount_minor, orig.amount_currency)
       IS DISTINCT FROM (NEW.booking_id, NEW.kind, NEW.amount_minor, NEW.amount_currency) THEN
      RAISE EXCEPTION 'a reversal must copy booking, kind, full amount and currency of the original'; END IF;
  END IF;

  -- actor binding: the session user is the recorder of a receipt, and the approver of anything else
  IF NEW.kind = 'customer_payment' AND NEW.reverses_payment_id IS NULL THEN
    IF NEW.recorded_by IS DISTINCT FROM tt.current_user_id() THEN
      RAISE EXCEPTION 'recorded_by must be the session user'; END IF;
  ELSIF NEW.approved_by IS DISTINCT FROM tt.current_user_id() THEN
    RAISE EXCEPTION 'approved_by must be the session user'; END IF;

  -- everything except an original customer_payment must come from an APPROVED four-eyes request
  IF NOT (NEW.kind = 'customer_payment' AND NEW.reverses_payment_id IS NULL) THEN
    SELECT * INTO req FROM tt.finance_request WHERE id = NEW.finance_request_id;
    IF req.id IS NULL OR req.status <> 'APPROVED' THEN
      RAISE EXCEPTION 'refunds and reversals require an APPROVED finance_request'; END IF;
    IF req.decided_by IS NULL OR req.decided_by = req.requested_by
       OR NEW.approved_by IS DISTINCT FROM req.decided_by OR NEW.recorded_by IS DISTINCT FROM req.requested_by THEN
      RAISE EXCEPTION 'four-eyes violated: approver must differ from requester and match the request'; END IF;
    IF req.booking_id <> NEW.booking_id THEN
      RAISE EXCEPTION 'request is for a different booking'; END IF;
    IF NEW.reverses_payment_id IS NULL AND
       (req.kind <> 'refund' OR req.amount_minor <> NEW.amount_minor OR req.amount_currency <> NEW.amount_currency) THEN
      RAISE EXCEPTION 'refund must match its refund request exactly'; END IF;
    IF NEW.reverses_payment_id IS NOT NULL AND
       (req.kind <> 'reversal' OR req.target_payment_id <> NEW.reverses_payment_id) THEN
      RAISE EXCEPTION 'reversal must match its reversal request'; END IF;
    IF EXISTS (SELECT 1 FROM tt.payment_record WHERE finance_request_id = NEW.finance_request_id) THEN
      RAISE EXCEPTION 'finance_request already executed (idempotency)'; END IF;
  END IF;

  -- refund cap: a new original refund ≤ refundable excess (net received − collected amount)
  IF NEW.kind = 'customer_refund' AND NEW.reverses_payment_id IS NULL THEN
    SELECT coalesce(sum(CASE direction WHEN 'in' THEN amount_minor ELSE -amount_minor END), 0)
      INTO net FROM tt.payment_record WHERE booking_id = NEW.booking_id;
    refundable := net - bk.collected_amount_minor;
    IF NEW.amount_minor > refundable THEN
      RAISE EXCEPTION 'refund % exceeds refundable excess %', NEW.amount_minor, greatest(refundable, 0); END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER payment_record_guard BEFORE INSERT ON tt.payment_record
  FOR EACH ROW EXECUTE FUNCTION tt.payment_record_guard();

-- derived ledger rows: every refund payment_record (original or reversal) produces exactly
-- one financial_entry in the SAME transaction; nothing else may create or reverse them.
CREATE FUNCTION tt.payment_record_derive_ledger() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE orig_entry uuid;
BEGIN
  IF NEW.kind = 'customer_refund' AND NEW.reverses_payment_id IS NULL THEN
    INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor,
      amount_currency, direction, payment_record_id, finance_request_id, posted_by, approved_by)
    VALUES (gen_random_uuid(), NEW.business_entity_id, NEW.booking_id, 'refund', NEW.amount_minor,
      NEW.amount_currency, 'debit', NEW.id, NEW.finance_request_id, NEW.recorded_by, NEW.approved_by);
  ELSIF NEW.kind = 'customer_refund' THEN
    SELECT id INTO orig_entry FROM tt.financial_entry
      WHERE payment_record_id = NEW.reverses_payment_id AND reversal_of IS NULL;
    INSERT INTO tt.financial_entry (id, business_entity_id, booking_id, entry_type, amount_minor,
      amount_currency, direction, payment_record_id, reversal_of, finance_request_id, posted_by, approved_by)
    VALUES (gen_random_uuid(), NEW.business_entity_id, NEW.booking_id, 'refund', NEW.amount_minor,
      NEW.amount_currency, 'credit', NEW.id, orig_entry, NEW.finance_request_id, NEW.recorded_by, NEW.approved_by);
  END IF;
  INSERT INTO tt.audit_event (business_entity_id, actor_user_id, action, resource_type, resource_id)
  VALUES (NEW.business_entity_id, NEW.recorded_by,
          CASE WHEN NEW.reverses_payment_id IS NULL THEN 'payment_record.create' ELSE 'payment_record.reverse' END,
          'payment_record', NEW.id);
  RETURN NULL;
END $$;
CREATE TRIGGER payment_record_derive_ledger AFTER INSERT ON tt.payment_record
  FOR EACH ROW EXECUTE FUNCTION tt.payment_record_derive_ledger();

-- ---------- invariants: financial_entry ---------------------------------------------
CREATE FUNCTION tt.financial_entry_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE orig tt.financial_entry; req tt.finance_request;
BEGIN
  IF NEW.entry_type = 'refund' AND pg_trigger_depth() < 2 THEN
    RAISE EXCEPTION 'refund ledger rows are derived from payment_record only (no direct insert or reversal)'; END IF;
  IF NEW.payment_record_id IS NOT NULL AND NEW.entry_type <> 'refund' THEN
    RAISE EXCEPTION 'only refund entries may reference a payment_record'; END IF;
  IF NEW.reversal_of IS NOT NULL THEN
    SELECT * INTO orig FROM tt.financial_entry WHERE id = NEW.reversal_of;  -- UNIQUE(reversal_of) prevents double reversal
    IF orig.reversal_of IS NOT NULL THEN RAISE EXCEPTION 'a reversal can never be reversed'; END IF;
    IF (orig.entry_type, orig.amount_minor, orig.amount_currency, orig.booking_id)
       IS DISTINCT FROM (NEW.entry_type, NEW.amount_minor, NEW.amount_currency, NEW.booking_id)
       OR orig.direction = NEW.direction THEN
      RAISE EXCEPTION 'reversal must copy the full original with the opposite direction'; END IF;
  END IF;
  IF NEW.entry_type IN ('settlement','adjustment') OR (NEW.reversal_of IS NOT NULL AND NEW.entry_type <> 'refund') THEN
    SELECT * INTO req FROM tt.finance_request WHERE id = NEW.finance_request_id;
    IF req.id IS NULL OR req.status <> 'APPROVED'
       OR NEW.approved_by IS NULL OR NEW.approved_by = NEW.posted_by
       OR NEW.approved_by IS DISTINCT FROM req.decided_by OR NEW.posted_by IS DISTINCT FROM req.requested_by
       OR NEW.approved_by IS DISTINCT FROM tt.current_user_id()
       OR req.booking_id <> NEW.booking_id
       OR req.kind <> (CASE WHEN NEW.reversal_of IS NOT NULL THEN 'reversal'
                            WHEN NEW.entry_type = 'settlement' THEN 'payout' ELSE 'adjustment' END) THEN
      RAISE EXCEPTION 'manual ledger rows require a matching APPROVED four-eyes finance_request'; END IF;
    IF EXISTS (SELECT 1 FROM tt.financial_entry WHERE finance_request_id = NEW.finance_request_id) THEN
      RAISE EXCEPTION 'finance_request already executed (idempotency)'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER financial_entry_guard BEFORE INSERT ON tt.financial_entry
  FOR EACH ROW EXECUTE FUNCTION tt.financial_entry_guard();

CREATE TRIGGER payment_record_immutable BEFORE UPDATE OR DELETE ON tt.payment_record
  FOR EACH ROW EXECUTE FUNCTION tt.reject_mutation();
CREATE TRIGGER financial_entry_immutable BEFORE UPDATE OR DELETE ON tt.financial_entry
  FOR EACH ROW EXECUTE FUNCTION tt.reject_mutation();
CREATE TRIGGER audit_event_immutable BEFORE UPDATE OR DELETE ON tt.audit_event
  FOR EACH ROW EXECUTE FUNCTION tt.reject_mutation();

-- finance_request: only PENDING rows change, and only their decision columns
CREATE FUNCTION tt.finance_request_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'finance_request cannot be deleted'; END IF;
  IF OLD.status <> 'PENDING' THEN RAISE EXCEPTION 'finance_request % is already decided', OLD.id; END IF;
  IF (NEW.kind, NEW.booking_id, NEW.target_payment_id, NEW.amount_minor, NEW.amount_currency,
      NEW.requested_by, NEW.idempotency_key, NEW.business_entity_id)
     IS DISTINCT FROM (OLD.kind, OLD.booking_id, OLD.target_payment_id, OLD.amount_minor, OLD.amount_currency,
      OLD.requested_by, OLD.idempotency_key, OLD.business_entity_id) THEN
    RAISE EXCEPTION 'finance_request content is immutable'; END IF;
  IF NEW.status <> OLD.status AND NEW.decided_by IS DISTINCT FROM tt.current_user_id() THEN
    RAISE EXCEPTION 'decided_by must be the session user'; END IF;
  IF NEW.status = 'APPROVED' AND (NEW.decided_by IS NULL OR NEW.decided_by = OLD.requested_by) THEN
    RAISE EXCEPTION 'four-eyes: approver must differ from requester'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER finance_request_guard BEFORE UPDATE OR DELETE ON tt.finance_request
  FOR EACH ROW EXECUTE FUNCTION tt.finance_request_guard();

-- ---------- deterministic reconciliation -------------------------------------------
-- Must return zero rows at all times: ledger refund rows == payment refund rows.
CREATE VIEW tt.v_refund_reconciliation WITH (security_invoker = true) AS
WITH p AS (
  SELECT booking_id,
         sum(CASE WHEN kind='customer_refund' AND direction='out' THEN amount_minor
                  WHEN kind='customer_refund' AND direction='in'  THEN -amount_minor ELSE 0 END) AS refunded,
         count(*) FILTER (WHERE kind='customer_refund') AS n
  FROM tt.payment_record GROUP BY booking_id),
l AS (
  SELECT booking_id,
         sum(CASE direction WHEN 'debit' THEN amount_minor ELSE -amount_minor END) AS refunded,
         count(*) AS n
  FROM tt.financial_entry WHERE entry_type = 'refund' GROUP BY booking_id)
SELECT coalesce(p.booking_id, l.booking_id) AS booking_id, p.refunded AS payment_refunded,
       l.refunded AS ledger_refunded, p.n AS payment_rows, l.n AS ledger_rows
FROM p FULL JOIN l USING (booking_id)
WHERE coalesce(p.refunded,0) <> coalesce(l.refunded,0) OR coalesce(p.n,0) <> coalesce(l.n,0);

-- customer cash position per booking (supplier payouts can never appear here)
CREATE VIEW tt.v_booking_cash WITH (security_invoker = true) AS
SELECT b.id AS booking_id, b.business_entity_id,
  coalesce(sum(CASE WHEN p.kind='customer_payment' THEN (CASE p.direction WHEN 'in' THEN p.amount_minor ELSE -p.amount_minor END) END),0) AS received,
  coalesce(sum(CASE WHEN p.kind='customer_refund'  THEN (CASE p.direction WHEN 'out' THEN p.amount_minor ELSE -p.amount_minor END) END),0) AS refunded,
  coalesce(sum(CASE p.direction WHEN 'in' THEN p.amount_minor ELSE -p.amount_minor END),0) AS net_received
FROM tt.booking b LEFT JOIN tt.payment_record p ON p.booking_id = b.id
GROUP BY b.id, b.business_entity_id;

-- ---------- application operations (SECURITY INVOKER: RLS applies) --------------------
CREATE FUNCTION tt.record_customer_payment(p_booking uuid, p_amount bigint, p_currency char(3))
RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE pid uuid := gen_random_uuid();
BEGIN
  INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor,
    amount_currency, recorded_by)
  VALUES (pid, tt.current_entity(), p_booking, 'customer_payment', 'in', p_amount, p_currency, tt.current_user_id());
  RETURN pid;
END $$;

CREATE FUNCTION tt.request(p_kind text, p_booking uuid, p_target uuid, p_amount bigint,
                           p_currency char(3), p_reason text, p_key text)
RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE rid uuid;
BEGIN
  INSERT INTO tt.finance_request (id, business_entity_id, kind, booking_id, target_payment_id,
    amount_minor, amount_currency, reason, idempotency_key, requested_by)
  VALUES (gen_random_uuid(), tt.current_entity(), p_kind, p_booking, p_target, p_amount, p_currency,
    p_reason, p_key, tt.current_user_id())
  ON CONFLICT (business_entity_id, idempotency_key) DO NOTHING
  RETURNING id INTO rid;
  IF rid IS NULL THEN  -- idempotent replay returns the existing request
    SELECT id INTO rid FROM tt.finance_request
      WHERE business_entity_id = tt.current_entity() AND idempotency_key = p_key;
  END IF;
  RETURN rid;
END $$;

-- Approve + execute atomically. Approver identity comes from the session, never a parameter.
CREATE FUNCTION tt.approve_and_execute(p_request uuid) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE req tt.finance_request; orig tt.payment_record; pid uuid := gen_random_uuid();
BEGIN
  SELECT * INTO req FROM tt.finance_request WHERE id = p_request;
  IF req.id IS NULL THEN RAISE EXCEPTION 'finance_request not found'; END IF;
  PERFORM 1 FROM tt.booking WHERE id = req.booking_id FOR UPDATE;          -- lock order 1: booking
  SELECT * INTO req FROM tt.finance_request WHERE id = p_request FOR UPDATE; -- lock order 2: request
  IF req.status <> 'PENDING' THEN RAISE EXCEPTION 'finance_request % is already %', req.id, req.status; END IF;
  UPDATE tt.finance_request SET status = 'APPROVED', decided_by = tt.current_user_id(),
         decided_at = clock_timestamp() WHERE id = p_request;
  IF req.kind = 'refund' THEN
    INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor,
      amount_currency, finance_request_id, recorded_by, approved_by)
    VALUES (pid, req.business_entity_id, req.booking_id, 'customer_refund', 'out', req.amount_minor,
      req.amount_currency, req.id, req.requested_by, tt.current_user_id());
  ELSIF req.kind = 'reversal' THEN
    SELECT * INTO orig FROM tt.payment_record WHERE id = req.target_payment_id;
    IF orig.id IS NULL THEN RAISE EXCEPTION 'reversal target not found'; END IF;
    INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor,
      amount_currency, reverses_payment_id, finance_request_id, recorded_by, approved_by)
    VALUES (pid, req.business_entity_id, orig.booking_id, orig.kind,
      CASE orig.direction WHEN 'in' THEN 'out' ELSE 'in' END, orig.amount_minor, orig.amount_currency,
      orig.id, req.id, req.requested_by, tt.current_user_id());
  ELSE
    RAISE EXCEPTION 'kind % is not executable in this proof', req.kind;
  END IF;
  RETURN pid;
END $$;

-- ---------- pre-entity session resolution (ERD §0.2) ----------------------------------
CREATE FUNCTION tt.resolve_session(p_token_hash text)
RETURNS TABLE (user_id uuid, business_entity_id uuid, expires_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, tt AS $$
  SELECT s.user_id, s.business_entity_id, s.expires_at
  FROM tt.session s
  JOIN tt.app_user u ON u.id = s.user_id AND u.status = 'ACTIVE'
  JOIN tt.membership m ON m.user_id = s.user_id AND m.business_entity_id = s.business_entity_id AND m.status = 'ACTIVE'
  JOIN tt.business_entity e ON e.id = s.business_entity_id AND e.status = 'ACTIVE'
  WHERE s.token_hash = p_token_hash AND s.revoked_at IS NULL AND s.expires_at > now()
$$;

-- ---------- row-level security ----------------------------------------------------------
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['booking','finance_request','payment_record','financial_entry'] LOOP
    EXECUTE format('ALTER TABLE tt.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE tt.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format($p$CREATE POLICY tenant ON tt.%I USING (business_entity_id = tt.current_entity())
                     WITH CHECK (business_entity_id = tt.current_entity())$p$, t);
  END LOOP;
END $$;
ALTER TABLE tt.audit_event ENABLE ROW LEVEL SECURITY; ALTER TABLE tt.audit_event FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_read ON tt.audit_event FOR SELECT USING (business_entity_id = tt.current_entity());
CREATE POLICY tenant_insert ON tt.audit_event FOR INSERT WITH CHECK (business_entity_id = tt.current_entity());

ALTER TABLE tt.membership ENABLE ROW LEVEL SECURITY; ALTER TABLE tt.membership FORCE ROW LEVEL SECURITY;
ALTER TABLE tt.session ENABLE ROW LEVEL SECURITY; ALTER TABLE tt.session FORCE ROW LEVEL SECURITY;
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['membership','session'] LOOP
    EXECUTE format($p$CREATE POLICY read_own_or_entity ON tt.%I FOR SELECT
      USING (user_id = tt.current_user_id() OR business_entity_id = tt.current_entity())$p$, t);
    EXECUTE format($p$CREATE POLICY write_entity_ins ON tt.%I FOR INSERT
      WITH CHECK (business_entity_id = tt.current_entity())$p$, t);
    EXECUTE format($p$CREATE POLICY write_entity_upd ON tt.%I FOR UPDATE
      USING (business_entity_id = tt.current_entity()) WITH CHECK (business_entity_id = tt.current_entity())$p$, t);
    EXECUTE format($p$CREATE POLICY write_entity_del ON tt.%I FOR DELETE
      USING (business_entity_id = tt.current_entity())$p$, t);
  END LOOP;
END $$;

-- ---------- privileges (least privilege) ------------------------------------------------
REVOKE ALL ON SCHEMA tt FROM PUBLIC;
-- PostgreSQL grants EXECUTE on new functions to PUBLIC by default: revoke, then grant explicitly
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA tt FROM PUBLIC;
ALTER DEFAULT PRIVILEGES FOR ROLE tt_owner IN SCHEMA tt REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
GRANT USAGE ON SCHEMA tt TO tt_app, tt_worker, tt_reporting;
GRANT SELECT ON tt.business_entity, tt.app_user TO tt_app, tt_worker;
GRANT SELECT, INSERT, UPDATE ON tt.booking, tt.membership, tt.session TO tt_app;
GRANT SELECT, INSERT, UPDATE ON tt.finance_request TO tt_app;      -- no DELETE
GRANT SELECT, INSERT ON tt.payment_record, tt.financial_entry, tt.audit_event TO tt_app;  -- append-only
GRANT USAGE ON SEQUENCE tt.audit_event_id_seq TO tt_app;
GRANT SELECT ON tt.v_refund_reconciliation, tt.v_booking_cash TO tt_app, tt_worker;
GRANT SELECT ON tt.booking, tt.payment_record, tt.financial_entry, tt.finance_request TO tt_worker;
REVOKE ALL ON FUNCTION tt.resolve_session(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION tt.resolve_session(text) TO tt_app;
GRANT EXECUTE ON FUNCTION tt.record_customer_payment(uuid,bigint,char), tt.request(text,uuid,uuid,bigint,char,text,text),
  tt.approve_and_execute(uuid), tt.current_entity(), tt.current_user_id() TO tt_app;
GRANT EXECUTE ON FUNCTION tt.current_entity(), tt.current_user_id() TO tt_worker;
RESET ROLE;

-- pre-entity lookup runs as tt_definer (BYPASSRLS) with the narrowest possible grants
GRANT USAGE ON SCHEMA tt TO tt_definer;
GRANT SELECT (id, token_hash, user_id, business_entity_id, expires_at, revoked_at) ON tt.session TO tt_definer;
GRANT SELECT (id, status) ON tt.app_user TO tt_definer;
GRANT SELECT (user_id, business_entity_id, status) ON tt.membership TO tt_definer;
GRANT SELECT (id, status) ON tt.business_entity TO tt_definer;
ALTER FUNCTION tt.resolve_session(text) OWNER TO tt_definer;

