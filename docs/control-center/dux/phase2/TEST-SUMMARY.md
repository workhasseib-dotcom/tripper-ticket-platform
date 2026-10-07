# DUX Phase 2 — harness results

68 / 68 cases pass · 132 / 132 checks pass

| Case | Fixture | Viewport | Result | Observed |
|---|---|---|---|---|
| live data v534 (before Travel OS writes): fail-safe states | live-v534 | 375×667 | PASS | P2 UNCLASSIFIED — CHECK · O0 · D6 LIVE |
| target (after data-write list): six questions answered, green where earned | target | 375×667 | PASS | P6 SAFE · O4 · D6 LIVE |
| first viewport 375×560 (target): six answers above the fold | target | 375×560 | PASS | P6 SAFE · O4 · D6 LIVE |
| first viewport 375×560 with 2 owner items (worst case) | owner-present | 375×560 | PASS | P6 SAFE · O1 · D6 LIVE |
| owner action present | owner-present | 375×667 | PASS | P6 SAFE · O1 · D6 LIVE |
| owner stale (as_of older than register) | owner-stale | 375×667 | PASS | P6 SAFE · O2 · D6 LIVE |
| owner unreconciled: unknown register section | owner-unreconciled | 375×667 | PASS | P6 SAFE · O3 · D6 LIVE |
| owner unreconciled: untracked workstream item (input 3) | owner-ws-unref | 375×667 | PASS | P6 SAFE · O3 · D6 LIVE |
| owner item with unknown state counts as open (C1) | owner-bad-state | 375×667 | PASS | P6 SAFE · O1 · D6 LIVE |
| owner_decisions not an array (C1) | owner-nonarray | 375×667 | PASS | P6 SAFE · O0 · D6 LIVE |
| database unreachable (3 failed reads) | unreachable | 375×667 | PASS | P7 SAFE · UNCONFIRMED · O4 · D3 UNREACHABLE |
| database retrying (1 failed read) | unreachable | 375×667 | PASS | P7 SAFE · UNCONFIRMED · O4 · D4 RETRYING |
| revoked access | revoked | 375×667 | PASS | P7 SAFE · UNCONFIRMED · O4 · D2 NOT AVAILABLE · access revoked |
| no db (signed out) | nodb | 375×667 | PASS | none — · none · D1 NOT AVAILABLE |
| production-report query fails | pm-query-fail | 375×667 | PASS | P1d REPORTS UNVERIFIED · O4 · D6 LIVE |
| critical stale workstream | stale-critical | 375×667 | PASS | P6 SAFE · O4 · D6 LIVE |
| sync DEGRADED | sync-degraded | 375×667 | PASS | P6 SAFE · O4 · D6 LIVE |
| sync guard: HEALTHY state with a local-only commit | sync-guard | 375×667 | PASS | P6 SAFE · O4 · D6 LIVE |
| sync HEALTHY but stale | sync-stale | 375×667 | PASS | P6 SAFE · O4 · D6 LIVE |
| clock skew | skew | 375×667 | PASS | P6 SAFE · O4 · D6 LIVE |
| current unsafe mutation | unsafe | 375×667 | PASS | P1 UNSAFE · O4 · D6 LIVE |
| unclassified report | reported | 375×667 | PASS | P2 UNCLASSIFIED — CHECK · O4 · D6 LIVE |
| watermark race (input 1): report 30 s before classified_at | watermark-race | 375×667 | PASS | P2 UNCLASSIFIED — CHECK · O4 · D6 LIVE |
| event-level classified_at (input 5) | event-classified | 375×667 | PASS | P6 SAFE · O4 · D6 LIVE |
| event-level classified_at in the future (input 5) | event-classified-future | 375×667 | PASS | P2 UNCLASSIFIED — CHECK · O4 · D6 LIVE |
| roll-off (input 2): old classified report | rolloff-old-classified | 375×667 | PASS | P6 SAFE · O4 · D6 LIVE |
| roll-off (input 2): unclassified report outside latest-60 | rolloff-unclassified | 375×667 | PASS | P2 UNCLASSIFIED — CHECK · O4 · D6 LIVE |
| report without `at` (input 2) | report-no-at | 375×667 | PASS | P2 UNCLASSIFIED — CHECK · O4 · D6 LIVE |
| window open, matching window_id | window-report | 375×667 | PASS | P1b WINDOW OPEN · O4 · D6 LIVE |
| window open, mismatched window_id | window-report-mismatch | 375×667 | PASS | P2 UNCLASSIFIED — CHECK · O4 · D6 LIVE |
| window open, foreign lane without window_id (C2) | window-foreign-lane | 375×667 | PASS | P2 UNCLASSIFIED — CHECK · O4 · D6 LIVE |
| window open, holder lane without window_id, rule not adopted (C2) | window-holder-no-id | 375×667 | PASS | P1b WINDOW OPEN · O4 · D6 LIVE |
| window open, no window_id after rule adoption (C2) | window-no-id-adopted | 375×667 | PASS | P2 UNCLASSIFIED — CHECK · O4 · D6 LIVE |
| window open, no reports | window-open-idle | 375×667 | PASS | P3 WINDOW OPEN · O4 · D6 LIVE |
| window closed 5 min ago, in-window report pending (grace) | window-closed-grace | 375×667 | PASS | P1c WINDOW CLOSED · CLASSIFYING · O4 · D6 LIVE |
| window closed 20 min ago, report still pending | window-closed-late | 375×667 | PASS | P2 UNCLASSIFIED — CHECK · O4 · D6 LIVE |
| window closed, no structured bounds (C3) | window-closed-no-bounds | 375×667 | PASS | P2 UNCLASSIFIED — CHECK · O4 · D6 LIVE |
| safety WINDOW_OPEN without a lock window | conflict | 375×667 | PASS | P4 CONFLICT · O4 · D6 LIVE |
| path without codes | path-nocode | 375×667 | PASS | P6 SAFE · O4 · D6 LIVE |
| features: default view, three evidence changes, state separate from % | target | 375×667 | PASS | P6 SAFE · O4 · D6 LIVE |
| features: filter TRANSFER | target | 375×667 | PASS | P6 SAFE · O4 · D6 LIVE |
| features: show all | target | 375×667 | PASS | P6 SAFE · O4 · D6 LIVE |
| features: null % / invalid / delta mismatch | features-edge | 375×667 | PASS | P6 SAFE · O4 · D6 LIVE |
| features: mirror incomplete | features-incomplete | 375×667 | PASS | P6 SAFE · O4 · D6 LIVE |
| features: desktop matrix | target | 1280×900 | PASS | P6 SAFE · O4 · D6 LIVE |
| Arabic bidi by script (N5) | target | 375×667 | PASS | P6 SAFE · O4 · D6 LIVE |
| roadmap labels + RTL | target | 375×667 | PASS | P6 SAFE · O4 · D6 LIVE |
| 320 px: no horizontal scroll | target | 320×640 | PASS | P6 SAFE · O4 · D6 LIVE |
| 320 px dark mode, owner present | owner-present | 320×640 dark | PASS | P6 SAFE · O1 · D6 LIVE |
| dark mode 375 target | target | 375×667 dark | PASS | P6 SAFE · O4 · D6 LIVE |
| privacy (input 4): masked in DOM, repo path + branch kept | privacy | 375×667 | PASS | P6 SAFE · O4 · D6 LIVE |
| privacy on today's data: last_window.authorized never rendered | live-v534 | 375×667 | PASS | P2 UNCLASSIFIED — CHECK · O0 · D6 LIVE |
| v2 expected render (preview): NEEDS YOUR DECISION (2) + sync DEGRADED | target-v2 | 375×667 | PASS | P6 SAFE · O1 · D6 LIVE |
| LIVE v543 after the batch (W1 read-back) | live-v542 | 375×667 | PASS | P6 SAFE · O1 · D6 LIVE |
| OWNER FIX: unsafe Production → owner line neutral, never green, never "action" | unsafe | 375×667 | PASS | P1 UNSAFE · O4 · D6 LIVE |
| OWNER FIX: window open with report → owner neutral | window-report | 375×667 | PASS | P1b WINDOW OPEN · O4 · D6 LIVE |
| OWNER FIX: window open idle → owner neutral | window-open-idle | 375×667 | PASS | P3 WINDOW OPEN · O4 · D6 LIVE |
| OWNER FIX: sync degraded → owner neutral | sync-degraded | 375×667 | PASS | P6 SAFE · O4 · D6 LIVE |
| OWNER FIX: database unreachable → owner neutral | unreachable | 375×667 | PASS | P7 SAFE · UNCONFIRMED · O4 · D3 UNREACHABLE |
| POLISH: null feature state chip hidden in collapsed summary, kept in Details | target | 375×667 | PASS | P6 SAFE · O4 · D6 LIVE |
| PRE-PUBLISH current data (v548) | live-v548 | 375×667 | PASS | P6 SAFE · O1 · D6 LIVE |
| OWNER FIX M1: public booking ON · NOT AUTHORIZED → owner line neutral | book-on-unauthorized | 375×667 | PASS | P6 SAFE · O4 · D6 LIVE |
| PRE-PUBLISH current data (v551) | live-v551 | 375×667 | PASS | P6 SAFE · O1 · D6 LIVE |
| v2 after push: sync HEALTHY, owner card unchanged | target-v2-synced | 375×667 | PASS | P6 SAFE · O1 · D6 LIVE |
| v2 fail-safe: open items omitted from owner_decisions | target-v2-sec-excluded-wrong | 375×667 | PASS | P6 SAFE · O3 · D6 LIVE |
| v2 today (v538, before the batch) | live-v538 | 375×667 | PASS | P2 UNCLASSIFIED — CHECK · O0 · D6 LIVE |
| L2: flagged workstream without production_mutation_at, recent updated_at | ws-report-no-time | 375×667 | PASS | P2 UNCLASSIFIED — CHECK · O1 · D6 LIVE |
| v2 privacy: preview snapshot DOM scan incl. owner handle | target-v2 | 375×667 | PASS | P6 SAFE · O1 · D6 LIVE |

## Failed checks

none
