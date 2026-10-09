# OI-P4 — Conflicting infant counts (1 or more): audited hold-and-correction workflow (v1)

Prepared by the controller, 2026-10-09T13:35Z, at the owner's request. **OI-P4 is UNRESOLVED.** No option is approved or assumed.

**Withdrawal.** The controller's 13:30Z recommendation of option (a) is withdrawn. Its reasoning was wrong: lap infants taking zero seats does not establish that conflicting booking and request counts are correct. A conflict means at least one of the two records is wrong, and the count is a mandatory booking fact (owner infant rule).

## The case

- A transfer booking line stores **1 or more infants**.
- The original request evidence says a **different** number. For example, the booking says 2 and the request said 1, or the booking says 1 and the request said 0.
- Today's specification (addendum doc 8508a718, §2):
  - The evidence provider (U2p) answers **null** for that line.
  - The M13 consumer does **not** consult the provider when the count is 1 or more.
  - So the job **progresses to dispatch on the stored booking count**, with no flag. Nothing records that the two disagree.

## Proposed workflow — hold, verify, audited correction, release

1. **Detect, policy-neutral.** U2p reports a distinct outcome, `COUNT_MISMATCH`, carrying both values. It no longer folds this into a generic null, so it stays distinguishable from "unreadable" or "absent". The provider stays **read-only**.
2. **Hold.** The M13 consumer treats `COUNT_MISMATCH` for counts of 1 or more like the existing zero-mismatch rule (BC-3, `EVIDENCE_MISMATCH`):
   - the job is **held**, not dispatched, not cancelled;
   - the booking itself is **not changed**.
3. **Ops queue.** The held job appears in the Ops held list with:
   - booking, order and line references;
   - the booking count and the request count;
   - the pickup date and time, so that urgent cases are visible.
4. **Verify.** Ops confirm the correct count with the customer or agent through the existing channels. Nothing is changed automatically.
5. **Audited correction.**
   - Ops record the verified count with the existing audited, append-only correction path, `recordInfantCount`, extended to this class.
   - It records who, when, the old value, the new value and a reason.
   - Nothing historical is rewritten (owner rule: no rewrite, no backfill).
   - Who may correct is **A6 / LC-4**, still open.
6. **Re-check and release.**
   - The job is re-projected with the corrected count.
   - **Lap infants** add no seats, but a correction that adds a **dedicated Infant Seat** (1 seat) can exceed the vehicle. Capacity is re-checked under the existing rules, and if it no longer fits, the existing reassignment path applies.
   - Then the job is released for dispatch.
7. **Price.** The transfer engine does not read the infant count; this is verified for T1 (S-T1 supplement). Whether any other extra (for example a seat surcharge) depends on it is **not verified**.

## Impact if chosen

| Area | Impact |
|---|---|
| U2p (provider) | Distinct `COUNT_MISMATCH` outcome instead of null. Small, read-only. **Recommended in every case**, as engineering: it keeps all three options open without rebuilding the provider later |
| U3 / M13 consumer | Consult the provider for counts ≥1 and hold on mismatch. A successor to the frozen 1653bc7f, with tests and review |
| Correction path | `recordInfantCount` accepts the mismatch class; audit fields as above |
| Operations | Every mismatch needs a manual check before dispatch. The volume is **unknown**: no Production count has been read (that would need a separately authorized read-only query) |
| Customer | A held booking close to pickup needs fast Ops handling. Late holds are an operational risk to plan for |
| Dependencies | A6 / LC-4: someone must be allowed to correct. A5: existing open jobs re-projected so they get the same check |

## The options

- **(a) Out of scope:** progresses on the booking count; the conflict is invisible.
- **(b) Audit flag without a hold:** detect and record, and dispatch continues. Needs a separate reviewed writer, because the provider is read-only.
- **(c) Hold and audited correction:** the workflow above.

## Blocking

- **Local work:** NOT blocked.
  - S2 can be built.
  - U2p can be built with the policy-neutral `COUNT_MISMATCH` outcome.
  - Lane E's build-gate re-mark (in progress) will confirm whether OI-P4 blocks any build.
- **Deployment:** must be decided before U3 / Public Booking ON. The consumer behaviour differs between (a), (b) and (c).

No Production write, deployment, activation, acceptance, pin promotion or Owner GO is authorized. Prepared for Travel OS execution.
