# CODEX HANDOFF — T1-CAP-INF (for the owner to relay; prepared 2026-10-08T21:10Z)

**This note authorizes nothing.** It is the controller's summary for an independent Codex review. REVIEW_GO is not acceptance. No Production change, deployment or Owner GO.

## Exact candidate

| Item | Value |
|---|---|
| Candidate | `57c340f8546ad0e83f248e0e304dbeed5f24c5a8`, tree `c02277ff3ebc8f9500b3212a4253561f1a6c3a14` |
| Review unit | `adca50065a1fa29ebefdcd8aa4116a1a9c3012f0..57c340f8` (8 commits; branch transfer/t1-cap-inf; worktree D:/travelhub-platform-worktrees/transfer-t1-cap-inf) |
| Base | adca5006 = SEATS-S1 951fad32 + #105. Payload identical to Phase D 10ee79e2. |
| Pack | travelhub-booking-status/T1-CAP-INF-PACK.md sha256 9db15f50… (section 0 = Codex handoff) |
| SUMS | travelhub-booking-status/T1-CAP-INF-SHA256SUMS sha256 dfd04ffc… (19 entries) |
| Freeze record | D:/travelhub-production-gates/t1-cap-inf/00-T1-CAP-INF-FROZEN.md sha256 97c8e1c7… |
| Exact-candidate test outputs | D:/travelhub-production-gates/t1-cap-inf/freeze-57c340f8/ (OUTPUT-SHA256SUMS 6ad6eda2…) |
| Zero-flow report | D:/travelhub-production-gates/t1-cap-inf/T1-ZERO-FLOW-REPORT.md sha256 f55c3ebf… |

## Payload rows vs 10ee79e2

| Row | Change |
|---|---|
| 28 TIV (TIV-CAP-INF, commit 7fafc230) | 4fd2e8d4 (historical pin) → 4ebd9f6de7867d99008ac48d5ea0c182bfec098f6896963bdd49aae62911457c |
| 29 T1 handler | 87e8eb1c → c58606b13cdadc42fe931adfe9065e15e471f70fb48708c9d2b26e96857d36d9 |
| NEW T1Decision.php | ab86d1233f629494dc3812719dbc5c0742e9ec8607c4cbdab6db1bf4d2990410 |
| The other 27 rows | Byte-identical, including every booking-status row and CONTRACTS f158a810 |

## Owner rules to verify

- A lap infant takes 0 seats in every category. NO fractional weight. A dedicated infant seat takes 1.
- Category limits and Red Sea rules are unchanged.
- The infant count is mandatory: the form field starts empty and is required. Missing / empty / null / non-scalar input → a correction form error, never 0. Invalid input → a form error. An explicit 0 is a known zero.
- No blanket infant hold anywhere.
- ONE shared decision `T1Decision::decide()` serves both the preview and the final booking.

## Independent review so far

**Lane E: booking-e-review-t1-cap-inf-20261008T204143Z = REVIEW_GO_CONDITIONAL** (unit + regression level). It was reproduced at the exact candidate: all suites, 24/24 mutants, 13967/13967 regression, plus Lane E's own 4800-case oracle.

Conditions:
- **TC-1 (BLOCKING for acceptance):** an e2e on 11.4.13 under the slot.
  - The first e2e run (t1-cap-inf-e2e-results-20261008T210100Z): legacy / upgrade / A3 / SEATS PASS.
  - The T1 chains failed on STALE harness inputs (no infants field → a correct form error), and A2-4 expects the superseded 0.25 weighting. No product defect was found.
  - A test-only harness successor is ordered, then a re-run.
- **TC-2:** page-cache purge for cached pre-change T1 forms (a cached pre-filled "0" would be accepted as an explicit zero).
- **TC-3:** only the T1 path is fixed. G4 (F-G4), REST, channel import and quote conversion (ENTRY-ZERO-1) are open.
- **TC-4 / TC-5:** G4 must pass the handler's exact facts and the full whitelist to decide().

## What to attack (suggested)

1. Any path that reaches an AUTO_CONFIRMED status with a missing / defaulted infant count: form, replay, cart / checkout (classic + Store API), sealed request.
2. Any remaining fractional / weighted infant logic (TIV, capacity helpers, vehicle offers).
3. preview ≠ final divergence: a second code path that bypasses `T1Decision::decide()`.
4. The deliberate pin changes (pack §7): are they limited to what the rule change requires?
5. The scope claim "ONLY-IF". Confirm the out-of-scope zero points are not silently trusted downstream:
   - TransferQuoteRequest.php:77;
   - RestServer.php:70;
   - GenericChannelPayloadParser.php:61;
   - QuoteLineBookingAdapter.php:72;
   - G4 T1Handoff.php:46 (being fixed by Lane V).
6. Untrimmed input (Lane B observation): decide(' 0 ') → INVALID. The handler trims; G4 must trim too.
