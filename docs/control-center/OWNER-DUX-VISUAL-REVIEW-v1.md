# OWNER VISUAL REVIEW — DUX PREVIEW (received ~17:48Z, 2026-10-07)

Verdict: OPTION B — ONE NARROW REQUIRED FIX. Reviewed on desktop, mobile 390 px, light, dark and the unsafe Production scenario.
The visual architecture is APPROVED (hierarchy, mobile layout, System Feature Completion matrix, Path to Live, progressive
disclosure). Do NOT redesign or reopen the DUX architecture.

Required pre-live fix: replace "NO OWNER ACTION REQUIRED" with "NO OWNER DECISION REQUIRED" when the reconciled owner-decision list is
empty. With a current unsafe Production mutation, an open Production window requiring classification, or a materially degraded
control state, the owner-decision line may stay visible but must not imply that no action is required overall — neutral presentation.

Pre-publish data verification: run the final page against CURRENT dashboard data (not the static v543 preview); D-AGREE and
SEC-1-ORDER are closed.

Non-blocking polish: suppress the NOT RECORDED chip in the collapsed feature summary when state is null; keep "state not recorded"
in Details; never infer a state.

Gate: apply the narrow fix → independent reviewer verifies only the delta + unsafe / window / degraded scenarios → present the
corrected smoke result. No new full DUX design cycle. Do NOT replace the live dashboard until that narrow review passes.

## Applied (Travel OS, 17:55Z)

- index.html f43368e0… → 752131a443ee77098a47015dd397ffc191a4bd3076baa40a178d246d0eb05cf1 (3 hunks: O4 wording; owner card neutral
  when any of PRODUCTION / CONTROL SYNC / DATA FRESHNESS is not OK; null state chip omitted from collapsed summary only).
- Harness 66/66 cases, 128/128 checks: new tests for unsafe / window open with report / window idle / sync degraded / unreachable /
  polish (all fail on the old page, pass on the new); current data v548: owner card = PI-INTERIM-OPS + DUX-PREVIEW (PI-INTERIM-OPS was
  raised 17:41Z, after the preview snapshot — so "DUX-PREVIEW only" no longer holds); D-AGREE / SEC-1-ORDER not shown.
- Independent delta review: running (DUX-PHASE2-DELTA-REVIEW-v1.md when done).
