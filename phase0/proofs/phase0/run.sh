#!/usr/bin/env bash
# Phase 0 gate proofs: money integrity + database security, against a real PostgreSQL 16.
# Creates and drops a DISPOSABLE database. Never point this at a real database.
# Usage: PGSUPER="sudo -u postgres" ./run.sh        (defaults shown below)
set -euo pipefail
cd "$(dirname "$0")"
DB=${DB:-tt_proof_$$}
HOST=${PGHOST_TEST:-localhost}
SUPER=${PGSUPER:-"su postgres -c"}
PW="proof-$(date +%s%N)"          # throwaway password for this run only

super() { $SUPER "psql -X -q -v ON_ERROR_STOP=1 -d $1 -c \"$2\""; }
superf() { $SUPER "psql -X -q -v ON_ERROR_STOP=1 -d $1" < "$2"; }
as() { PGPASSWORD=$PW psql -X -q -h "$HOST" -U "$1" -d "$DB" -v ON_ERROR_STOP=1 "${@:2}"; }

# roles are cluster-wide: serialize runs so a parallel run cannot reset passwords mid-run
exec 9>/tmp/tt_proof.lock; flock 9
cleanup() { $SUPER "dropdb --if-exists $DB" >/dev/null 2>&1 || true; }
trap cleanup EXIT

$SUPER "createdb $DB"
superf "$DB" 00_roles.sql
super "$DB" "ALTER ROLE tt_app PASSWORD '$PW'; ALTER ROLE tt_worker PASSWORD '$PW'; ALTER ROLE tt_auth PASSWORD '$PW'; GRANT CREATE ON DATABASE $DB TO tt_owner; REVOKE ALL ON DATABASE $DB FROM PUBLIC; GRANT CONNECT ON DATABASE $DB TO tt_app, tt_worker, tt_reporting, tt_auth;"
superf "$DB" 01_schema.sql
superf "$DB" 02_seed.sql

echo "== money integrity (tt_app) =="
as tt_app -f tests/10_money.sql 2>&1 | sed -n -E 's/^.*(NOTICE|ERROR):  //p'

echo "== execution matrix: every rule x every kind (tt_app) =="
superf "$DB" tests/14_matrix_lib.sql
as tt_app -f tests/15_matrix.sql 2>&1 | sed -n -E 's/^.*(NOTICE|ERROR):  //p'
echo "== concurrency (two real sessions, tt_app) =="
A=aaaaaaaa-0000-0000-0000-000000000001; F1=a0000000-0000-0000-0000-00000000f001; F2=a0000000-0000-0000-0000-00000000f002
BK=a2000000-0000-0000-0000-000000000002
ctx() { echo "SET app.business_entity_id='$A'; SET app.user_id='$1';"; }
q() { as tt_app -At -c "$(ctx "$1") $2" | tail -n1; }
q $F1 "SELECT tt.record_customer_payment('$BK', 100000, 'EUR');" >/dev/null
R1=$(q $F1 "SELECT tt.request('refund','$BK',NULL,70000,'EUR','c1','c-rf-1');")
R2=$(q $F1 "SELECT tt.request('refund','$BK',NULL,70000,'EUR','c2','c-rf-2');")
# C1: two refunds that each fit, but not together, approved concurrently
( set +e; as tt_app -c "$(ctx $F2) BEGIN; SELECT tt.approve_and_execute('$R1'); SELECT pg_sleep(1.5); COMMIT;" >/tmp/c1a.$$ 2>&1; echo $? >/tmp/c1a.rc.$$ ) &
sleep 0.4
( set +e; as tt_app -c "$(ctx $F2) SELECT tt.approve_and_execute('$R2');" >/tmp/c1b.$$ 2>&1; echo $? >/tmp/c1b.rc.$$ ) &
wait
N=$(q $F1 "SELECT count(*) FROM tt.payment_record WHERE booking_id='$BK' AND kind='customer_refund';")
if [ "$(cat /tmp/c1a.rc.$$)" = 0 ] && [ "$(cat /tmp/c1b.rc.$$)" != 0 ] && grep -q "exceeds refundable excess" /tmp/c1b.$$ && [ "$N" = 1 ]; then
  echo "PASS  C1 concurrent refunds cannot jointly exceed the refundable excess (1 of 2 executed)"
else echo "FAIL  C1 (rcA=$(cat /tmp/c1a.rc.$$) rcB=$(cat /tmp/c1b.rc.$$) refunds=$N)"; cat /tmp/c1b.$$; exit 1; fi
REF=$(q $F1 "SELECT id FROM tt.payment_record WHERE booking_id='$BK' AND kind='customer_refund';")
# C2: two different reversal requests of the same refund, approved concurrently
V1=$(q $F1 "SELECT tt.request('reversal','$BK','$REF',NULL,NULL,'v1','c-rv-1');")
V2=$(q $F1 "SELECT tt.request('reversal','$BK','$REF',NULL,NULL,'v2','c-rv-2');")
( set +e; as tt_app -c "$(ctx $F2) BEGIN; SELECT tt.approve_and_execute('$V1'); SELECT pg_sleep(1.5); COMMIT;" >/tmp/c2a.$$ 2>&1; echo $? >/tmp/c2a.rc.$$ ) &
sleep 0.4
( set +e; as tt_app -c "$(ctx $F2) SELECT tt.approve_and_execute('$V2');" >/tmp/c2b.$$ 2>&1; echo $? >/tmp/c2b.rc.$$ ) &
wait
N=$(q $F1 "SELECT count(*) FROM tt.payment_record WHERE reverses_payment_id='$REF';")
if [ "$(cat /tmp/c2a.rc.$$)" = 0 ] && [ "$(cat /tmp/c2b.rc.$$)" != 0 ] && [ "$N" = 1 ]; then
  echo "PASS  C2 concurrent reversals of one refund: exactly one executed ($(grep -o 'duplicate key[^"]*' /tmp/c2b.$$ | head -1))"
else echo "FAIL  C2 (rcA=$(cat /tmp/c2a.rc.$$) rcB=$(cat /tmp/c2b.rc.$$) reversals=$N)"; cat /tmp/c2b.$$; exit 1; fi
# C3: the same request approved twice concurrently
R3=$(q $F1 "SELECT tt.request('refund','$BK',NULL,1000,'EUR','c3','c-rf-3');")
( set +e; as tt_app -c "$(ctx $F2) BEGIN; SELECT tt.approve_and_execute('$R3'); SELECT pg_sleep(1.5); COMMIT;" >/tmp/c3a.$$ 2>&1; echo $? >/tmp/c3a.rc.$$ ) &
sleep 0.4
( set +e; as tt_app -c "$(ctx $F2) SELECT tt.approve_and_execute('$R3');" >/tmp/c3b.$$ 2>&1; echo $? >/tmp/c3b.rc.$$ ) &
wait
N=$(q $F1 "SELECT count(*) FROM tt.payment_record WHERE finance_request_id='$R3';")
if [ "$(cat /tmp/c3a.rc.$$)" = 0 ] && [ "$(cat /tmp/c3b.rc.$$)" != 0 ] && grep -q "already APPROVED" /tmp/c3b.$$ && [ "$N" = 1 ]; then
  echo "PASS  C3 double approval of one request executes once"
else echo "FAIL  C3 (rcA=$(cat /tmp/c3a.rc.$$) rcB=$(cat /tmp/c3b.rc.$$) rows=$N)"; exit 1; fi
# C5: stricter isolation must not bypass the cap (one session REPEATABLE READ, one READ COMMITTED)
BK4=a4000000-0000-0000-0000-000000000004
q $F1 "SELECT tt.record_customer_payment('$BK4', 100000, 'EUR');" >/dev/null
R5=$(q $F1 "SELECT tt.request('refund','$BK4',NULL,70000,'EUR','c5a','c5-rf-1');")
R6=$(q $F1 "SELECT tt.request('refund','$BK4',NULL,70000,'EUR','c5b','c5-rf-2');")
( set +e; as tt_app -c "$(ctx $F2) BEGIN ISOLATION LEVEL REPEATABLE READ; SELECT count(*) FROM tt.payment_record; SELECT pg_sleep(1.0); SELECT tt.approve_and_execute('$R5'); COMMIT;" >/tmp/c5a.$$ 2>&1; echo $? >/tmp/c5a.rc.$$ ) &
sleep 0.3
( set +e; as tt_app -c "$(ctx $F2) SELECT tt.approve_and_execute('$R6');" >/tmp/c5b.$$ 2>&1; echo $? >/tmp/c5b.rc.$$ ) &
wait
N=$(q $F1 "SELECT count(*) FROM tt.payment_record WHERE booking_id='$BK4' AND kind='customer_refund';")
NET=$(q $F1 "SELECT net_received FROM tt.v_booking_cash WHERE booking_id='$BK4';")
if [ "$N" = 1 ] && [ "$NET" = 30000 ] && [ "$(cat /tmp/c5a.rc.$$)" != 0 ]; then
  echo "PASS  C5 REPEATABLE READ + READ COMMITTED refunds cannot exceed the cap ($(grep -o -m1 'could not serialize[^.]*\|exceeds refundable excess[^"]*' /tmp/c5a.$$))"
else echo "FAIL  C5 (refunds=$N net=$NET rcA=$(cat /tmp/c5a.rc.$$) rcB=$(cat /tmp/c5b.rc.$$))"; cat /tmp/c5a.$$ /tmp/c5b.$$; exit 1; fi
# C6: one approved request executed by two concurrent direct inserts, both REPEATABLE READ
BK5=a5000000-0000-0000-0000-000000000005
q $F1 "SELECT tt.record_customer_payment('$BK5', 100000, 'EUR');" >/dev/null
R7=$(q $F1 "SELECT tt.request('refund','$BK5',NULL,60000,'EUR','c6','c6-rf-1');")
q $F2 "UPDATE tt.finance_request SET status='APPROVED', decided_by='$F2', decided_at=now() WHERE id='$R7';" >/dev/null
INS="INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,finance_request_id,recorded_by,approved_by) VALUES (gen_random_uuid(),'$A','$BK5','customer_refund','out',60000,'EUR','$R7','$F1','$F2');"
( set +e; as tt_app -c "$(ctx $F2) BEGIN ISOLATION LEVEL REPEATABLE READ; SELECT 1; SELECT pg_sleep(1.0); $INS COMMIT;" >/tmp/c6a.$$ 2>&1; echo $? >/tmp/c6a.rc.$$ ) &
sleep 0.3
( set +e; as tt_app -c "$(ctx $F2) BEGIN ISOLATION LEVEL REPEATABLE READ; $INS COMMIT;" >/tmp/c6b.$$ 2>&1; echo $? >/tmp/c6b.rc.$$ ) &
wait
N=$(q $F1 "SELECT count(*) FROM tt.payment_record WHERE finance_request_id='$R7';")
if [ "$N" = 1 ]; then echo "PASS  C6 one approved request executed twice concurrently (REPEATABLE READ) produces exactly one refund"
else echo "FAIL  C6 (rows=$N)"; cat /tmp/c6a.$$ /tmp/c6b.$$; exit 1; fi
# C7: two pre-approved refund requests (70000 + 70000 on 100000) executed by concurrent DIRECT inserts
for LVL in "READ COMMITTED:a6000000-0000-0000-0000-000000000006" "REPEATABLE READ:a7000000-0000-0000-0000-000000000007"; do
  ISO=${LVL%%:*}; BKX=${LVL##*:}
  q $F1 "SELECT tt.record_customer_payment('$BKX', 100000, 'EUR');" >/dev/null
  RA=$(q $F1 "SELECT tt.request('refund','$BKX',NULL,70000,'EUR','c7a','c7a-$BKX');")
  RB=$(q $F1 "SELECT tt.request('refund','$BKX',NULL,70000,'EUR','c7b','c7b-$BKX');")
  q $F2 "UPDATE tt.finance_request SET status='APPROVED', decided_by='$F2' WHERE id IN ('$RA','$RB');" >/dev/null
  ins() { echo "INSERT INTO tt.payment_record (id,business_entity_id,booking_id,kind,direction,amount_minor,amount_currency,finance_request_id,recorded_by,approved_by) VALUES (gen_random_uuid(),'$A','$BKX','customer_refund','out',70000,'EUR','$1','$F1','$F2');"; }
  ( set +e; as tt_app -c "$(ctx $F2) BEGIN ISOLATION LEVEL $ISO; SELECT count(*) FROM tt.payment_record; $(ins $RA) SELECT pg_sleep(1.2); COMMIT;" >/tmp/c7a.$$ 2>&1 ) &
  sleep 0.4
  ( set +e; as tt_app -c "$(ctx $F2) BEGIN ISOLATION LEVEL $ISO; SELECT count(*) FROM tt.payment_record; $(ins $RB) COMMIT;" >/tmp/c7b.$$ 2>&1 ) &
  wait
  N=$(q $F1 "SELECT count(*) FROM tt.payment_record WHERE booking_id='$BKX' AND kind='customer_refund';")
  NET=$(q $F1 "SELECT net_received FROM tt.v_booking_cash WHERE booking_id='$BKX';")
  if [ "$N" = 1 ] && [ "$NET" = 30000 ]; then
    echo "PASS  C7 concurrent direct-insert refunds ($ISO) cannot exceed the cap ($(grep -o -m1 'could not serialize[^.]*\|exceeds refundable excess[^"]*' /tmp/c7b.$$ /tmp/c7a.$$ | head -1 | cut -d: -f2-))"
  else echo "FAIL  C7 $ISO (refunds=$N net=$NET)"; cat /tmp/c7a.$$ /tmp/c7b.$$; exit 1; fi
done
rm -f /tmp/c7[ab].$$
RC=$(q $F1 "SELECT count(*) FROM tt.v_refund_reconciliation;")
[ "$RC" = 0 ] && echo "PASS  C4 reconciliation clean after concurrent runs" || { echo "FAIL  C4 reconciliation $RC"; exit 1; }
rm -f /tmp/c[123456][ab]*.$$

echo "== database security (tt_app) =="
as tt_app -f tests/20_security.sql 2>&1 | sed -n -E 's/^.*(NOTICE|ERROR):  //p'
echo "== pre-login path (tt_auth) =="
INV=$($SUPER "psql -X -At -d $DB -c \"SELECT id FROM tt.membership WHERE status='INVITED' AND business_entity_id='bbbbbbbb-0000-0000-0000-000000000002'\"")
[ -n "$INV" ] || { echo "FAIL  E6 fixture missing"; exit 1; }
as tt_auth -v INV="'$INV'" -f tests/25_auth.sql 2>&1 | sed -n -E 's/^.*(NOTICE|ERROR):  //p'
echo "== cross-entity writes (tt_app, member of two entities) =="
as tt_app -f tests/27_cross_entity.sql 2>&1 | sed -n -E 's/^.*(NOTICE|ERROR):  //p'
echo "== background-job authorization (tt_worker) =="
as tt_worker -f tests/30_worker.sql 2>&1 | sed -n -E 's/^.*(NOTICE|ERROR):  //p'
echo "== owner-level immutability (tt_owner) =="
superf "$DB" tests/40_owner.sql 2>&1 | sed -n -E 's/^.*(NOTICE|ERROR):  //p'
echo "== CHECK constraints, each on its own (superuser, triggers off) =="
superf "$DB" tests/45_constraints.sql 2>&1 | sed -n -E 's/^.*(NOTICE|ERROR):  //p'
echo "== the claim layer on its own (superuser, BEFORE-insert guards off, rolled back) =="
superf "$DB" tests/47_claim_alone.sql 2>&1 | sed -n -E 's/^.*(NOTICE|ERROR):  //p'
echo "== execution-time four-eyes on its own (superuser injects self-approved requests, tt_app executes) =="
superf "$DB" tests/60_four_eyes_inject.sql
as tt_app -f tests/65_four_eyes_exec.sql 2>&1 | sed -n -E 's/^.*(NOTICE|ERROR):  //p'
echo "== reconciliation detects injected faults (superuser injects, tt_worker detects) =="
superf "$DB" tests/50_fault_inject.sql
as tt_worker -f tests/55_detect.sql 2>&1 | sed -n -E 's/^.*(NOTICE|ERROR):  //p'
echo "ALL PROOFS PASSED"
