# CONSOLIDATED OWNER DECISIONS — CASH COLLECTION × CUSTOMER COMMUNICATIONS × PAY-W1 (v1, 2026-10-08T19:56Z)

**Purpose.** The owner directive of ~19:54Z: "Consolidate cash questions OQ-10–OQ-12 with my communications session and PAY-W1 decisions before requesting duplicate answers."

**Scope.** This sheet only maps the overlaps. The controller is NOT asking these questions separately and is NOT dispatching to the owner-managed communications session.

**Evidence states:**
- Controller questions: from Lane E / Lane F events (AGENT_DIRECT).
- Communications-session items: from that session's own status summary only (REPORTED_BY_SESSION). The controller has not read its artifact.

## A. Controller-side open questions (cash collection, G16)

| Id | Question | Blocks | Overlaps with |
|---|---|---|---|
| OQ-10 | When Ops records a driver collection, the customer receives the payment_received message, possibly TWICE (payment.collected_offline + payment.received both map to it: comms Mappings.php:33 / :184). Keep one, suppress, or de-duplicate? | COD WRITE (comms mapping) | Comms session: final EN / AR copy sign-off; "which Wave-1 payment states to enable" |
| OQ-11 | Who may OPEN a collection dispute (marks the payment PENDING_RECONCILIATION)? Operations, Finance, or both. Finance alone decides. | COD WRITE (open-dispute action) | PAY-W1 policy values (who handles payment exceptions) |
| OQ-12 | No Production user holds travelhub_operations or travelhub_finance (SEC-1 2026-10-07 listing). Who will hold them? Assignment is an owner-gated Production write; a proposal is being prepared (Lane F, trig_01D6iAR2qRypC6yJMwRV3P1m). | Wave-1 reliance on COD | PAY-W1 (who collects / reconciles); SEC-1 2FA (W-SEC1-2FA-1) |

## B. Communications-session decisions (owner-managed; as summarized by that session, ~19:40Z)

1. Confirmation-token contract.
2. Two-field pricing model.
3. PAY-W1 policy values and per-state applicability.
4. Which Wave-1 payment states to enable.
5. Higher-resolution logo source.
6. Final EN / AR copy sign-off.

## C. PAY-W1 (G16) — decided so far (DECISIONS rows)

- **OWNER-COD-DRIVER-COLLECTS:** the driver collects.
- **OWNER-COD-OQ4-OQ5-OQ9:**
  - PAID when Ops records the collection;
  - Operations role only;
  - Finance-approved linked corrections;
  - a DISPUTED / PENDING_RECONCILIATION marker that blocks reliance on PAID;
  - never delete or overwrite.
- **Fail-closed defaults** (Lane E agreed): cod_cash only; EUR only; no over-collection or second collection; COMPLETED / CLOSED jobs only; system receipt key; time bounds.

## D. Suggested single answer set (owner chooses; one pass covers A + B3 / B4 + C)

- **Payment states (B4)** ↔ **OQ-10.** The states enabled for Wave 1 decide whether the "payment received" message exists at all for a driver collection.
- **PAY-W1 values (B3)** ↔ **OQ-11 / OQ-12.** The same policy names who opens a dispute and who holds the Operations / Finance roles.
- **Copy sign-off (B6)** ↔ **OQ-10.** It covers the wording of any collection message, and the INFANTS_MISSING message (copy gap from Lane V / Lane C).

**Copy gaps raised by the build lanes** (to include in the owner's copy pass): INFANTS_MISSING ("enter the number of infants (0 if none)") in EN / AR; and the existing rows 7a–7h.
