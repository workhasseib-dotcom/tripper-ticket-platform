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

cleanup() { $SUPER "dropdb --if-exists $DB" >/dev/null 2>&1 || true; }
trap cleanup EXIT

$SUPER "createdb $DB"
superf "$DB" 00_roles.sql
super "$DB" "ALTER ROLE tt_app PASSWORD '$PW'; ALTER ROLE tt_worker PASSWORD '$PW'; GRANT CREATE ON DATABASE $DB TO tt_owner; REVOKE ALL ON DATABASE $DB FROM PUBLIC; GRANT CONNECT ON DATABASE $DB TO tt_app, tt_worker, tt_reporting;"
superf "$DB" 01_schema.sql
superf "$DB" 02_seed.sql

echo "== money integrity (tt_app) =="
as tt_app -f tests/10_money.sql 2>&1 | sed -n -E 's/^.*(NOTICE|ERROR):  //p'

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
RC=$(q $F1 "SELECT count(*) FROM tt.v_refund_reconciliation;")
[ "$RC" = 0 ] && echo "PASS  C4 reconciliation clean after concurrent runs" || { echo "FAIL  C4 reconciliation $RC"; exit 1; }
rm -f /tmp/c[123][ab]*.$$

echo "== database security (tt_app) =="
as tt_app -f tests/20_security.sql 2>&1 | sed -n -E 's/^.*(NOTICE|ERROR):  //p'
echo "== background-job authorization (tt_worker) =="
as tt_worker -f tests/30_worker.sql 2>&1 | sed -n -E 's/^.*(NOTICE|ERROR):  //p'
echo "== owner-level immutability (tt_owner) =="
superf "$DB" tests/40_owner.sql 2>&1 | sed -n -E 's/^.*(NOTICE|ERROR):  //p'
echo "ALL PROOFS PASSED"
