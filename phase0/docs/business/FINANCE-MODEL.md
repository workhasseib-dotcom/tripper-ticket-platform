# Finance Model

## 1. Money representation (non-negotiable)

- Amount = `bigint` **minor units** + `char(3)` ISO 4217 currency code, always together.
- Minor-unit exponent comes from the `currency` table (e.g. EGP 2, EUR 2, KWD 3, JPY 0).
  Never assume 2.
- No floats anywhere (DB, TypeScript, JSON). TypeScript `Money` type uses `bigint`;
  JSON transport uses strings for amounts (`"125000"`), parsed by Zod.
- Percentages/rates as **basis points** (`int`, 1 bp = 0.01%). Markups and commissions
  computed with explicit rounding mode (half-even by default, per agreement override),
  applied once at the line level, never on aggregates.
- Arithmetic across currencies is a type error. Conversion only via an explicit
  `fx_snapshot` (rational: numerator/denominator bigints) recorded on the result.
  Conversion accounts for the **different minor-unit exponents** of the two currencies
  (e.g. KWD 3 → EUR 2): `target_minor = round(source_minor × num × 10^target_exp ÷ (den ×
  10^source_exp))`, one rounding, half-even.
- JSONB money uses `{"minor": "<integer string>", "currency": "XXX"}`.

## 2. Tracked quantities

gross_revenue, supplier_cost, gross_margin, commission (receivable from suppliers),
affiliate_payable, partner_payable, settlements, refunds, adjustments.

## 3. Ledger approach

`financial_entry` is **append-only** (UPDATE/DELETE revoked from runtime roles and
rejected by trigger; `amount_minor > 0`; `reversal_of` unique). Corrections are reversal
entries plus a new entry; `adjustment_reason = 'correction'` is used only for ledger
corrections that have no original entry to reverse (e.g. a bank charge). Refund entries reference their `payment_record`. Payables carry
`due_on`; settlement entries reference the payable via `settles_entry_id`, and
status is **derived** (never stored). Partner/affiliate payables: outstanding = amount −
Σ effective settlements, or 0 once reversed; a reversed payable is REVERSED and excluded from
open/overdue payables and payouts. **Supplier payables** (`supplier_cost`,
`supplier_payable`) are evaluated per booking line and supplier: **supplier line balance**
= Σ amount of the line's effective (unreversed) supplier payables − Σ effective
settlements that reference any supplier payable of that line (settlements of payables
reversed later still count) + Σ effective `supplier_recovery` adjustments of the line.
"Effective" = not a reversal and not reversed (ERD §12). Open/overdue status of supplier
payables uses this balance. A negative balance (we paid the hotel more than the final
supplier charge) is shown as a **"supplier refund due"** risk and recovered in MVP 1 only
through a four-eyes adjustment with `adjustment_reason = 'supplier_recovery'`: it must
carry the `booking_line_id`, be in the line's cost currency (trigger), and be ≤ −(current
balance) at decision time under the booking lock. The hotel's refund cash is recorded by
this adjustment only — **never** as a `payment_record` `in` (which would inflate the
customer's net received). Never netted silently.
Reversal rows are never payables and can never themselves be reversed. This feeds the
dashboard "overdue payables" and "supplier refund due" risks.
Entries are created by domain events, per booking line, according to the line's
`revenue_model_code`:

| Revenue model of booking line | Entries on booking confirmed |
|---|---|
| `NET_RATE_MARKUP`, `SERVICE_MARGIN` (always `collected_by_us`) | `gross_revenue` (sell) + `supplier_cost` (cost, with `due_on`) |
| `BOOKING_COMMISSION` | `commission_receivable` = `cost_minor × commission_bp` in **cost currency** (cost = supplier **gross** price) + `gross_booking_value_memo` (memo, **not** revenue). If `collected_by_us`: also `supplier_payable` = gross − commission (commission settled by netting). If `pay_at_hotel`: the hotel pays our commission |
| `CORPORATE_SERVICE_FEE`, `CONTRACTING_REVENUE`, `DISTRIBUTION_REVENUE` | `gross_revenue` (fee) only |
| *any model* + booking attributed to an affiliate/partner with an ACTIVE agreement | additionally `affiliate_payable` / `partner_payable` per agreement (pending until eligible) |

**Commissionable lines:** markup is forbidden (`sell = cost` converted at the line's FX
snapshot), enforced by the `quote_line` trigger using the offer's `rate_type`. Commission
= half-even(`cost_minor × commission_bp ÷ 10000`) in cost currency. For these lines
`cost_in_sell_minor` = (gross − commission) converted, so the option margin = the
commission. `pay_at_hotel` is allowed **only** for commissionable lines (DB CHECK); the
quote shows each option's pay-at-hotel total. `AFFILIATE_MARGIN` is a reporting
view (margin after affiliate payable), not a line revenue model.

Reported **Revenue** = sum of `gross_revenue` + `commission_receivable` − customer
concessions (goodwill/dispute adjustments, §6; contra-revenue); **Gross margin** =
Revenue − `supplier_cost`. Gross booking value (GBV) is reported separately. This prevents
commissionable bookings from being counted as full revenue.

| Event | Entries |
|---|---|
| Booking confirmed | per revenue-model table above, for each line CONFIRMED at that moment; lines already CANCELLED or DECLINED receive no revenue-model or partner/affiliate entries |
| Booking attributed to partner/affiliate | **No separate posting.** `partner_payable` / `affiliate_payable` are posted only by the "Booking confirmed" event (row *any model* above), for lines CONFIRMED at that moment, using the partner/affiliate in `booking.attribution_snapshot` with an ACTIVE agreement; they stay pending until eligibility. Nothing is posted at booking creation or for REQUESTED, DECLINED or CANCELLED lines |
| Booking line cancelled | Reverse all of the line's revenue-model rows (system reversal; per the ERD these include its partner/affiliate payables) — in MVP 1 no partner or affiliate commission is payable on cancelled lines. In MVP 1 partner/affiliate payables are never settled (their payout workflow is MVP 2), so they are always unsettled when reversed; MVP 2 must define clawback of settled commissions before enabling those payouts. Then (each entry posted only when its amount > 0; a DECLINED → CANCELLED line posts nothing): **net-rate / service / fee lines** (fee lines post no supplier cost) → `gross_revenue` = customer charge, `supplier_cost` = supplier charge (with `due_on`). **Commissionable `collected_by_us`** → `supplier_payable` = supplier charge (with `due_on`); customer charge = supplier charge converted (trigger), so the cash we retain equals what we owe the hotel. **Commissionable `pay_at_hotel`** → nothing (hotel collects directly). Commission on cancellation charges is **not earned in MVP 1** (no such flag exists; revisit in MVP 2) |
| Refund issued | refund entry linked to payment_record |
| Settlement paid | settlement entry clearing a payable, via an approved `finance_request` of kind `payout` (always four-eyes), capped at the payable's outstanding amount. **MVP 1: payout requests settle supplier payables (`supplier_cost`, `supplier_payable`) only**; partner/affiliate payouts are MVP 2 |

Commission eligibility (e.g. after travel completion, after payment received) is defined
per agreement (OD-05) and applied by a job, which evaluates each payable **net of
reversals** and never flags or posts anything for CANCELLED or DECLINED lines; payouts
require FINANCE preparation + OWNER approval.

This is an operational sub-ledger, not the statutory accounting system. Export to the
accounting system (OD-03) is MVP 2.

## 4. Multi-currency

- Each quote/booking has one selling currency (every line's `sell_currency` equals it);
  each line keeps its own supplier cost currency.
- Each line whose cost currency differs from the sell currency references its own
  `fx_snapshot` (tenant-scoped, entered by FINANCE of that entity), fixed **at quote
  approval** and copied to the booking line. Realized FX differences are recorded as
  adjustments by FINANCE.
- Reports declare the reporting currency and the FX snapshot date used.

## 5. Payments, refunds and reversals — one authoritative model

MVP 1 records payment facts manually. No card numbers, CVV or bank credentials are ever
stored. Online payment integration is a later decision (OD-02) through a PCI-compliant
hosted provider.

1. **`payment_record` is the single authority for customer cash.** Kinds:
   `customer_payment` (money in) and `customer_refund` (money out). Supplier payouts are
   **never** payment records — they are `settlement` ledger entries only (§3), so they
   can never change a customer's received, refunded or net-received totals.
2. **Refund ledger rows are derived, never authored.** Every `customer_refund` row —
   original or reversal — creates exactly one `refund` `financial_entry` in the same
   database transaction (trigger). Refund ledger rows cannot be inserted directly and
   cannot be reversed in the ledger alone. Payment and ledger therefore reconcile by
   construction, and `v_refund_reconciliation` (must always be empty) proves it daily.
3. **Reversal = a new, append-only payment row.** A refund recorded in error, a refund
   returned by the bank, or a bounced customer payment is reversed by inserting a
   payment row with `reverses_payment_id` = the original: same booking, kind, full amount
   and currency, opposite direction. Nothing is updated or deleted. A refund reversal
   automatically writes the ledger reversal of the original refund entry.
4. **One reversal, never a reversal of a reversal.** `UNIQUE(reverses_payment_id)` makes a
   duplicate or concurrent second reversal fail; reversing a reversal is rejected. A
   finance request executes at most once; replaying its idempotency key returns the same
   request.
5. **Four-eyes.** Every refund and every reversal (payment or refund) comes from an
   APPROVED `finance_request` with approver ≠ requester; the approver recorded on the row
   must be the session user (no spoofing). Only original customer payments are recorded
   directly by FINANCE, and such a receipt can never cite a request (CHECK), so it can
   never mark a refund or payout request as executed.
6. **Serialization.** Every write that changes a booking's cash first **updates** the
   booking row (`cash_seq = cash_seq + 1`), not merely locks it. Concurrent refunds
   therefore cannot jointly exceed the refundable excess and one approval cannot execute
   twice **at any isolation level**: under READ COMMITTED the second writer waits and
   re-checks; under REPEATABLE READ / SERIALIZABLE it fails with a serialization error.
   Callers retry serialization failures (bounded, idempotent), so a real fact such as a
   chargeback racing a refund is recorded on retry, never dropped.
   Each request is additionally claimed exactly once (`finance_request.executed_at`).
   Requests are created PENDING by the session user only; approver ≠ requester, both
   ACTIVE members of the entity.
7. **Totals (all derived):** received = Σ customer_payment in − Σ their reversals;
   refunded = Σ customer_refund out − Σ their reversals; **net received = Σ in − Σ out
   over all payment rows** (reversals included, which nets them out exactly).
8. **Chargebacks after refunds.** Reversing a customer payment is never capped (a
   chargeback is a fact). If refunds were already made, net received becomes negative:
   the customer owes us, refundable excess is 0, and the booking appears as a
   "customer owes us" risk (`tt.cash_risks()`, fail-closed like reconciliation). Nothing
   is hidden or netted silently. Proof M36.
9. **Reconciliation fails closed.** The daily reconciliation runs per entity through
   `tt.reconcile_refunds()` and `tt.reconcile_executions()`, which raise if no entity
   context is set; it never reports "clean" by seeing nothing. The job role (`tt_worker`)
   runs them with an entity context but cannot read the underlying views directly; the
   functions run as the schema owner, which has no BYPASSRLS, and every table forces RLS,
   so one entity's job never sees another entity's rows. Proven by fault injection: an
   executed request without its row, a cross-kind execution and a refund without its
   ledger row are each detected by the worker (F1–F8). It checks payment ↔ ledger refunds
   by booking totals **and row by row** (every refund payment has exactly one mirroring
   ledger row and vice versa, so swapped amounts with equal totals are caught), **and**
   executed requests ↔ executing rows, kind-, amount- and booking-aware (each executed
   request has exactly one payment/ledger row of its own kind, amount and booking citing
   it, and vice versa; a receipt citing any request is reported). A reversal row must also
   have the exact shape of its target (same kind / entry type, booking, amount and
   currency, opposite direction, target not itself a reversal). The functions refuse an
   unknown entity instead of returning an empty report (F9, F10, W11).
10. **Trust boundary.** Four-eyes and actor binding rely on the per-transaction user id set
   by the server from the authenticated session. They stop faulty code paths, not a
   compromised application pool (which could claim any user id); see SECURITY-MODEL §2 and
   the Batch 1 option to derive the actor from the session token inside the database.

Proof: `proofs/phase0/run.sh` (payment, refund, partial and multiple refunds, refund
reversal, duplicate and concurrent reversal, bounced payment, rollback and failed-write
atomicity, bypass and spoofing attempts, supplier-payout isolation, isolation-level
races) — recorded runs in `docs/decisions/reviews/`.

## 6. Controls

- Four-eyes on payouts, refunds above threshold (all refunds if no ACTIVE refund policy
  applies to the booking's scope) — recorded by FINANCE, **approved by OWNER**
  (`finance.payout.approve` / `finance.refund.approve`, re-auth) — and on manual
  adjustments/reversals (`financial_entry.approved_by` ≠ `posted_by`, **always**, no
  threshold). **MVP 1 has no direct-refund path**: every refund is an approved request
  (OD-05, fail-closed). Items awaiting approval live in `finance_request`; ledger and
  payment rows are inserted on execution (in the approval transaction via
  `approve_and_execute`, or later by the executing write). An APPROVED request that is not
  yet executed is a visible state; `executed_at` is set only by that executing write.
- Period close (monthly, `financial_period`): entries dated in a closed period cannot be
  posted; corrections go to the open period.
- Daily reconciliation job per booking line, by revenue model: NET_RATE_MARKUP /
  SERVICE_MARGIN → `gross_revenue` = line sell and `supplier_cost` = line cost;
  BOOKING_COMMISSION → `commission_receivable` = cost × `commission_bp` (cost currency)
  and memo = sell; fee models → `gross_revenue` = fee. Cancelled lines: net of reversals,
  net-rate/service/fee → `gross_revenue` = customer charge and `supplier_cost` = supplier
  charge; commissionable collected → `supplier_payable` = supplier charge and no
  commission. Mismatches raise an alert.
- **Revenue model of a booking line** is derived, never typed: hotel line from a
  `commissionable` offer/contract → BOOKING_COMMISSION (commission_bp copied); `net` →
  NET_RATE_MARKUP; `service` lines → SERVICE_MARGIN; `fee` lines → the agreement's fee
  revenue model.
- **Collected amount** = Σ sell of the booking's `collected_by_us` lines in REQUESTED /
  CONFIRMED / COMPLETED + Σ `cancellation_charge_minor` of its CANCELLED `collected_by_us`
  lines (DECLINED and `pay_at_hotel` lines excluded) − **customer concessions**;
  recomputed whenever a line or concession changes.
- **Customer concessions** = Σ `financial_entry` where `entry_type = 'adjustment'` AND
  `adjustment_reason IN ('goodwill','dispute')` AND `booking_id` = the booking, each
  signed by its own `direction` (debit = concession to the customer; a reversal copies
  the reason and has the opposite direction, so it is netted exactly once), in the
  booking sell currency (trigger-enforced). Every such entry carries `approved_by` ≠
  `posted_by` — it is inserted only when its `finance_request` is APPROVED; no
  threshold relaxes this. Only `goodwill`/`dispute` adjustments count; `fx`, `correction`
  and `supplier_recovery` adjustments
  **never** affect the collected amount. A goodwill refund therefore never shows as
  money still owed.
- **Refundable excess** = net received − collected amount (only if positive); refunded
  via a `payment_record` (out) with refund approval. Goodwill or dispute refunds above the
  excess are recorded as a four-eyes `adjustment` entry plus an approved refund record.
- **Net received** = Σ `payment_record` direction `in` − Σ direction `out` over all rows
  including reversals (§5.7), all in the booking sell currency (MVP 1 accepts payment records only in the
  booking sell currency; foreign-currency receipts are recorded by FINANCE at the amount
  credited in the sell currency).
- **Paid (MVP 1)** = net received ≥ collected amount. A booking with collected amount 0 is
  paid trivially. No partial deposits in MVP 1 (OD-18).
- **Credit (instead of paid)**: ACTIVE `credit_terms` for the customer/partner in the
  booking sell currency (a different `limit_currency` → credit not available in MVP 1),
  and `limit_minor` − **utilization** ≥ this booking's collected amount, where
  utilization = Σ over **all** of the counterparty's credit bookings in that currency, any
  status (COMPLETED included; CANCELLED contribute only their retained charges through the
  collected amount), of max(0, collected amount − net received). Plus booking credit
  approval (`credit_approved_by` ≠ `credit_requested_by`). Overdue credit (unpaid after
  check-out + `payment_days`) appears as a dashboard risk.
