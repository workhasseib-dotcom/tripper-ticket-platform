-- PRE-LOGIN PATH — runs as tt_auth (the auth module's own pool)
\set ON_ERROR_STOP 1
\set A '''aaaaaaaa-0000-0000-0000-000000000001'''
\set B '''bbbbbbbb-0000-0000-0000-000000000002'''
\set FIN1 '''a0000000-0000-0000-0000-00000000f001'''
\set FIN2 '''a0000000-0000-0000-0000-00000000f002'''
SELECT tt_test.check((SELECT count(*) FROM tt.auth_lookup('fin1@a.test')) = 1, 'A1 exact e-mail lookup finds the account');
SELECT tt_test.check((SELECT count(*) FROM tt.auth_lookup('%')) = 0
                 AND (SELECT count(*) FROM tt.auth_lookup('FIN1@A.TEST')) = 0
                 AND (SELECT count(*) FROM tt.auth_lookup('')) = 0,
       'A1 no wildcard, case-fold or empty-string matches (app normalises e-mail first)');
SELECT tt_test.expect_fail('SELECT * FROM tt.session', '%permission denied%', 'A2 the auth pool cannot read tables directly');
SELECT tt_test.expect_fail('SELECT * FROM tt.user_credential', '%permission denied%', 'A2 the auth pool reads credentials only via auth_lookup');
SELECT tt_test.check(tt.create_session(:FIN1, :A, repeat('h', 64), interval '8 hours', false) IS NOT NULL,
       'A3 create_session mints a session for an active, non-privileged member without MFA');
SELECT tt_test.expect_fail(format($q$SELECT tt.create_session(%L, %L, repeat('p',64), interval '8 hours', false)$q$, :FIN2, :A),
       '%requires verified MFA%', 'A3 a privileged membership cannot get a session without verified MFA');
SELECT tt_test.check(tt.create_session(:FIN2, :A, repeat('q', 64), interval '8 hours', true) IS NOT NULL,
       'A3 a privileged membership with verified MFA gets a session');
SELECT tt_test.expect_fail(format($q$SELECT tt.create_session(%L, %L, repeat('x',64), interval '8 hours', false)$q$, :FIN1, :B),
       '%no active membership%', 'A4 create_session refuses an entity the user does not belong to');
SELECT tt_test.expect_fail($q$SELECT tt.create_session('a0000000-0000-0000-0000-00000000d001', 'aaaaaaaa-0000-0000-0000-000000000001', repeat('y',64), interval '8 hours', false)$q$,
       '%no active membership%', 'A4 create_session refuses a disabled user');
SELECT tt_test.expect_fail($q$SELECT tt.create_session('a0000000-0000-0000-0000-00000000f003', 'aaaaaaaa-0000-0000-0000-000000000001', repeat('z',64), interval '8 hours', false)$q$,
       '%no active membership%', 'A4 create_session refuses a suspended membership');
SELECT tt_test.expect_fail(format($q$SELECT tt.create_session(%L, %L, repeat('w',64), interval '30 days', false)$q$, :FIN1, :A),
       '%invalid session lifetime%', 'A4 session lifetime is capped (7 days absolute)');
