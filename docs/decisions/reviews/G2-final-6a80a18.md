# G2 Final Security Review of `6a80a18` and follow-up

- Reviewer: independent (not the writer); proofs 149/149; own attacks; 6 new-control mutants
- Verdict on `6a80a18`: **BLOCK** — 0 critical, 1 block

| ID | Finding | Resolution (branch `phase0/money-fix-3`) |
|---|---|---|
| B-1 | `create_session` MFA refusal failed open on a NULL flag; "verified" accepted without enrolled MFA; token hash only length-checked; 6 new-control mutants survived | All arguments required (fail closed); verified-without-enrolment refused; `IS NOT TRUE`; 64-hex hash; tests A5–A7; the 6 mutants (and an INVITED→SUSPENDED mutant) are now caught |

Notes applied: invitation consent (`invite_member` / `accept_invite` definers, app cannot
insert or activate memberships, cannot change its own status — S8); `record_reauth`
definer, forward-only (A6, S7); reserved audit action names (S5); lower-case e-mail CHECK;
ARCHITECTURE drift fixed; binding rows for privilege-gained-mid-session and the auth-pool
import boundary; Batch 1 option to derive the actor from the session token.

Writer's mutation run on the follow-up: 8 mutants — 7 caught; 1 equivalent (restoring the
old `NOT p_mfa_verified` form is unreachable because NULL arguments are refused first).
Clean run: 168/168.
