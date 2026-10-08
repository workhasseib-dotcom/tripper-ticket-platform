# CODEX INDEPENDENT REVIEW — T1-INF-RO 85482f5f — REVIEW_STOP (owner relay)

- Received in the controller chat: 2026-10-08T~18:18Z (owner relay of the Codex result).
- Evidence state: REPORTED_BY_OWNER_RELAY. The review file is on the owner machine. The controller has NOT read or hashed it.
- Acceptance state: NOT_ACCEPTED.
- This record unlocks no gate. It authorizes no Production write, deployment or Owner GO.

## Verbatim text

```
CODEX — INDEPENDENT REVIEW RESULT: REVIEW_STOP

Candidate: T1-INF-RO
Full SHA: 85482f5f15f145a49fda725a68219dc405e6979b
Base: SEATS-S1 951fad32
Acceptance: NOT_ACCEPTED

Independent checks passed:
- T1 checks: 59/59
- Booking-status checks: 40/40
- Pure classification checks: 13/13
- Evidence hashes: 16/16
- Candidate worktree clean.

BLOCKING FINDING:
Missing/empty infant input is normalized to zero before the infant guard.
The handler also converts non-scalar input to an empty string.

Independent guard probe confirms:
- missing infant key → AUTO_CONFIRMED retained;
- explicit integer zero → prior behavior retained;
- null or one infant → REQUEST_ONLY.

Passing tests do not close this gap: the suite treats an absent key as a non-infant case.

REQUIRED SUCCESSOR:
Lane C must distinguish explicit verified zero from unknown new input.
Missing, empty, null and non-scalar input must not become automatically
confirmable by default.

Preserve documented historical sealed-evidence omission semantics separately.
Do not indiscriminately reinterpret all historical bookings.

Add boundary tests covering raw input → normalization → classification,
and downstream enforcement where applicable.

Preserve 85482f5f unchanged. Freeze and review a separate successor.

Lane B must keep final Phase D / W-RUNTIME pins pending and bind the probe
to the corrected reviewed successor. Continue independent preparation.

Evidence:
D:\product-delivery-control\reviews\T1-INF-RO-85482f5f-INDEPENDENT-REVIEW.md

No operational gates unlocked.
No product code or Production was modified.
No test server was started.

Prepared for Travel OS execution.
```

## Controller actions (tool evidence: trigger ids)

- Lane B: the full-scope slot grant trig_019yKjqskC3xYkGQf6xhj2b2 was DISABLED at 18:18:38Z, before its 18:20:00Z fire time, because it bound the probe to 85482f5f.
  - It was replaced by trig_012cQP4Jfwp7HuiSSfCVtw66 (run_once 18:21:00Z): a REDUCED scope covering only target-independent runs. These are (A) the in-slot re-run of the 10ee79e2 tooling-unit and (B) the epd13 zero-infant baseline.
  - The probe clone test and the probe-branch tooling-unit wait for the corrected successor's freeze.
  - Pins stay PENDING. No Phase D re-stage.
- Lane C: trig_01UsJxpPrGGtkHXUMe5bkMiM (run_once 18:21:00Z) orders the corrected successor. Its requirements:
  - explicit verified 0 ≠ unknown new input; missing / empty / null / non-scalar → REQUEST_ONLY;
  - A2 historical sealed semantics preserved separately;
  - raw → normalization → classification → downstream boundary tests, plus normalize-to-zero mutants;
  - 85482f5f unchanged; freeze once; a Codex handoff section.
  - The attestation-only path of trig_01Y6Uw65b21u4n55PVJWk3vY is superseded.
- Lane E: trig_01QxW5xqxqmnsGKCdWFEfqpV (run_once 18:21:00Z).
  - Post the 85482f5f findings now, and attempt an independent reproduction of missing-key → AUTO_CONFIRMED (static read and unit level).
  - Then review the successor as a delta, with the full input-class boundary.
