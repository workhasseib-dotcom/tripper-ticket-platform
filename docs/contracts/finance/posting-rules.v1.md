# Posting rules v1 (Finance contract)

Status: **DRAFT v1 (revision 4, after three rounds of independent money review) — for owner review; every rule
marked (A) is an architect proposal to be confirmed with the accountant (OD-08).** Owner
decisions applied: recognition at delivery, receivable if unpaid, deposits before delivery
(OD-08 partial); B2C hotel stays paid in full before confirmation, B2B per agreement terms
(prepayment %, credit limit, due days); customer charged the hotel's cancellation/no-show
charge plus an optional company fee (OD-23); no automation of money movements or cancellations
(OD-21(e)).

This file closes the P0 contracts backlog of `CURRENT_STATE.md`:

| Backlog item | Where |
|---|---|
| Recognition rule details (compare income/cost lines only; order-independent target; already-refunded deposit becomes a receivable when service is finally delivered) | §4, §5 |
| Fee destination when one job of a multi-job segment is cancelled late | §7 |
| Driver/run costs and reservation commitments vs recognition | §8, §9 |
| Company fee rule snapshot on the item | §6.3 |
| Hotel availability hold model | `23` §8a, §9 here |
| No-show fee only on legs that were not cancelled | §5.3, §6.2 |

Executable checks: `posting-vectors.v1.yaml` (journal scenarios) and `status-vectors.v1.yaml`
(payment status and confirmation guards), checked by `tools/validate.py` against the reference
functions in `tools/reference_finance.py` (contract-test oracles only, not product code).

## 1. Ledger shape (recap of `14`)

- `fin.journal_entry` (append-only; `reverses_entry_id` unique) with `fin.journal_line`s:
  `account`, `currency`, `debit_minor`, `credit_minor`, `base_amount_minor` (signed: debit
  positive), `fx_rate_id`, dimensions (`booking_id`, `booking_item_id`, `unit_id`, `party_type`,
  `party_id`, `job_id`, `run_id`).
- Every entry has `source_type`, `source_id`, `effective_date`, `period_id`, `correlation_id`
  (the event that caused it) and a **posting key** (unique per tenant, §12).
- Account codes are those of `chart-of-accounts.template.v1.yaml`.

## 2. Arithmetic

1. Amounts are integers in minor units. Rates are decimals (`numeric(20,10)`, strings in JSON).
2. **Conversion** of `x` minor units of currency `s` (exponent `e_s`) into `t` (exponent `e_t`)
   at rate `r` (units of `t` per unit of `s`): `convert(x) = round(x × r × 10^(e_t − e_s))`.
   Rounding mode: **half away from zero** (A — tenant setting, accountant to confirm).
3. **Allocation** of an integer total over weights: largest remainder; ties go to the earlier
   item in the order key (segment `local_start_date`, `local_time`, `id`).
4. **Base amounts:** per entry, per currency group, per side: convert the side total once and
   allocate it over that side's lines (§2.3); every group therefore balances in base without
   residue lines. Exception: lines that **reduce the balance of a foreign-currency balance-sheet
   account** carry its recorded base and the group's other lines mirror it (§11.2).
5. **Base-only lines** (`debit = credit = 0`, `base ≠ 0`) appear only in non-base currencies, and
   only in `fx_revaluation` entries or on an FX position account (`1900-<c>`) to carry a currency
   group's relief difference (§11.2). Invariants: every entry balances per currency and in
   base over all lines; base-currency lines have `base = amount`.

## 3. Accounts used here (template)

| Code | Account | Code | Account |
|---|---|---|---|
| 1000 | Cash on hand (per currency) | 2000 | Supplier payables |
| 1010 | Bank | 2010 | Driver payables |
| 1020 | Cash in transit (driver) | 2100 | Customer deposits (booking) |
| 1100 | Customer receivables (booking) | 2120 | Commissions payable |
| 1110 | Marketplace receivables | 4000–4060 | Revenue by service type |
| 1120 | Payment provider clearing | 4100 | Cancellation and no-show fees |
| 1130 | Driver receivables | 4110 | Company fees |
| 1140 | Supplier advances | 4200 / 5400 | FX gains / FX losses |
| 1900-XXX | FX position per currency | 4900 | Customer allowances (contra-revenue) |
| 5000–5060 | Cost of sales by service type | 5100 | Supplier cancellation/no-show charges |
| 5200 | Commission expense | 5300 / 5500 | Payment fees / Write-offs |

## 4. Customer position (deposits vs receivable)

Per **(booking, booking currency)** the customer position is held on `2100 Customer deposits`
(received, not yet earned) and `1100 Customer receivables` (earned, not yet paid). All
customer-side lines are in the booking currency; other currencies convert through FX position
accounts in the same entry (§11).

**Invariant CP (after every posting transaction):** `D ≥ 0`, `R ≥ 0`, `min(D, R) = 0`, with `D` =
credit balance of 2100 and `R` = debit balance of 1100 for that booking and currency.

**Split rule** for an entry that moves the position by `Δ` (positive = the customer owes us less):
`Δ > 0` → credit 1100 by `min(Δ, R)`, credit 2100 by the rest; `Δ < 0` → debit 2100 by
`min(|Δ|, D)`, debit 1100 by the rest.

**Normalization** — a reversal is an exact mirror (auditable), so it may leave `D` or `R`
negative. The same transaction then appends one entry (`source_type =
customer_position_normalization`) that touches **only** 1100 and 2100 of that one booking and
nets to zero: if `R < 0` or `D < 0` move the negative amount to the other account; then if
`D > 0` and `R > 0` offset `min(D, R)`. Afterwards CP holds.

Consequence: the customer position depends only on the net of the facts, never on their order
(vectors `V03a`/`V03b`).

**Posting order (determinism):** the customer-position postings of one booking (payments, refunds,
cash, recognition, credit notes, write-offs, normalization) are applied in the **commit order of
their source facts**: each fact gets a per-booking sequence number when it commits (outbox order),
and a poster waits for the earlier sequence numbers of the same booking (version check, `07` §1
rule 4). Date-driven changes (a stay or extra segment becoming `DONE` after its end date) are
committed as explicit facts by the branch's day rollover (`time.day.opened` → status change), so
they take a sequence number too. A ledger rebuild replays the same order, so amounts **and base
amounts** are reproducible.
In the booking currency the order never matters; for bookings in a non-base currency, base amounts
follow the commit order. Measuring such revenue strictly at the rates of the money held on the
delivery date (IFRIC 22 attribution) instead is an accountant decision (OD-08, §16).

## 5. Recognition (one effective recognition per unit)

### 5.1 Fulfilment mode (commanded fact on `booking.booking_item`, set at creation)

| `fulfilment_mode` | Meaning | Costs in recognition |
|---|---|---|
| `SUPPLIER` | A supplier delivers the item under a reservation (hotel, boat trip, third-party tour) | Yes: `cost_share` of delivered segments and supplier charges |
| `OPERATIONS` | The tenant executes it through jobs (own resources or job-level supplier assignments) | No: execution costs accrue from operations facts (§8) |

**No double cost:** a job of a `SUPPLIER` item may be assigned to the item's own supplier only
with no agreed cost (its cost is already the item's `cost_share`); other resources (e.g. an own
driver doing the pickup for a boat trip) are genuine execution costs.

### 5.2 Recognition units

An item's recognition is the sum of its **units**; each unit has at most one effective
recognition entry, dated by its own fact:

| Unit | Recognizes | Effective date |
|---|---|---|
| each **segment** of a non-package item | its service revenue (and cost) when `DONE`, or its no-show charge when `NO_SHOW` | `DONE`: the segment's last service date (`local_end_date`, else `local_start_date`); `NO_SHOW`: its `local_start_date` |
| each **cancellation charge** record (`booking.service_charge`, kind `CANCELLATION`) | the charge (customer charge, company fee, supplier charge) | the charge's `computed_at` local date |

Dates are never later than the posting date; a date in a `CLOSED` period moves to the first open
period with a reference to the original date. A reversal carries the effective date of the entry
it reverses, or the first open period if that one is closed.

Inputs (all commanded facts or snapshots, never postings): item `service_type`,
`fulfilment_mode`, `currency`, `cost_currency`, `parent_item_id`; per segment its **derived**
status (`23` §5.1), `price_share_minor`, `cost_share_minor` (item amounts allocated to segments,
sums equal the item amounts; package children use `revenue_allocation`), `outcome_charge_id`
(NO_SHOW charge, one segment each); charge records (§6).

### 5.3 Target function `T(unit)` (total, pure)

| Unit and state | Revenue / fee lines (item currency) | Cost lines (`SUPPLIER` only, cost currency) |
|---|---|---|
| segment `DONE` | revenue of the service type: `price_share` | cost of sales of the service type: `cost_share` |
| segment `NO_SHOW` with a NO_SHOW charge | `4100` customer charge, `4110` company fee | `5100` supplier charge |
| segment `NO_SHOW` without a charge, `FAILED`, `CANCELLED`, not final | nothing | nothing |
| cancellation charge | `4100` customer charge, `4110` company fee | `5100` supplier charge |

- The item's derived status plays no role: a no-show day inside an item that otherwise completed
  is charged as a no-show, a failed leg is never billed, a delivered leg is billed even if
  another leg failed.
- A failed leg recognizes nothing; the money paid for it stays a deposit and is returned as a
  `DEPOSIT_RETURN` refund, or kept only through an explicit commercial decision.
- No-show charges exist only on segments that were not cancelled (no double charge).
- Package parents have no units; package-level cancellations create one charge per child item
  (§6.1).
- Lines with amount 0 are dropped.

### 5.4 Recognizer (worker)

1. Lock `fin.recognition_unit (tenant_id, unit_id)` `FOR UPDATE` (created on first use; holds
   `generation`, `current_entry_id`, `last_target_hash`).
2. If the unit's item is **held** (open `UNCONFIRMED_SERVICE` Issue) → do nothing: the unit keeps
   its last posted recognition until the hold is released.
3. Compute `T(unit)` from current facts in the same transaction.
4. Compare only the P&L lines of the current entry with `T` (the balance-sheet side is never
   compared, so a payment after recognition never re-recognizes).
5. Equal → nothing. Different → in one transaction: reverse the current entry (exact mirror),
   increment `generation`, post `T` (customer side by the §4 split; supplier side `2000`;
   dimensions booking, item, unit), run §4 normalization, store the new entry and target hash.

Triggers (idempotent; payloads unused): `booking.segment.status_changed`,
`booking.segment.cancelled`, `booking.segment.outcome_corrected`,
`booking.item.outcome_corrected`, `booking.price.changed`, `ops.issue.resolved | .dismissed`, and a
**daily sweep** per tenant over every unit whose facts changed or whose date-driven status moved.

**Invariant R1:** for every unit of an item that is not held, at most one non-reversed
recognition entry exists and its P&L lines equal `T(unit)` once the recognizer has run.

## 6. Cancellation and no-show charges (`booking.service_charge`, append-only)

### 6.1 Record

`tenant_id, id, booking_item_id, kind (CANCELLATION | NO_SHOW), segment_ids (CANCELLATION ≥ 1 of
the same item; NO_SHOW exactly 1), command_id, computed_at, policy_snapshot_ref,
customer_charge_minor, company_fee_minor, currency (item currency), supplier_charge_minor,
supplier_currency (null for OPERATIONS), fx_rate_id, override_reason, override_approved_by`.

Segments reference charges (`cancellation_charge_id`, `outcome_charge_id`). Records are never
updated; a corrected outcome points to a new record or none, and `T` only reads records
referenced by current facts. A package cancellation writes one charge per child item from that
child's own policy snapshot; a package-level selling policy (e.g. 20 % of the package price) is
not expressible in v1 and is part of the P10 package contract.

### 6.2 Computation (deterministic, inside the command)

1. Policy: snapshot taken at booking time — supplier policy (`cancellation_policy_snapshot`) for
   the supplier side, the product's selling policy for the customer side. **Hotel stays:**
   `customer_charge = supplier_charge`, converted into the item currency at the booking's stored
   rate when the currencies differ (OD-23; checked by the vectors, H1).
2. Tiers are evaluated on the time between the cancellation instant and the segment's local
   start; charge kinds `FULL`, `NIGHTS (n)`, `PERCENT (basis points)`, `FIXED (minor)`, `NONE`.
   Night amounts = the segment's share allocated over its nights (§2.3).
3. No-show: the policy's no-show tier on that one segment. `ops.confirm_no_show` (job-executed
   segments) and `booking.record_outcome` (stays, other services) write it in the same
   transaction.
4. **Override:** the hotel's actual charge may replace the computed supplier charge (reason
   required); if it changes the customer charge the command needs four-eyes.
5. **Acceptance check:** commands carry `accepted_charges`; a server computation that differs →
   `409 charges_changed`. The preview uses the same function (`…/cancellation-quote`,
   `…/no-show-quote`).

### 6.3 Company fee (OD-23) — snapshot

At item creation the active matching `catalog.company_fee_rule`s are copied into
`booking_item.company_fee_rule_snapshot`; later rule changes never affect existing items. The fee
is computed once per charge record of the matching kind when its customer charge is > 0 (A),
stored in `company_fee_minor`; a `FIXED` fee in another currency is converted into the item
currency at the booking's stored rate. No snapshot → no fee.

## 7. One job of a multi-job segment cancelled late

When one part of a split group is cancelled late (`EN_ROUTE`/`ARRIVED`) while another part of the
same segment is `CLIENT_ON_BOARD` or later, only that job is cancelled (`23` §5.0) and the
segment ends `DONE`. **Customer side:** no automatic charge or price change (OQ-CON-4); staff may
change the price (`booking.change_price`), which re-recognizes the segment. **Execution side:**
the cancelled part's late-cancel cost accrues (§8). An Issue opens.

`booking.change_price` re-allocates only over segments that are not cancelled; cancelled
segments keep their shares (their money is the charge).

## 8. Execution costs (outside recognition)

| Fact | Posting (cost of sales of the job's service type; dimensions job, run, item) |
|---|---|
| `ops.job.completed`, own resource paid per job | Dr `50x0` / Cr `2010` (rate snapshot on the assignment) |
| `ops.job.completed`, subcontracted job | Dr `50x0` / Cr `2000` (`assignment.agreed_cost_minor`) |
| `ops.job.cancelled` while `EN_ROUTE`/`ARRIVED` with a late-cancel amount | Dr `50x0` / Cr `2010` or `2000` |
| `ops.run.completed`, resource paid per run | Dr `50x0` / Cr `2010` or `2000`; margin reports allocate by pax (A) |
| Per-day driver rates | Daily accrual per driver and date with ≥ 1 completed job (A, OQ-OPS-3) |

Execution costs are never reversed by recognition or outcome corrections (the work was done);
`fin.adjust_execution_cost` (four-eyes) reverses and re-accrues.

## 9. Commitments are not journal entries

Confirmed reservations, availability holds and accepted supplier offers are commitments (open
records, not postings). A supplier prepayment before delivery: Dr `1140` / Cr `1010`; settlement
allocation applies advances against payables later. Releasing a hold or cancelling a reservation
posts nothing; charges come only from `booking.service_charge`.

## 10. Payments, refunds, cash, settlements, credit notes, write-offs

| Fact | Entry |
|---|---|
| `pay.payment.captured` (CARD, BANK, B2B, MARKETPLACE) | Dr clearing (`1120` / `1010` / `1110`) / customer side by §4 split (Δ > 0) |
| `pay.payment.settled` (provider payout) | Dr `1010` net + Dr `5300` fees / Cr `1120` |
| `pay.payment.reversed` | Exact mirror of the captured entry, then §4 normalization |
| `pay.refund.completed`, `DEPOSIT_RETURN` | Customer side by §4 split (Δ < 0) / Cr payout account |
| `pay.refund.completed`, `ALLOWANCE` | Dr `4900` / Cr payout account (approved goodwill or compensation) |
| CashCollection `RECORDED` | Dr `1020` / customer side by §4 split |
| CashCollection `CONFIRMED` | Dr `1000` / Cr `1020` (holding relief at book base) |
| CashCollection `WRITTEN_OFF` (four-eyes) | Dr `5500` (or `1130`) / Cr `1020` |
| CashCollection `NOT_COLLECTED` (four-eyes) | Mirror of the `RECORDED` entry, then normalization |
| Credit note (`fin.issue_credit_note`, four-eyes) — allowance on an unpaid booking (amount ≤ open receivable at issue time; once the customer has paid, the same allowance is an `ALLOWANCE` refund — same final balances) | Dr `4900` / customer side by §4 split (Δ > 0) |
| Receivable write-off (`fin.write_off_open_item`, four-eyes) | Dr `5500` / customer side by §4 split (Δ > 0) |
| Settlement executed | marketplace payout: Dr `1010` net + Dr `5200` / Cr `1110`; supplier payment: Dr `2000` / Cr `1010` |

- **Refund `reason_kind`** is a commanded fact chosen at request time and shown to the approver:
  a deposit return never becomes P&L, an allowance always is — this makes the ledger
  order-independent.
- **Refunds of foreign-currency payments:** a refund is paid in the payment currency; its
  booking-currency equivalent is the refunded share of the payment's own booking-currency amount
  (`round(refund × booking_amount / payment_amount)`), and the refund that brings the cumulative
  total to the full payment takes the exact remainder. A full refund therefore returns the
  customer position exactly to where it was (vector `V13`).
- **Customer settlements:** a lump sum from a customer or marketplace covering several bookings
  creates **one Payment per allocated booking** (method `B2B` or `MARKETPLACE`); only those
  payments post on the customer side. The settlement posts only the payout entry above.
- CASH payments post only through CashCollection transitions (`23` §7.3).
- Refund cap unchanged (`13` §5), in the payment currency under a row lock.

## 11. Foreign currency

### 11.1 Conversions
Customer and supplier money in another currency converts into the booking (or supplier)
currency in the same entry through FX position accounts, at the rate stored on the transaction
(payment and its refunds: the payment's rate; settlement: its own rate).

### 11.2 Relief at recorded base (every foreign-currency balance-sheet account)
When a line **reduces the balance** of a balance-sheet account (assets 1xxx, liabilities 2xxx,
except FX positions 1900) held in a non-base currency — cash, bank, cash in transit, provider
clearing, marketplace receivables, supplier advances, customer receivables and deposits, supplier
and driver payables — its base is that account's recorded base for the same dimensions:
`round(amount × base_balance / currency_balance)`, or the full remaining base when the whole
balance leaves (no residue on an account whose currency balance reaches zero). A line never
crosses the balance through zero; it is split into a relief part and a new part. The group's other
lines mirror the relief base (§2.4). When a currency group contains two reliefs with different
recorded bases (e.g. an EGP payable booked at 53 paid from an EGP bank balance bought at 50), the
group's base difference is carried by one base-only line on `1900-<c>` — allowed only in a group
with at least two relief lines — so the difference becomes part of the realized FX result (vector
`V19`).

Consequences: revenue from a foreign-currency deposit is measured at the rate of the deposit (the
deposit is relieved at its recorded base, vector `V16`); a foreign-currency payable is paid off at
its recorded base and the conversion difference appears in the FX positions (vector `V15`).

### 11.3 Realized FX result (A)
With §11.2, balance-sheet accounts carry only recorded base values, so **the realized FX result
is the sum of the base balances of all FX position accounts**. It contains (a) differences
realized when foreign balances are relieved at a rate other than their recorded one, and (b) the
result of converting at a transaction rate that differs from the base rates of the two
currencies (e.g. the tenant's own cash rate for EGP against a USD booking — vector `V17`). A
position opened at consistent base rates contributes nothing. A closing entry (daily or at period
end) posts the sum to `5400` (loss) or `4200` (gain) against `1900-<base>` with ordinary
base-currency lines (`V09` keeps another booking's position open and books only the realized
0.93; FX1).

### 11.4 Revaluation (A)
If the accountant requires revaluation of open foreign balances, it uses `fx_revaluation` entries
of base-only lines (§2.5).

## 12. Idempotency of postings

Posting key = `<source_type>:<source_id>:<fact>` (e.g. `payment:<id>:captured`); recognition
`recognition:<unit id>:g<generation>` with the generation incremented under the §5.4 lock (an
outcome that goes A → B → A posts g1, g2, g3 — never a key collision, vector `V12`); a reversal
`<key>:reversal`; a normalization `<key>:normalize`. Keys are UNIQUE per tenant.

## 13. Derived booking payment status (`23` §7.4) — definition (A)

Per booking, booking currency, from ledger lines on the customer position:
`P` = money received (payments and cash recorded, net of payment reversals and `NOT_COLLECTED`),
`F` = `DEPOSIT_RETURN` refunds, `W` = receivable write-offs, `C` = credit notes,
`N = P − F + W + C`. Allowance refunds do not touch the position and are not counted.
`Adue` = `Σ` over units: a segment not final and not cancelled → its `price_share`; a final segment
or a charge → its `T` revenue + fee lines.

Precedence (total over all integers; vectors in `status-vectors.v1.yaml`):
1. `P = F = W = C = 0` → `PAID` if `Adue = 0`, else `UNPAID` (any movement → the rules below, so a
   refund followed by a chargeback shows `UNPAID` and a credit note covering everything `PAID`);
2. `N > Adue` → `OVERPAID`;
3. `N = Adue` → `PAID` if `F = 0`; else `REFUNDED` if `N = 0`; else `PARTIALLY_REFUNDED`;
4. `N ≤ 0` → `UNPAID` (e.g. a chargeback after a refund);
5. otherwise → `PARTIALLY_PAID`.

## 14. Confirmation guards (`23` §5.2) — checked in the confirm command under a booking lock

- **B2C stay:** `D − R ≥ Σ price_share of the unrecognized, non-cancelled stay segments of the
  booking's B2C stay items that are CONFIRMED, plus those of the item being confirmed` (booking
  currency; stays still REQUESTED or ON_REQUEST do not count). This is a point-in-time check of money held for the booking. Money is
  pooled per booking: if another item (e.g. a transfer paid on arrival) is delivered first it
  draws on the same deposit, and the customer then owes that item's amount — the open amount
  equals the unpaid transfer, not an unpaid hotel (vector `V14`). Whether mixed bookings must
  instead be paid in full before the stay is confirmed is an owner decision (OQ-CON-1).
- **B2B stay** (customer belongs to an organization **with** an agreement; without one the B2C
  rule applies): (a) `D − R ≥ ceil(prepayment_bp × S / 10000)` with `S` = the same sum as for B2C over the
  booking's B2B stay items, and (b) the organization's exposure after confirmation (receivables of
  all its bookings + unpaid remainders of its confirmed, unrecognized items, at the reference
  rate in the agreement currency) ≤ `credit_limit`. Due date = delivery + `due_days`.
- A later chargeback or price increase does not undo a confirmation; it opens a
  `PAYMENT_PROBLEM` Issue. Failures return `422 guard_failed` with the missing amount.

## 15. Invariants (database or contract tests)

| Id | Invariant |
|---|---|
| L1 | Every entry balances per currency and in base over all lines; every currency group balances in base except in `fx_revaluation` entries |
| L2 | Base-currency lines have `base = amount`; base-only lines only in non-base currencies, in `fx_revaluation` entries or on `1900-<c>` |
| L3 | Append-only; a reversal mirrors its original exactly; one reversal per entry |
| L4 | No entry in a `CLOSED` period |
| CP | Customer position per booking and currency after every transaction (§4) |
| N1 | Normalization entries touch only 1100/2100 of one booking and net to zero |
| R1 | Per unit of a non-held item: ≤ 1 effective recognition; its P&L lines = `T(unit)` |
| R2 | Recognition of a held item neither posts nor reverses |
| R3 | Package parents have no recognition |
| R4 | Recognition entries touch only P&L accounts, 2100/1100 and 2000, with their own booking/item/unit dimensions |
| X1 | Execution-cost entries are never reversed by recognition |
| K1 | Posting keys unique per tenant; recognition generations strictly increase per unit |
| H1 | Hotel charges: customer charge = supplier charge, converted at the stored rate when the currencies differ |
| R5 | A recognition entry's customer side equals its revenue/fee lines and its supplier side equals its cost lines, per currency |
| FX1 | The FX closing entry posts exactly the sum of FX position base balances |
| FX2 | Every reduction of a foreign-currency balance-sheet balance is valued at its recorded base; no account keeps base at a zero currency balance |
| P1 | P&L accounts are posted only by their own sources: revenue, fees and supplier charges by recognition; cost of sales by recognition or execution costs; `4900` by allowance refunds and credit notes; FX results by FX entries; `5500` by cash write-offs and write-offs (manual journals excepted, four-eyes) |
| F1 | Refund cap per payment under concurrency |

## 16. Open for the accountant (OD-08)

Base currency of Tenant Zero; rounding mode; commission recognition (default proposal: accrue at
recognition, proportional to recognized revenue); VAT and e-invoicing (OQ-FIN-2); allowance
account (`4900` contra-revenue proposed); company fee when the charge is zero; per-day driver
costs (OQ-OPS-3); FX close-out frequency and revaluation policy; credit-note numbering; for
bookings in a non-base currency, whether revenue is measured strictly at the rates of the money
held on the delivery date (IFRIC 22 attribution) instead of the posting-order rule of §4.
