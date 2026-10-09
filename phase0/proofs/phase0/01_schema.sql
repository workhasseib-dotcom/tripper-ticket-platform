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
  id uuid PRIMARY KEY, email text UNIQUE NOT NULL CHECK (email = lower(email)),  -- stored normalised
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('INVITED','ACTIVE','DISABLED','LOCKED')));

-- ---------- dual-policy tables (ERD §0.2) -------------------------------------
CREATE TABLE tt.user_credential (user_id uuid PRIMARY KEY REFERENCES tt.app_user, password_hash text NOT NULL);
CREATE TABLE tt.user_mfa (user_id uuid PRIMARY KEY REFERENCES tt.app_user, totp_secret_enc bytea NOT NULL,
  enrolled_at timestamptz NOT NULL);
CREATE TABLE tt.membership (
  id uuid PRIMARY KEY, business_entity_id uuid NOT NULL REFERENCES tt.business_entity,
  user_id uuid NOT NULL REFERENCES tt.app_user,
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('INVITED','ACTIVE','SUSPENDED','REVOKED')),
  is_privileged boolean NOT NULL DEFAULT false,  -- proof stand-in for "holds a privileged permission" (RBAC §5)
  UNIQUE (user_id, business_entity_id), UNIQUE (id, business_entity_id));
CREATE TABLE tt.session (
  id uuid PRIMARY KEY, token_hash text UNIQUE NOT NULL,
  user_id uuid NOT NULL REFERENCES tt.app_user,
  business_entity_id uuid NOT NULL REFERENCES tt.business_entity,
  expires_at timestamptz NOT NULL, revoked_at timestamptz,
  mfa_verified_at timestamptz, reauth_at timestamptz);   -- written only by definer functions

-- ---------- tenant tables ------------------------------------------------------
CREATE TABLE tt.booking (
  id uuid PRIMARY KEY, business_entity_id uuid NOT NULL REFERENCES tt.business_entity,
  sell_currency char(3) NOT NULL CHECK (sell_currency ~ '^[A-Z]{3}$'),   -- ISO 4217 upper-case
  collected_amount_minor bigint NOT NULL DEFAULT 0 CHECK (collected_amount_minor BETWEEN 0 AND 1000000000000000),
  cash_seq bigint NOT NULL DEFAULT 0,    -- bumped by every cash write: serializes them at ANY isolation level
  -- stand-in for the derived FINANCE-MODEL §6 "collected amount" (full model is Batch 1+)
  UNIQUE (id, business_entity_id));

CREATE TABLE tt.finance_request (
  id uuid PRIMARY KEY, business_entity_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('refund','reversal','payout','adjustment')),
  booking_id uuid NOT NULL,
  target_payment_id uuid,                -- kind='reversal' of a payment_record
  target_entry_id uuid,                  -- kind='reversal' of a non-refund financial_entry
  amount_minor bigint CHECK (amount_minor > 0 AND amount_minor <= 1000000000000000),
  amount_currency char(3) CHECK (amount_currency ~ '^[A-Z]{3}$'),
  reason text NOT NULL,
  idempotency_key text NOT NULL,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED','CANCELLED')),
  requested_by uuid NOT NULL REFERENCES tt.app_user, decided_by uuid REFERENCES tt.app_user,
  decided_at timestamptz, executed_at timestamptz,
  UNIQUE (business_entity_id, idempotency_key), UNIQUE (id, business_entity_id),
  FOREIGN KEY (booking_id, business_entity_id) REFERENCES tt.booking (id, business_entity_id),
  CHECK (kind = 'reversal' OR (amount_minor IS NOT NULL AND amount_currency IS NOT NULL
                                AND target_payment_id IS NULL AND target_entry_id IS NULL)),
  CHECK (kind <> 'reversal' OR (num_nonnulls(target_payment_id, target_entry_id) = 1
                                AND amount_minor IS NULL AND amount_currency IS NULL)),
  CHECK (executed_at IS NULL OR status = 'APPROVED'));
-- targets must belong to the same entity (added after the target tables exist, below)

-- payment_record: THE authority for customer cash (FINANCE-MODEL §5).
CREATE TABLE tt.payment_record (
  id uuid PRIMARY KEY, business_entity_id uuid NOT NULL,
  booking_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('customer_payment','customer_refund')),
  direction text NOT NULL CHECK (direction IN ('in','out')),
  amount_minor bigint NOT NULL CHECK (amount_minor > 0 AND amount_minor <= 1000000000000000),
  amount_currency char(3) NOT NULL CHECK (amount_currency ~ '^[A-Z]{3}$'),
  reverses_payment_id uuid UNIQUE,       -- a reversal row; at most one per original
  finance_request_id uuid,
  recorded_by uuid NOT NULL REFERENCES tt.app_user, approved_by uuid REFERENCES tt.app_user,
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
         OR (kind = 'customer_refund'  AND direction = 'in')),
  -- an original receipt never cites a request; everything else always does
  CONSTRAINT payment_record_request_citation
    CHECK ((kind = 'customer_payment' AND reverses_payment_id IS NULL) = (finance_request_id IS NULL)),
  -- an approver is named exactly when an approved request is cited (no decorative "approvers")
  CONSTRAINT payment_record_approver_iff_request CHECK ((finance_request_id IS NULL) = (approved_by IS NULL)));

CREATE TABLE tt.financial_entry (
  id uuid PRIMARY KEY, business_entity_id uuid NOT NULL,
  booking_id uuid NOT NULL,
  entry_type text NOT NULL CHECK (entry_type IN
    ('refund','settlement','supplier_cost','supplier_payable','partner_payable','affiliate_payable','adjustment')),
  amount_minor bigint NOT NULL CHECK (amount_minor > 0 AND amount_minor <= 1000000000000000),
  amount_currency char(3) NOT NULL CHECK (amount_currency ~ '^[A-Z]{3}$'),
  direction text NOT NULL CHECK (direction IN ('debit','credit')),
  payment_record_id uuid,
  reversal_of uuid UNIQUE,
  finance_request_id uuid,
  posted_by uuid NOT NULL REFERENCES tt.app_user, approved_by uuid REFERENCES tt.app_user,
  UNIQUE (id, business_entity_id),
  FOREIGN KEY (booking_id, business_entity_id) REFERENCES tt.booking (id, business_entity_id),
  FOREIGN KEY (payment_record_id, business_entity_id) REFERENCES tt.payment_record (id, business_entity_id),
  FOREIGN KEY (reversal_of, business_entity_id) REFERENCES tt.financial_entry (id, business_entity_id),
  CHECK ((entry_type = 'refund') = (payment_record_id IS NOT NULL)),
  CONSTRAINT financial_entry_approver_iff_request CHECK ((finance_request_id IS NULL) = (approved_by IS NULL)));

CREATE TABLE tt.audit_event (
  id bigserial PRIMARY KEY, business_entity_id uuid,
  actor_user_id uuid, action text NOT NULL, resource_type text NOT NULL,
  resource_id uuid, occurred_at timestamptz NOT NULL DEFAULT clock_timestamp());

CREATE FUNCTION tt.booking_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (NEW.id, NEW.business_entity_id, NEW.sell_currency) IS DISTINCT FROM (OLD.id, OLD.business_entity_id, OLD.sell_currency) THEN
    RAISE EXCEPTION 'booking identity and sell currency are immutable'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER booking_guard BEFORE UPDATE ON tt.booking FOR EACH ROW EXECUTE FUNCTION tt.booking_guard();

-- ---------- execution + actor helpers ----------------------------------------------
-- Atomically claim an APPROVED request for execution. Concurrent claimers block on the row;
-- under READ COMMITTED the loser re-checks and finds executed_at set, under REPEATABLE READ /
-- SERIALIZABLE the loser gets a serialization failure. Either way: at most one execution.
CREATE FUNCTION tt.claim_request(p_id uuid, p_kind text, p_target_payment uuid, p_target_entry uuid)
RETURNS tt.finance_request LANGUAGE plpgsql AS $$
DECLARE r tt.finance_request;
BEGIN
  -- the claim must match the request's kind and target exactly
  UPDATE tt.finance_request SET executed_at = clock_timestamp()
   WHERE id = p_id AND status = 'APPROVED' AND executed_at IS NULL
     AND kind = p_kind
     AND target_payment_id IS NOT DISTINCT FROM p_target_payment
     AND target_entry_id IS NOT DISTINCT FROM p_target_entry
  RETURNING * INTO r;
  IF r.id IS NULL THEN RAISE EXCEPTION 'finance_request % is not approved or already executed', p_id; END IF;
  RETURN r;
END $$;
CREATE FUNCTION tt.is_active_member(p_user uuid, p_entity uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM tt.membership m JOIN tt.app_user u ON u.id = m.user_id
                 JOIN tt.business_entity e ON e.id = m.business_entity_id
                 WHERE m.user_id = p_user AND m.business_entity_id = p_entity
                   AND m.status = 'ACTIVE' AND u.status = 'ACTIVE' AND e.status = 'ACTIVE')
$$;
-- Serialize all cash writes on a booking at any isolation level (a real row write, not just a lock).
CREATE FUNCTION tt.touch_booking(p_booking uuid) RETURNS tt.booking LANGUAGE plpgsql AS $$
DECLARE b tt.booking;
BEGIN
  UPDATE tt.booking SET cash_seq = cash_seq + 1 WHERE id = p_booking RETURNING * INTO b;
  IF b.id IS NULL THEN RAISE EXCEPTION 'booking % not found', p_booking; END IF;
  RETURN b;
END $$;

-- ---------- invariants: payment_record -------------------------------------------
CREATE FUNCTION tt.payment_record_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE orig tt.payment_record; req tt.finance_request; bk tt.booking;
        net bigint; refundable bigint;
BEGIN
  NEW.created_at := clock_timestamp();   -- server time, never caller-supplied
  IF NEW.kind NOT IN ('customer_payment','customer_refund') THEN
    RAISE EXCEPTION 'payment_record kind must be customer cash (supplier payouts are ledger settlements)'; END IF;
  IF NEW.kind = 'customer_payment' AND NEW.reverses_payment_id IS NULL AND NEW.finance_request_id IS NOT NULL THEN
    RAISE EXCEPTION 'receipts never cite a finance_request'; END IF;
  bk := tt.touch_booking(NEW.booking_id);   -- lock order: booking first; serializes at any isolation level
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
    IF NOT tt.is_active_member(NEW.recorded_by, NEW.business_entity_id) THEN
      RAISE EXCEPTION 'recorder is not an active member of this business entity'; END IF;
  ELSIF NEW.approved_by IS DISTINCT FROM tt.current_user_id() THEN
    RAISE EXCEPTION 'approved_by must be the session user'; END IF;

  -- everything except an original customer_payment must come from an APPROVED four-eyes request
  IF NOT (NEW.kind = 'customer_payment' AND NEW.reverses_payment_id IS NULL) THEN
    SELECT * INTO req FROM tt.finance_request WHERE id = NEW.finance_request_id;
    IF req.id IS NULL OR req.status <> 'APPROVED' THEN
      RAISE EXCEPTION 'refunds and reversals require an APPROVED finance_request'; END IF;
    IF NOT tt.is_active_member(req.decided_by, NEW.business_entity_id)
       OR NOT tt.is_active_member(req.requested_by, NEW.business_entity_id) THEN
      RAISE EXCEPTION 'approver and requester must be active members of this business entity'; END IF;
    IF req.decided_by IS NULL OR req.decided_by = req.requested_by
       OR NEW.approved_by IS DISTINCT FROM req.decided_by OR NEW.recorded_by IS DISTINCT FROM req.requested_by THEN
      RAISE EXCEPTION 'four-eyes violated: approver must differ from requester and match the request'; END IF;
    IF req.booking_id IS DISTINCT FROM NEW.booking_id THEN
      RAISE EXCEPTION 'request is for a different booking'; END IF;
    IF NEW.reverses_payment_id IS NULL AND
       (req.kind <> 'refund' OR req.amount_minor <> NEW.amount_minor OR req.amount_currency <> NEW.amount_currency) THEN
      RAISE EXCEPTION 'refund must match its refund request exactly'; END IF;
    IF NEW.reverses_payment_id IS NOT NULL AND
       (req.kind <> 'reversal' OR req.target_entry_id IS NOT NULL
        OR req.target_payment_id IS DISTINCT FROM NEW.reverses_payment_id) THEN
      RAISE EXCEPTION 'reversal must match its reversal request'; END IF;
    IF req.executed_at IS NOT NULL THEN   -- pre-check only; the claim happens AFTER the row is really inserted
      RAISE EXCEPTION 'finance_request % is not approved or already executed', req.id; END IF;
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
  -- claim in an AFTER ROW trigger: fires only for rows actually inserted (never for
  -- INSERT … ON CONFLICT DO NOTHING skips), so execution state cannot be forged
  IF NEW.kind = 'customer_refund' AND NEW.reverses_payment_id IS NULL THEN
    PERFORM tt.claim_request(NEW.finance_request_id, 'refund', NULL, NULL);
  ELSIF NEW.reverses_payment_id IS NOT NULL THEN
    PERFORM tt.claim_request(NEW.finance_request_id, 'reversal', NEW.reverses_payment_id, NULL);
  END IF;   -- original receipts cite no request (CHECK) and claim nothing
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
  VALUES (NEW.business_entity_id, tt.current_user_id(),
          CASE WHEN NEW.reverses_payment_id IS NULL THEN 'payment_record.create' ELSE 'payment_record.reverse' END,
          'payment_record', NEW.id);
  RETURN NULL;
END $$;
CREATE TRIGGER payment_record_derive_ledger AFTER INSERT ON tt.payment_record
  FOR EACH ROW EXECUTE FUNCTION tt.payment_record_derive_ledger();

-- ---------- invariants: financial_entry ---------------------------------------------
CREATE FUNCTION tt.financial_entry_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE orig tt.financial_entry; req tt.finance_request; pr tt.payment_record;
BEGIN
  IF NEW.finance_request_id IS NOT NULL
     AND NOT (NEW.entry_type IN ('settlement','adjustment','refund') OR NEW.reversal_of IS NOT NULL) THEN
    RAISE EXCEPTION 'system postings never cite a finance_request'; END IF;
  IF NEW.entry_type = 'refund' AND pg_trigger_depth() < 2 THEN
    RAISE EXCEPTION 'refund ledger rows are derived from payment_record only (no direct insert or reversal)'; END IF;
  IF NEW.finance_request_id IS NULL AND NEW.entry_type <> 'refund' THEN
    IF NEW.posted_by IS DISTINCT FROM tt.current_user_id() THEN
      RAISE EXCEPTION 'posted_by must be the session user'; END IF;
    IF NOT tt.is_active_member(NEW.posted_by, NEW.business_entity_id) THEN
      RAISE EXCEPTION 'poster is not an active member of this business entity'; END IF;
  END IF;
  IF NEW.entry_type = 'refund' THEN
    SELECT * INTO pr FROM tt.payment_record WHERE id = NEW.payment_record_id;
    IF pr.id IS NULL OR pr.kind <> 'customer_refund'
       OR (pr.amount_minor, pr.amount_currency, pr.booking_id) IS DISTINCT FROM (NEW.amount_minor, NEW.amount_currency, NEW.booking_id)
       OR NEW.direction <> (CASE pr.direction WHEN 'out' THEN 'debit' ELSE 'credit' END)
       OR NEW.finance_request_id IS DISTINCT FROM pr.finance_request_id THEN
      RAISE EXCEPTION 'refund ledger row must mirror its payment_record exactly'; END IF;
  END IF;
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
    PERFORM tt.touch_booking(NEW.booking_id);
    SELECT * INTO req FROM tt.finance_request WHERE id = NEW.finance_request_id;
    IF req.id IS NULL OR req.status <> 'APPROVED'
       OR NEW.approved_by IS NULL OR NEW.approved_by = NEW.posted_by
       OR NEW.approved_by IS DISTINCT FROM req.decided_by OR NEW.posted_by IS DISTINCT FROM req.requested_by
       OR NEW.approved_by IS DISTINCT FROM tt.current_user_id()
       OR req.booking_id IS DISTINCT FROM NEW.booking_id
       OR req.kind <> (CASE WHEN NEW.reversal_of IS NOT NULL THEN 'reversal'
                            WHEN NEW.entry_type = 'settlement' THEN 'payout' ELSE 'adjustment' END) THEN
      RAISE EXCEPTION 'manual ledger rows require a matching APPROVED four-eyes finance_request'; END IF;
    IF NOT tt.is_active_member(req.decided_by, NEW.business_entity_id)
       OR NOT tt.is_active_member(req.requested_by, NEW.business_entity_id) THEN
      RAISE EXCEPTION 'approver and requester must be active members of this business entity'; END IF;
    IF NEW.reversal_of IS NOT NULL
       AND (req.target_entry_id IS DISTINCT FROM NEW.reversal_of OR req.target_payment_id IS NOT NULL) THEN
      RAISE EXCEPTION 'ledger reversal must target exactly the entry named in its request'; END IF;
    IF NEW.reversal_of IS NULL
       AND (req.amount_minor IS DISTINCT FROM NEW.amount_minor OR req.amount_currency IS DISTINCT FROM NEW.amount_currency) THEN
      RAISE EXCEPTION 'ledger row must match its request amount and currency exactly'; END IF;
    IF req.executed_at IS NOT NULL THEN   -- pre-check only; the claim happens AFTER the row is really inserted
      RAISE EXCEPTION 'finance_request % is not approved or already executed', req.id; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER financial_entry_guard BEFORE INSERT ON tt.financial_entry
  FOR EACH ROW EXECUTE FUNCTION tt.financial_entry_guard();
CREATE FUNCTION tt.financial_entry_claim() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.reversal_of IS NOT NULL AND NEW.entry_type <> 'refund' THEN
    PERFORM tt.claim_request(NEW.finance_request_id, 'reversal', NULL, NEW.reversal_of);
  ELSIF NEW.entry_type = 'settlement' THEN
    PERFORM tt.claim_request(NEW.finance_request_id, 'payout', NULL, NULL);
  ELSIF NEW.entry_type = 'adjustment' THEN
    PERFORM tt.claim_request(NEW.finance_request_id, 'adjustment', NULL, NULL);
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER financial_entry_claim AFTER INSERT ON tt.financial_entry
  FOR EACH ROW EXECUTE FUNCTION tt.financial_entry_claim();

CREATE TRIGGER payment_record_immutable BEFORE UPDATE OR DELETE ON tt.payment_record
  FOR EACH ROW EXECUTE FUNCTION tt.reject_mutation();
CREATE TRIGGER financial_entry_immutable BEFORE UPDATE OR DELETE ON tt.financial_entry
  FOR EACH ROW EXECUTE FUNCTION tt.reject_mutation();
CREATE TRIGGER audit_event_immutable BEFORE UPDATE OR DELETE ON tt.audit_event
  FOR EACH ROW EXECUTE FUNCTION tt.reject_mutation();
CREATE FUNCTION tt.audit_actor_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.occurred_at := clock_timestamp();   -- server time, never caller-supplied
  IF length(NEW.action) > 100 OR length(NEW.resource_type) > 100 THEN
    RAISE EXCEPTION 'audit action/resource type too long'; END IF;
  IF NEW.actor_user_id IS NULL OR NEW.actor_user_id IS DISTINCT FROM tt.current_user_id() THEN
    RAISE EXCEPTION 'audit actor must be the (non-null) session user'; END IF;
  IF pg_trigger_depth() < 2 AND NEW.action !~ '^app\.[a-z_]+\.[a-z_]+$' THEN
    RAISE EXCEPTION 'audit action % is reserved for database-emitted events (app actions: app.<module>.<verb>)', NEW.action; END IF;
  IF pg_trigger_depth() >= 2 AND NEW.action NOT IN ('payment_record.create','payment_record.reverse',
       'finance_request.approved','finance_request.rejected','finance_request.cancelled','finance_request.execute') THEN
    RAISE EXCEPTION 'unknown database-emitted audit action %', NEW.action; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER audit_actor_guard BEFORE INSERT ON tt.audit_event
  FOR EACH ROW EXECUTE FUNCTION tt.audit_actor_guard();
CREATE FUNCTION tt.reject_truncate() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'append-only table %: TRUNCATE is not allowed', TG_TABLE_NAME; END $$;
CREATE TRIGGER payment_record_no_truncate BEFORE TRUNCATE ON tt.payment_record
  FOR EACH STATEMENT EXECUTE FUNCTION tt.reject_truncate();
CREATE TRIGGER financial_entry_no_truncate BEFORE TRUNCATE ON tt.financial_entry
  FOR EACH STATEMENT EXECUTE FUNCTION tt.reject_truncate();
CREATE TRIGGER audit_event_no_truncate BEFORE TRUNCATE ON tt.audit_event
  FOR EACH STATEMENT EXECUTE FUNCTION tt.reject_truncate();
CREATE TRIGGER finance_request_no_truncate BEFORE TRUNCATE ON tt.finance_request
  FOR EACH STATEMENT EXECUTE FUNCTION tt.reject_truncate();

-- finance_request: created PENDING by the session user; afterwards only the decision
-- columns change (once), then only executed_at (once).
CREATE FUNCTION tt.finance_request_insert_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status <> 'PENDING' OR NEW.decided_by IS NOT NULL OR NEW.decided_at IS NOT NULL
     OR NEW.executed_at IS NOT NULL THEN
    RAISE EXCEPTION 'finance_request must be created PENDING and undecided'; END IF;
  IF NEW.requested_by IS DISTINCT FROM tt.current_user_id() THEN
    RAISE EXCEPTION 'requested_by must be the session user'; END IF;
  IF NOT tt.is_active_member(NEW.requested_by, NEW.business_entity_id) THEN
    RAISE EXCEPTION 'requester is not an active member of this business entity'; END IF;
  IF NEW.target_entry_id IS NOT NULL
     AND EXISTS (SELECT 1 FROM tt.financial_entry WHERE id = NEW.target_entry_id AND entry_type = 'refund') THEN
    RAISE EXCEPTION 'refund ledger rows are reversed only through their payment (target the payment_record)'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER finance_request_insert_guard BEFORE INSERT ON tt.finance_request
  FOR EACH ROW EXECUTE FUNCTION tt.finance_request_insert_guard();

CREATE FUNCTION tt.finance_request_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'finance_request cannot be deleted'; END IF;
  IF NEW.id IS DISTINCT FROM OLD.id THEN RAISE EXCEPTION 'finance_request id is immutable'; END IF;
  IF (NEW.kind, NEW.booking_id, NEW.target_payment_id, NEW.target_entry_id, NEW.amount_minor,
      NEW.amount_currency, NEW.requested_by, NEW.idempotency_key, NEW.business_entity_id, NEW.reason)
     IS DISTINCT FROM (OLD.kind, OLD.booking_id, OLD.target_payment_id, OLD.target_entry_id, OLD.amount_minor,
      OLD.amount_currency, OLD.requested_by, OLD.idempotency_key, OLD.business_entity_id, OLD.reason) THEN
    RAISE EXCEPTION 'finance_request content is immutable'; END IF;
  IF OLD.status = 'APPROVED' AND OLD.executed_at IS NULL AND NEW.executed_at IS NOT NULL
     AND (NEW.status, NEW.decided_by, NEW.decided_at) IS NOT DISTINCT FROM (OLD.status, OLD.decided_by, OLD.decided_at) THEN
    -- the single execution claim: only from inside the executing payment/ledger write
    IF pg_trigger_depth() < 2 THEN
      RAISE EXCEPTION 'executed_at is set only by the executing payment/ledger write'; END IF;
    NEW.executed_at := clock_timestamp();
    INSERT INTO tt.audit_event (business_entity_id, actor_user_id, action, resource_type, resource_id)
    VALUES (NEW.business_entity_id, tt.current_user_id(), 'finance_request.execute', 'finance_request', NEW.id);
    RETURN NEW;
  END IF;
  IF OLD.status <> 'PENDING' THEN RAISE EXCEPTION 'finance_request % is already decided', OLD.id; END IF;
  IF NEW.executed_at IS NOT NULL THEN RAISE EXCEPTION 'a request is executed only after approval'; END IF;
  IF NEW.status <> OLD.status AND NOT tt.is_active_member(NEW.decided_by, NEW.business_entity_id) THEN
    RAISE EXCEPTION 'approver is not an active member of this business entity'; END IF;
  IF NEW.status = 'CANCELLED' AND NEW.decided_by IS DISTINCT FROM OLD.requested_by THEN
    RAISE EXCEPTION 'only the requester can cancel a request'; END IF;
  IF NEW.status <> OLD.status AND NEW.decided_by IS DISTINCT FROM tt.current_user_id() THEN
    RAISE EXCEPTION 'decided_by must be the session user'; END IF;
  IF NEW.status = 'APPROVED' AND (NEW.decided_by IS NULL OR NEW.decided_by = OLD.requested_by) THEN
    RAISE EXCEPTION 'four-eyes: approver must differ from requester'; END IF;
  IF NEW.status = OLD.status THEN   -- still PENDING: decision columns stay empty
    IF NEW.decided_by IS NOT NULL OR NEW.decided_at IS NOT NULL THEN
      RAISE EXCEPTION 'decision columns change only together with the status'; END IF;
    RETURN NEW;
  END IF;
  NEW.decided_at := clock_timestamp();   -- server time; never client-supplied
  INSERT INTO tt.audit_event (business_entity_id, actor_user_id, action, resource_type, resource_id)
  VALUES (NEW.business_entity_id, tt.current_user_id(), 'finance_request.' || lower(NEW.status), 'finance_request', NEW.id);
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
       l.refunded AS ledger_refunded, p.n AS payment_rows, l.n AS ledger_rows, 'booking totals differ' AS problem,
       NULL::uuid AS row_id
FROM p FULL JOIN l USING (booking_id)
WHERE coalesce(p.refunded,0) <> coalesce(l.refunded,0) OR coalesce(p.n,0) <> coalesce(l.n,0)
UNION ALL   -- row level: every refund payment has exactly one mirroring ledger row
SELECT p.booking_id, p.amount_minor, NULL, 1, NULL, 'refund payment without exactly one mirroring ledger row', p.id
FROM tt.payment_record p
WHERE p.kind = 'customer_refund'
  AND (SELECT count(*) FROM tt.financial_entry e
       WHERE e.payment_record_id = p.id AND e.entry_type = 'refund' AND e.booking_id = p.booking_id
         AND e.amount_minor = p.amount_minor AND e.amount_currency = p.amount_currency
         AND e.direction = CASE p.direction WHEN 'out' THEN 'debit' ELSE 'credit' END) <> 1
UNION ALL   -- and every refund ledger row mirrors a real refund payment (never an orphan or a duplicate)
SELECT e.booking_id, NULL, e.amount_minor, NULL, 1, 'refund ledger row without a mirrored refund payment', e.id
FROM tt.financial_entry e
WHERE e.entry_type = 'refund'
  AND ((SELECT count(*) FROM tt.financial_entry d WHERE d.payment_record_id = e.payment_record_id AND d.entry_type = 'refund') <> 1
       OR NOT EXISTS (SELECT 1 FROM tt.payment_record p WHERE p.id = e.payment_record_id AND p.kind = 'customer_refund'
                        AND p.booking_id = e.booking_id AND p.amount_minor = e.amount_minor
                        AND p.amount_currency = e.amount_currency));

-- customer cash position per booking (supplier payouts can never appear here)
CREATE VIEW tt.v_booking_cash WITH (security_invoker = true) AS
SELECT b.id AS booking_id, b.business_entity_id,
  coalesce(sum(CASE WHEN p.kind='customer_payment' THEN (CASE p.direction WHEN 'in' THEN p.amount_minor ELSE -p.amount_minor END) END),0) AS received,
  coalesce(sum(CASE WHEN p.kind='customer_refund'  THEN (CASE p.direction WHEN 'out' THEN p.amount_minor ELSE -p.amount_minor END) END),0) AS refunded,
  coalesce(sum(CASE p.direction WHEN 'in' THEN p.amount_minor ELSE -p.amount_minor END),0) AS net_received
FROM tt.booking b LEFT JOIN tt.payment_record p ON p.booking_id = b.id
GROUP BY b.id, b.business_entity_id;

-- backstops: one execution per request per table
CREATE UNIQUE INDEX payment_record_one_per_request ON tt.payment_record (finance_request_id)
  WHERE finance_request_id IS NOT NULL;
CREATE UNIQUE INDEX financial_entry_one_per_request ON tt.financial_entry (finance_request_id)
  WHERE finance_request_id IS NOT NULL;

-- executed requests ↔ executing rows (must always be empty)
CREATE VIEW tt.v_request_execution_mismatch WITH (security_invoker = true) AS
WITH exec AS (
  SELECT r.id, r.executed_at,
    (SELECT count(*) FROM tt.payment_record p WHERE p.finance_request_id = r.id)
  + (SELECT count(*) FROM tt.financial_entry e WHERE e.finance_request_id = r.id AND e.entry_type <> 'refund') AS n_rows,
    (SELECT count(*) FROM tt.payment_record p WHERE p.finance_request_id = r.id AND p.booking_id = r.booking_id AND (
        (r.kind = 'refund'   AND p.kind = 'customer_refund' AND p.reverses_payment_id IS NULL
                             AND p.amount_minor = r.amount_minor AND p.amount_currency = r.amount_currency)
     OR (r.kind = 'reversal' AND r.target_payment_id IS NOT NULL AND p.reverses_payment_id = r.target_payment_id
         AND EXISTS (SELECT 1 FROM tt.payment_record o WHERE o.id = p.reverses_payment_id AND o.reverses_payment_id IS NULL
                       AND (o.kind, o.booking_id, o.amount_minor, o.amount_currency) = (p.kind, p.booking_id, p.amount_minor, p.amount_currency)
                       AND o.direction <> p.direction))))
  + (SELECT count(*) FROM tt.financial_entry e WHERE e.finance_request_id = r.id AND e.entry_type <> 'refund' AND e.booking_id = r.booking_id AND (
        (r.kind = 'reversal' AND r.target_entry_id IS NOT NULL AND e.reversal_of = r.target_entry_id
         AND EXISTS (SELECT 1 FROM tt.financial_entry o WHERE o.id = e.reversal_of AND o.reversal_of IS NULL AND o.entry_type <> 'refund'
                       AND (o.entry_type, o.booking_id, o.amount_minor, o.amount_currency) = (e.entry_type, e.booking_id, e.amount_minor, e.amount_currency)
                       AND o.direction <> e.direction))
     OR (r.kind = 'payout'     AND e.entry_type = 'settlement' AND e.reversal_of IS NULL
                               AND e.amount_minor = r.amount_minor AND e.amount_currency = r.amount_currency)
     OR (r.kind = 'adjustment' AND e.entry_type = 'adjustment' AND e.reversal_of IS NULL
                               AND e.amount_minor = r.amount_minor AND e.amount_currency = r.amount_currency))) AS n_matching
  FROM tt.finance_request r)
SELECT id AS request_id, executed_at, n_rows, n_matching, 'request/row mismatch' AS problem FROM exec
WHERE (executed_at IS NOT NULL AND NOT (n_rows = 1 AND n_matching = 1))
   OR (executed_at IS NULL AND n_rows > 0)
UNION ALL
SELECT p.finance_request_id, NULL, 1, 0, 'receipt cites a request' FROM tt.payment_record p
WHERE p.kind = 'customer_payment' AND p.reverses_payment_id IS NULL AND p.finance_request_id IS NOT NULL;

-- SECURITY DEFINER owned by tt_owner (NOBYPASSRLS; every table FORCEs RLS): the job role can run the
-- check with an entity context but never reads the raw views, which would look "clean" without one
CREATE FUNCTION tt.reconcile_executions() RETURNS SETOF tt.v_request_execution_mismatch LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  IF tt.current_entity() IS NULL THEN
    RAISE EXCEPTION 'reconciliation requires an entity context (jobs iterate entities)'; END IF;
  IF NOT EXISTS (SELECT 1 FROM tt.business_entity WHERE id = tt.current_entity()) THEN
    RAISE EXCEPTION 'reconciliation for an unknown entity'; END IF;
  RETURN QUERY SELECT * FROM tt.v_request_execution_mismatch;
END $$;

-- reconciliation must fail CLOSED: without an entity context it raises instead of "clean"
CREATE FUNCTION tt.reconcile_refunds() RETURNS SETOF tt.v_refund_reconciliation LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  IF tt.current_entity() IS NULL THEN
    RAISE EXCEPTION 'reconciliation requires an entity context (jobs iterate entities)'; END IF;
  IF NOT EXISTS (SELECT 1 FROM tt.business_entity WHERE id = tt.current_entity()) THEN
    RAISE EXCEPTION 'reconciliation for an unknown entity'; END IF;
  RETURN QUERY SELECT * FROM tt.v_refund_reconciliation;
END $$;
-- cash risks: negative net received (e.g. a chargeback after refunds) is a fact, surfaced
-- as "customer owes us", never hidden
CREATE VIEW tt.v_cash_risks WITH (security_invoker = true) AS
SELECT booking_id, business_entity_id, received, refunded, net_received,
       CASE WHEN net_received < 0 THEN 'CUSTOMER_OWES' END AS risk
FROM tt.v_booking_cash WHERE net_received < 0;
-- jobs read cash risks only through this fail-closed function ("no risk" must never mean "no context")
CREATE FUNCTION tt.cash_risks() RETURNS SETOF tt.v_cash_risks LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  IF tt.current_entity() IS NULL THEN
    RAISE EXCEPTION 'cash risk report requires an entity context (jobs iterate entities)'; END IF;
  IF NOT EXISTS (SELECT 1 FROM tt.business_entity WHERE id = tt.current_entity()) THEN
    RAISE EXCEPTION 'cash risk report for an unknown entity'; END IF;
  RETURN QUERY SELECT * FROM tt.v_cash_risks;
END $$;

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
  IF rid IS NULL THEN  -- idempotent replay: same key must carry the same payload
    SELECT id INTO rid FROM tt.finance_request
      WHERE business_entity_id = tt.current_entity() AND idempotency_key = p_key
        AND kind = p_kind AND booking_id = p_booking
        AND target_payment_id IS NOT DISTINCT FROM p_target
        AND amount_minor IS NOT DISTINCT FROM p_amount AND amount_currency IS NOT DISTINCT FROM p_currency
        AND reason = p_reason
        AND requested_by = tt.current_user_id();
    IF rid IS NULL THEN
      RAISE EXCEPTION 'idempotency key % was already used with a different payload', p_key; END IF;
  END IF;
  RETURN rid;
END $$;

-- Approve + execute atomically. Approver identity comes from the session, never a parameter.
CREATE FUNCTION tt.approve_and_execute(p_request uuid) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE req tt.finance_request; orig tt.payment_record; pid uuid := gen_random_uuid();
BEGIN
  SELECT * INTO req FROM tt.finance_request WHERE id = p_request;
  IF req.id IS NULL THEN RAISE EXCEPTION 'finance_request not found'; END IF;
  PERFORM tt.touch_booking(req.booking_id);                                  -- lock order 1: booking
  SELECT * INTO req FROM tt.finance_request WHERE id = p_request FOR UPDATE; -- lock order 2: request
  IF req.status <> 'PENDING' THEN RAISE EXCEPTION 'finance_request % is already %', req.id, req.status; END IF;
  UPDATE tt.finance_request SET status = 'APPROVED', decided_by = tt.current_user_id(),
         decided_at = clock_timestamp() WHERE id = p_request;
  IF req.kind = 'refund' THEN
    INSERT INTO tt.payment_record (id, business_entity_id, booking_id, kind, direction, amount_minor,
      amount_currency, finance_request_id, recorded_by, approved_by)
    VALUES (pid, req.business_entity_id, req.booking_id, 'customer_refund', 'out', req.amount_minor,
      req.amount_currency, req.id, req.requested_by, tt.current_user_id());
  ELSIF req.kind = 'reversal' AND req.target_payment_id IS NOT NULL THEN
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
RETURNS TABLE (user_id uuid, business_entity_id uuid, expires_at timestamptz, mfa_verified_at timestamptz,
               reauth_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, tt AS $$
  SELECT s.user_id, s.business_entity_id, s.expires_at, s.mfa_verified_at, s.reauth_at
  FROM tt.session s
  JOIN tt.app_user u ON u.id = s.user_id AND u.status = 'ACTIVE'
  JOIN tt.membership m ON m.user_id = s.user_id AND m.business_entity_id = s.business_entity_id AND m.status = 'ACTIVE'
  JOIN tt.business_entity e ON e.id = s.business_entity_id AND e.status = 'ACTIVE'
  WHERE s.token_hash = p_token_hash AND s.revoked_at IS NULL AND s.expires_at > now()
$$;

ALTER TABLE tt.financial_entry ADD FOREIGN KEY (finance_request_id, business_entity_id)
  REFERENCES tt.finance_request (id, business_entity_id);
ALTER TABLE tt.financial_entry ADD CONSTRAINT financial_entry_one_per_payment UNIQUE (payment_record_id);
ALTER TABLE tt.finance_request ADD FOREIGN KEY (target_payment_id, business_entity_id)
  REFERENCES tt.payment_record (id, business_entity_id);
ALTER TABLE tt.finance_request ADD FOREIGN KEY (target_entry_id, business_entity_id)
  REFERENCES tt.financial_entry (id, business_entity_id);

-- session: rows are created only by definer functions; the app may only revoke (NULL→time)
CREATE FUNCTION tt.session_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF current_user = 'tt_definer'
     AND (NEW.id, NEW.token_hash, NEW.user_id, NEW.business_entity_id, NEW.expires_at, NEW.revoked_at, NEW.mfa_verified_at)
         IS NOT DISTINCT FROM (OLD.id, OLD.token_hash, OLD.user_id, OLD.business_entity_id, OLD.expires_at, OLD.revoked_at, OLD.mfa_verified_at)
     AND NEW.reauth_at IS NOT NULL AND (OLD.reauth_at IS NULL OR NEW.reauth_at > OLD.reauth_at) THEN
    RETURN NEW;   -- record_reauth: forward-only
  END IF;
  IF (NEW.id, NEW.token_hash, NEW.user_id, NEW.business_entity_id, NEW.expires_at, NEW.mfa_verified_at, NEW.reauth_at)
     IS DISTINCT FROM (OLD.id, OLD.token_hash, OLD.user_id, OLD.business_entity_id, OLD.expires_at, OLD.mfa_verified_at, OLD.reauth_at)
     OR OLD.revoked_at IS NOT NULL OR NEW.revoked_at IS NULL THEN
    RAISE EXCEPTION 'sessions can only be revoked (once); nothing else may change'; END IF;
  NEW.revoked_at := clock_timestamp();   -- server time, never caller-supplied (no backdating)
  RETURN NEW;
END $$;
CREATE TRIGGER session_guard BEFORE UPDATE ON tt.session FOR EACH ROW EXECUTE FUNCTION tt.session_guard();
-- membership: user and entity are immutable; new memberships start INVITED
CREATE FUNCTION tt.membership_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status <> 'INVITED' THEN
    RAISE EXCEPTION 'memberships are created INVITED'; END IF;
  IF TG_OP = 'UPDATE' AND (NEW.id, NEW.user_id, NEW.business_entity_id, NEW.is_privileged)
     IS DISTINCT FROM (OLD.id, OLD.user_id, OLD.business_entity_id, OLD.is_privileged) THEN
    RAISE EXCEPTION 'membership user, entity and privilege are immutable here'; END IF;
  IF TG_OP = 'UPDATE' AND NEW.status <> OLD.status AND NOT (
       (OLD.status = 'INVITED'   AND NEW.status IN ('ACTIVE','REVOKED')) OR
       (OLD.status = 'ACTIVE'    AND NEW.status IN ('SUSPENDED','REVOKED')) OR
       (OLD.status = 'SUSPENDED' AND NEW.status IN ('ACTIVE','REVOKED'))) THEN
    RAISE EXCEPTION 'membership transition % → % is not allowed', OLD.status, NEW.status; END IF;
  IF TG_OP = 'UPDATE' AND OLD.status = 'INVITED' AND NEW.status = 'ACTIVE' AND current_user <> 'tt_definer' THEN
    RAISE EXCEPTION 'invitations are accepted only by the invitee (accept_invite)'; END IF;
  IF TG_OP = 'UPDATE' AND NEW.status <> OLD.status AND current_user <> 'tt_definer'
     AND current_user IN ('tt_app','tt_worker','tt_auth','tt_reporting') THEN
    IF tt.current_user_id() IS NULL OR NEW.user_id = tt.current_user_id() THEN
      RAISE EXCEPTION 'a user cannot change the status of their own membership (actor required)'; END IF;
    IF NOT tt.is_active_member(tt.current_user_id(), NEW.business_entity_id) THEN
      RAISE EXCEPTION 'actor is not an active member of this entity'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER membership_guard BEFORE INSERT OR UPDATE ON tt.membership
  FOR EACH ROW EXECUTE FUNCTION tt.membership_guard();

-- create_session: the ONLY way to mint a session (called after credential + MFA verification)
CREATE FUNCTION tt.create_session(p_user uuid, p_entity uuid, p_token_hash text, p_ttl interval,
                                  p_mfa_verified boolean)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, tt AS $$
DECLARE sid uuid := gen_random_uuid(); exp timestamptz;
BEGIN
  -- fail CLOSED on any missing argument (a JS undefined/null must never grant a session)
  IF p_user IS NULL OR p_entity IS NULL OR p_token_hash IS NULL OR p_ttl IS NULL OR p_mfa_verified IS NULL THEN
    RAISE EXCEPTION 'create_session: all arguments are required'; END IF;
  IF p_mfa_verified AND NOT EXISTS (SELECT 1 FROM tt.user_mfa WHERE user_id = p_user) THEN
    RAISE EXCEPTION 'MFA cannot be verified for a user without enrolled MFA'; END IF;
  IF EXISTS (SELECT 1 FROM tt.membership WHERE user_id = p_user AND business_entity_id = p_entity AND is_privileged)
     AND p_mfa_verified IS NOT TRUE THEN
    RAISE EXCEPTION 'privileged membership requires verified MFA'; END IF;
  -- bound the REAL expiry (interval comparison treats a month as 30 days, so mixed
  -- intervals like '1000 years -359993 days' would slip through a p_ttl comparison)
  exp := now() + p_ttl;
  IF exp <= now() OR exp - now() > interval '7 days' THEN RAISE EXCEPTION 'invalid session lifetime'; END IF;
  IF p_token_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'token hash must be 64 lower-case hex characters'; END IF;
  IF NOT EXISTS (SELECT 1 FROM tt.membership m JOIN tt.app_user u ON u.id = m.user_id
                 JOIN tt.business_entity e ON e.id = m.business_entity_id
                 WHERE m.user_id = p_user AND m.business_entity_id = p_entity
                   AND m.status = 'ACTIVE' AND u.status = 'ACTIVE' AND e.status = 'ACTIVE') THEN
    RAISE EXCEPTION 'no active membership'; END IF;
  INSERT INTO tt.session (id, token_hash, user_id, business_entity_id, expires_at, mfa_verified_at)
  VALUES (sid, p_token_hash, p_user, p_entity, exp, CASE WHEN p_mfa_verified THEN now() END);
  RETURN sid;
END $$;

-- record_reauth: forward-only, server time (tt_auth only)
CREATE FUNCTION tt.record_reauth(p_token_hash text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, tt AS $$
BEGIN
  IF p_token_hash IS NULL THEN RAISE EXCEPTION 'token required'; END IF;
  UPDATE tt.session s SET reauth_at = clock_timestamp()
   WHERE s.token_hash = p_token_hash AND s.revoked_at IS NULL AND s.expires_at > now()
     AND EXISTS (SELECT 1 FROM tt.resolve_session(p_token_hash));   -- same liveness as resolve_session
  IF NOT FOUND THEN RAISE EXCEPTION 'no live session'; END IF;
END $$;
-- accept_invite: the ONLY INVITED→ACTIVE path; bound to the invitee (tt_auth, after token redemption)
CREATE FUNCTION tt.accept_invite(p_membership uuid, p_user uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, tt AS $$
BEGIN
  IF p_membership IS NULL OR p_user IS NULL THEN RAISE EXCEPTION 'arguments required'; END IF;
  UPDATE tt.membership m SET status = 'ACTIVE'
   WHERE m.id = p_membership AND m.user_id = p_user AND m.status = 'INVITED'
     AND EXISTS (SELECT 1 FROM tt.app_user u WHERE u.id = p_user AND u.status NOT IN ('DISABLED','LOCKED'))
     AND EXISTS (SELECT 1 FROM tt.business_entity e WHERE e.id = m.business_entity_id AND e.status = 'ACTIVE');
  IF NOT FOUND THEN RAISE EXCEPTION 'no pending invitation for this user'; END IF;
END $$;
-- invite_member: the ONLY way to create a membership (INVITED, current entity, never privileged)
CREATE FUNCTION tt.invite_member(p_user uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, tt AS $$
DECLARE mid uuid := gen_random_uuid(); ent uuid := tt.current_entity(); me uuid := tt.current_user_id();
BEGIN
  IF ent IS NULL OR me IS NULL OR p_user IS NULL THEN RAISE EXCEPTION 'entity and user context required'; END IF;
  IF NOT tt.is_active_member(me, ent) THEN RAISE EXCEPTION 'inviter is not an active member'; END IF;
  IF NOT EXISTS (SELECT 1 FROM tt.business_entity WHERE id = ent AND status = 'ACTIVE') THEN
    RAISE EXCEPTION 'entity is not active'; END IF;
  INSERT INTO tt.membership (id, business_entity_id, user_id, status, is_privileged)
  VALUES (mid, ent, p_user, 'INVITED', false);
  RETURN mid;
END $$;

-- auth_lookup: exact match on the normalised (lower-case) email; tt_auth only
CREATE FUNCTION tt.auth_lookup(p_email text)
RETURNS TABLE (user_id uuid, status text, password_hash text, mfa_enrolled boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, tt AS $$
  SELECT u.id, u.status, c.password_hash, EXISTS (SELECT 1 FROM tt.user_mfa m WHERE m.user_id = u.id)
  FROM tt.app_user u JOIN tt.user_credential c ON c.user_id = u.id
  WHERE u.email = p_email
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

ALTER TABLE tt.app_user ENABLE ROW LEVEL SECURITY; ALTER TABLE tt.app_user FORCE ROW LEVEL SECURITY;
CREATE POLICY same_entity_or_self ON tt.app_user FOR SELECT USING (
  id = tt.current_user_id() OR EXISTS (SELECT 1 FROM tt.membership m
    WHERE m.user_id = app_user.id AND m.business_entity_id = tt.current_entity()
      AND m.status IN ('ACTIVE','SUSPENDED')));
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
-- (a per-schema default can only ADD privileges, so the revoke must be global for the role)
ALTER DEFAULT PRIVILEGES FOR ROLE tt_owner REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
GRANT USAGE ON SCHEMA tt TO tt_app, tt_worker, tt_reporting;
GRANT SELECT ON tt.business_entity TO tt_app, tt_worker;
GRANT SELECT (id, email, status) ON tt.app_user TO tt_app;       -- RLS: same entity or self
GRANT SELECT, INSERT ON tt.booking TO tt_app;
GRANT UPDATE (cash_seq) ON tt.booking TO tt_app;   -- sell currency / amounts are not app-updatable
GRANT SELECT ON tt.membership TO tt_app;             -- creation only via invite_member
GRANT UPDATE (status) ON tt.membership TO tt_app;
GRANT SELECT (id, user_id, business_entity_id, expires_at, revoked_at) ON tt.session TO tt_app;  -- never token/ip hash
GRANT UPDATE (revoked_at) ON tt.session TO tt_app;
GRANT SELECT, INSERT ON tt.finance_request TO tt_app;
GRANT UPDATE (status, decided_by, decided_at, executed_at) ON tt.finance_request TO tt_app;  -- column-level: no LOCK, no DELETE
GRANT SELECT, INSERT ON tt.payment_record, tt.financial_entry TO tt_app;  -- append-only
GRANT SELECT ON tt.audit_event TO tt_app;
-- column-level: the app never chooses the id (shared sequence) or the time of an audit event
GRANT INSERT (business_entity_id, actor_user_id, action, resource_type, resource_id) ON tt.audit_event TO tt_app;
GRANT USAGE ON SEQUENCE tt.audit_event_id_seq TO tt_app;
GRANT SELECT ON tt.v_refund_reconciliation, tt.v_booking_cash, tt.v_cash_risks TO tt_app;
-- tt_worker reads no cash view directly: reconciliation and cash risks only via the fail-closed functions
GRANT SELECT ON tt.v_request_execution_mismatch TO tt_app;   -- jobs use reconcile_executions() (fail closed)
GRANT SELECT ON tt.booking, tt.payment_record, tt.financial_entry, tt.finance_request TO tt_worker;
REVOKE ALL ON FUNCTION tt.resolve_session(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION tt.resolve_session(text) TO tt_app;
GRANT EXECUTE ON FUNCTION tt.record_customer_payment(uuid,bigint,char), tt.request(text,uuid,uuid,bigint,char,text,text),
  tt.approve_and_execute(uuid), tt.current_entity(), tt.current_user_id(),
  tt.claim_request(uuid, text, uuid, uuid), tt.is_active_member(uuid, uuid), tt.touch_booking(uuid) TO tt_app;
GRANT EXECUTE ON FUNCTION tt.current_entity(), tt.current_user_id(), tt.reconcile_refunds() TO tt_worker;
GRANT EXECUTE ON FUNCTION tt.reconcile_refunds(), tt.reconcile_executions() TO tt_app;
GRANT EXECUTE ON FUNCTION tt.reconcile_executions() TO tt_worker;
GRANT EXECUTE ON FUNCTION tt.cash_risks() TO tt_app, tt_worker;
RESET ROLE;

-- pre-entity lookup runs as tt_definer (BYPASSRLS) with the narrowest possible grants
GRANT USAGE ON SCHEMA tt TO tt_definer;
GRANT SELECT (id, token_hash, user_id, business_entity_id, expires_at, revoked_at, mfa_verified_at, reauth_at) ON tt.session TO tt_definer;
GRANT SELECT (id, email, status) ON tt.app_user TO tt_definer;
GRANT SELECT (user_id, password_hash) ON tt.user_credential TO tt_definer;
GRANT SELECT (user_id) ON tt.user_mfa TO tt_definer;
GRANT SELECT (user_id, business_entity_id, status) ON tt.membership TO tt_definer;
GRANT SELECT (id, status) ON tt.business_entity TO tt_definer;
ALTER FUNCTION tt.resolve_session(text) OWNER TO tt_definer;
GRANT INSERT ON tt.session TO tt_definer;
GRANT SELECT (id, user_id, business_entity_id, status, is_privileged) ON tt.membership TO tt_definer;
GRANT INSERT ON tt.membership TO tt_definer;
GRANT UPDATE (status) ON tt.membership TO tt_definer;
GRANT UPDATE (reauth_at) ON tt.session TO tt_definer;
GRANT EXECUTE ON FUNCTION tt.current_entity(), tt.current_user_id(), tt.is_active_member(uuid, uuid) TO tt_definer;
GRANT SELECT (id, status) ON tt.business_entity TO tt_definer;
ALTER FUNCTION tt.record_reauth(text) OWNER TO tt_definer;
ALTER FUNCTION tt.accept_invite(uuid, uuid) OWNER TO tt_definer;
ALTER FUNCTION tt.invite_member(uuid) OWNER TO tt_definer;
REVOKE ALL ON FUNCTION tt.record_reauth(text), tt.accept_invite(uuid, uuid), tt.invite_member(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION tt.record_reauth(text), tt.accept_invite(uuid, uuid) TO tt_auth;
GRANT EXECUTE ON FUNCTION tt.invite_member(uuid) TO tt_app;
ALTER FUNCTION tt.create_session(uuid, uuid, text, interval, boolean) OWNER TO tt_definer;
ALTER FUNCTION tt.auth_lookup(text) OWNER TO tt_definer;
REVOKE ALL ON FUNCTION tt.create_session(uuid, uuid, text, interval, boolean), tt.auth_lookup(text) FROM PUBLIC;
GRANT USAGE ON SCHEMA tt TO tt_auth;
GRANT EXECUTE ON FUNCTION tt.create_session(uuid, uuid, text, interval, boolean), tt.auth_lookup(text) TO tt_auth;
-- every function gets a pinned search_path (defeats search_path shadowing, e.g. of pg_trigger_depth)
DO $$ DECLARE f regprocedure; BEGIN
  FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
           WHERE n.nspname = 'tt' AND p.prokind = 'f' LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path = pg_catalog, tt', f);
  END LOOP;
END $$;

