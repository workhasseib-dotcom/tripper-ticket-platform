-- CROSS-ENTITY WRITES — runs as tt_app after fin1 has become ACTIVE in entity B (E6).
\set ON_ERROR_STOP 1
\set A '''aaaaaaaa-0000-0000-0000-000000000001'''
\set B '''bbbbbbbb-0000-0000-0000-000000000002'''
\set FIN1 '''a0000000-0000-0000-0000-00000000f001'''
\set FIN3 '''a0000000-0000-0000-0000-00000000f003'''
-- fin1 is an ACTIVE member of both A and B; fin3 is SUSPENDED in A and ACTIVE in B.
-- Working in B, fin1 updates fin3's membership: only the B row may change (UPDATE USING + WITH CHECK),
-- never fin3's suspended membership in A.
SET app.business_entity_id = :B; SET app.user_id = :FIN1;
UPDATE tt.membership SET status = 'ACTIVE' WHERE user_id = :FIN3;
SELECT tt_test.expect_fail($q$UPDATE tt.membership SET status = 'SUSPENDED'$q$, '%own membership%',
       'X1 a no-WHERE status update in B reaches fin1''s own B row and is refused as a whole');
SET app.business_entity_id = :A;
SELECT string_agg(id::text || status, ',' ORDER BY id) AS a_before FROM tt.membership WHERE business_entity_id = :A \gset
SET app.business_entity_id = :B;
UPDATE tt.membership SET status = 'ACTIVE';   -- no WHERE: the SELECT policy does not apply; only UPDATE USING/WITH CHECK scope it
SELECT tt_test.check(true, 'X1 a no-WHERE status update in entity B succeeds (it can only reach B rows)');
SET app.business_entity_id = :A;
SELECT tt_test.check((SELECT string_agg(id::text || status, ',' ORDER BY id) FROM tt.membership WHERE business_entity_id = :A) = :'a_before',
       'X1 ... and leaves every membership of entity A exactly as it was');
SELECT tt_test.check((SELECT status FROM tt.membership WHERE user_id = :FIN3 AND business_entity_id = :A) = 'SUSPENDED',
       'X1 working in entity B never changes a membership of entity A (fin3 stays SUSPENDED in A)');

-- X2 working in entity A, a user cannot revoke (write) even their OWN session in entity B
SET app.business_entity_id = :A; SET app.user_id = :FIN1;
WITH u AS (UPDATE tt.session SET revoked_at = now() WHERE business_entity_id = :B RETURNING 1)
SELECT tt_test.check((SELECT count(*) FROM u) = 0, 'X2 writes are scoped to the current entity, even for one''s own rows');
SELECT tt_test.check(EXISTS (SELECT 1 FROM tt.session WHERE user_id = :FIN1 AND business_entity_id = :B AND revoked_at IS NULL),
       'X2 ... the own session in B is still live (readable as an own row, not writable from A)');
