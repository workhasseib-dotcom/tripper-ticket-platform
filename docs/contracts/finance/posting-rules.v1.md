# Posting rules v1 (Finance contract)

Status: **DRAFT v1 — for owner review; every rule marked (A) is an architect proposal to be
confirmed with the accountant (OD-08).** Owner decisions applied: recognition at delivery,
receivable if unpaid, deposits before delivery (OD-08 partial); B2C hotel stays paid in full
before confirmation, B2B per agreement terms (prepayment %, credit limit, due days); customer
charged the hotel's cancellation/no-show charge plus an optional company fee (OD-23); no
automation of money movements or cancellations (OD-21(e)).

This file closes the P0 contracts backlog of `CURRENT_STATE.md`:

| Backlog item | Where |
|---|---|
| Recognition rule details (compare income/cost lines only; order-independent target; already-refunded deposit becomes a receivable when an item returns to `COMPLETED`) | §4, §5 |
| Fee destination when one job of a multi-job segment is cancelled late | §7 |
| Driver/run costs and reservation commitments vs item recognition | §8, §9 |
| Company fee rule snapshot on the item | §6.3 |
| Hotel availability hold model | `23` §8a, §9 here |
| No-show fee only on legs that were not cancelled | §5.3, §6.2 |

Executable vectors: `posting-vectors.v1.yaml` (checked by `tools/validate.py`, including a
reference implementation of the recognition target `T` in `tools/reference_recognition.py`,
used only as a contract-test oracle).

## 1. Ledger shape (recap of `14`)

- `fin.journal_entry` (append-only; `reverses_entry_id` unique) with `fin.journal_line`s:
  `account`, `currency`, `debit_minor`, `credit_minor`, `base_amount_minor` (signed: debit
  positive), `fx_rate_id`, dimensions (`booking_id`, `booking_item_id`, `party_type`, `party_id`,
  `job_id`, `run_id`).
- Every entry has `source_type`, `source_id`, `effective_date`, `period_id`, `correlation_id`
  (the event that caused it) and a **posting key** (unique per tenant) that makes the posting
  idempotent (§12).
- Account codes below are those of the default chart template `chart-of-accounts.template.v1.yaml`.

## 2. Arithmetic

1. Amounts are integers in minor units. Rates are decimals (`numeric(20,10)`, strings in JSON).
2. **Conversion** of `x` minor units of currency `s` (exponent `e_s`) into currency `t`
   (exponent `e_t`) at rate `r` (units of `t` per unit of `s`):
   `convert(x) = round(x × r × 10^(e_t − e_s))`.
   Rounding mode: **half away from zero** (A — tenant setting, accountant to confirm).
3. **Allocation** of an integer total over weights (price shares, nights, lines): largest
   remainder method; ties go to the earlier item in the declared order key (segment
   `local_start_date`, then `local_time`, then `id`).
4. **Base amounts:** for each entry, each currency group, each side (debit / credit): convert the
   side total once, then allocate it over that side's lines by §2.3. Because every currency group
   balances in its own currency, both sides convert to the same base total, so every group — and
   therefore the entry — balances in base **without residue lines**. Lines in the base currency
   have `base = amount`. (This replaces the "rounding line pair" sentence of `14` §5.1.)
5. **Base-only lines** (`debit = credit = 0`, `base ≠ 0`) are allowed **only** in FX
   revaluation / close-out entries (`source_type = fx_revaluation`, §11.3), and only on lines
   whose currency is **not** the base currency (a base-currency line always has
   `base = amount`). Invariants: every entry balances per currency; every entry balances in
   base over all lines.

## 3. Accounts used here (template)

| Code | Account | Kind |
|---|---|---|
| 1000 | Cash on hand (per currency) | asset |
| 1010 | Bank (per bank account) | asset |
| 1020 | Cash in transit (dimension: driver) | asset |
| 1100 | Customer receivables (dimension: booking) | asset |
| 1110 | Marketplace receivables (dimension: party) | asset |
| 1120 | Payment provider clearing (dimension: provider) | asset |
| 1130 | Driver receivables (dimension: driver) | asset |
| 1140 | Supplier advances (dimension: supplier) | asset |
| 1900-XXX | FX position, one per currency | asset/liability (balancing) |
| 2000 | Supplier payables (dimension: supplier) | liability |
| 2010 | Driver payables (dimension: driver) | liability |
| 2100 | Customer deposits (dimension: booking) | liability |
| 2120 | Commissions payable | liability |
| 4000–4060 | Revenue by service type (transfer, tour, activity, stay, extra, guide, ticket) | income |
| 4100 | Cancellation and no-show fees | income |
| 4110 | Company fees (cancellation/no-show) | income |
| 4200 | FX gains | income |
| 4900 | Customer allowances (contra-revenue: goodwill, compensation) | income (debit balance) |
| 5000–5060 | Cost of sales by service type | expense |
| 5100 | Supplier cancellation and no-show charges | expense |
| 5200 | Commission expense | expense |
| 5300 | Payment fees | expense |
| 5400 | FX losses | expense |
| 5410 | FX rounding | expense |
| 5500 | Write-offs | expense |

## 4. Customer position (deposits vs receivable)

Per **(booking, booking currency)** the customer position is held on exactly two accounts:
`2100 Customer deposits` (money received and not yet earned) and `1100 Customer receivables`
(earned and not yet paid). All customer-side lines are in the **booking currency**; money in
another currency is converted through FX position accounts in the same entry (§11.1).

**Invariant CP (checked after every posting transaction):** `D ≥ 0`, `R ≥ 0` and
`min(D, R) = 0`, where `D` = credit balance of 2100 and `R` = debit balance of 1100 for that
booking and currency.

**Split rule** — any posting that moves the customer position by `Δ` (positive = the customer
owes us less, e.g. a payment; negative = the customer owes us more, e.g. recognition):

- `Δ > 0` (payment, cash recorded): credit `1100` by `min(Δ, R)`, credit `2100` by the rest.
- `Δ < 0` (recognition, deposit return): debit `2100` by `min(|Δ|, D)`, debit `1100` by the rest.

**Normalization** — a **reversal** is an exact mirror of the reversed entry (that is what makes
reversals auditable), so it can leave a negative `D` or `R`. The same transaction then appends
one normalization entry (`source_type = customer_position_normalization`): if `R < 0` debit
`1100`/credit `2100` by `|R|`; if `D < 0` debit `1100`/credit `2100` by `|D|`; then if `D > 0`
and `R > 0` debit `2100`/credit `1100` by `min(D, R)`. After it, invariant CP holds.

Consequence (backlog item "already-refunded deposit becomes a receivable"): the end state
depends only on the facts, not on their order — see vectors `V03a`/`V03b`.

## 5. Item recognition (one effective recognition per item)

### 5.1 Fulfilment mode (new commanded fact on `booking.booking_item`, set at creation)

| `fulfilment_mode` | Meaning | Cost in the item's recognition |
|---|---|---|
| `SUPPLIER` | A supplier delivers the item under a reservation (hotel stay, boat trip, third-party tour) | Yes: the item's supplier cost (`cost_share` per segment) and supplier cancellation/no-show charges |
| `OPERATIONS` | The tenant executes it through operation jobs (own drivers/guides, or job-level supplier assignments) | No: execution costs accrue from operations facts (§8) |

### 5.2 Inputs of `T(item)` (all commanded facts or snapshots — never derived from postings)

- Item: `status` (derived, `23` §5.2), `service_type`, `fulfilment_mode`, `currency`,
  `cost_currency`, `parent_item_id`, `revenue_allocation_minor` (package children).
- Segments: `cancelled_at` + `cancellation_charge_id`; `outcome` + `outcome_charge_id`;
  `price_share_minor` and `cost_share_minor` — **new columns**: the item's selling amount (or
  `revenue_allocation_minor` for a package child) and cost amount allocated to its segments at
  creation (default §2.3 by segment, editable by the creating command; `booking.change_price`
  re-allocates). CHECK: shares of an item sum to its amounts.
- Charges: `booking.service_charge` records (§6), each in the item currency with its supplier
  side in the cost currency.
- Hold flag: an open Issue of kind `UNCONFIRMED_SERVICE` on the item.

### 5.3 Target function `T(item)` (total, pure)

`T` returns a multiset of P&L lines `(account, currency, amount)` plus the matching supplier
side (`2000`) for supplier costs. Let `C` = the item's cancelled segments, `A` = the others,
`charges(S)` = the **distinct** charge records referenced by segments in `S`.

| Item status | Revenue / fee lines (item currency) | Cost lines (only `fulfilment_mode = SUPPLIER`, cost currency) |
|---|---|---|
| any status | for each charge in `charges(C)`: `4100` customer_charge, `4110` company_fee | for each charge in `charges(C)`: `5100` supplier_charge |
| `COMPLETED` | + revenue account of the service type: `Σ price_share(A)` | + cost of sales of the service type: `Σ cost_share(A)` |
| `NO_SHOW` | + for each no-show charge in `charges(A)`: `4100` customer_charge, `4110` company_fee | + for each no-show charge in `charges(A)`: `5100` supplier_charge |
| `FAILED`, `CANCELLED`, `DECLINED`, non-final | nothing more | nothing more |

- `FAILED` recognizes no service revenue (`14` §3). A leg that failed inside an item that ended
  `COMPLETED` is still in `A`: compensation is a separate, approved allowance refund (§10).
- The no-show charge covers **only the legs in `A`**: legs already cancelled late contribute
  only their own cancellation charge (backlog item "no double charge").
- Package parent items return an empty `T`; children recognize their `revenue_allocation_minor`
  through their own segments' `price_share` (`13` §4).
- Lines with amount 0 are dropped. `T` is computed in the item currency / cost currency; no FX
  happens inside recognition.

### 5.4 Comparison and posting (recognizer, worker)

1. Lock `fin.item_recognition (tenant_id, booking_item_id)` with `FOR UPDATE` (row created on
   first use). This serializes all recognition work for one item.
2. If the item is held (§5.2 hold flag) → do nothing.
3. Compute `T` from the **current** facts (read in the same transaction).
4. Let `E` = the item's current effective recognition entry (at most one non-reversed entry with
   `source_type = item_recognition`). Compare **only the P&L lines** (income and expense
   accounts, with amounts) of `E` with `T`. The balance-sheet side (2100/1100/2000) is never
   compared — so a payment received after recognition never triggers re-recognition.
5. Equal → no posting. Different → in one transaction: reverse `E` (exact mirror), post the new
   entry for `T` (customer side by the split rule of §4, supplier side `2000`), run §4
   normalization, update `fin.item_recognition.current_entry_id`.
6. Effective date: the item's delivery date (last segment's `local_end_date`, or the outcome /
   cancellation date if later); if that period is `CLOSED`, the first open period, with a
   reference to the original date (`23` §7.9).

Triggers (all idempotent; payloads are not used — `T` reads current state):
`booking.item.completed | .no_show | .failed | .cancelled | .declined | .outcome_corrected`,
`booking.segment.cancelled`, `booking.price.changed`, `ops.issue.resolved | .dismissed`
(releases a hold; reopening does not reverse, `14` §3), plus a **daily sweep** per tenant that
recomputes every item changed since the last sweep. Convergence is therefore guaranteed even if
an event is lost or arrives out of order.

**Invariant R1:** per item, at most one non-reversed `item_recognition` entry, and its P&L lines
equal `T(item)` after the recognizer has run.

## 6. Cancellation and no-show charges (`booking.service_charge`, new, append-only)

### 6.1 Record

`tenant_id, id, booking_item_id, kind (CANCELLATION | NO_SHOW), segment_ids (≥ 1, same item),
command_id, computed_at, policy_snapshot_ref, customer_charge_minor, company_fee_minor, currency
(item currency), supplier_charge_minor, supplier_currency (item cost currency, null when
fulfilment_mode = OPERATIONS), fx_rate_id (when the customer charge is converted from the
supplier charge), override_reason, override_approved_by`.

A segment references the charge of its cancellation (`cancellation_charge_id`) and of its
current outcome (`outcome_charge_id`, only for `NO_SHOW`). Charge records are never updated; a
corrected outcome points to a new record (or none), and `T` only counts records referenced by
current facts.

### 6.2 Computation (deterministic, inside the command)

1. Policy: the snapshot taken at booking time — hotel/supplier policy on the item
   (`cancellation_policy_snapshot`) for the supplier side; the product's selling policy for the
   customer side. For **hotel stays** the customer charge equals the hotel's charge (OD-23):
   `customer_charge = supplier_charge` converted into the item currency (§2.2) when currencies
   differ (`fx_rate_id` recorded).
2. Tiers are evaluated against the time between the cancellation instant and the segment's
   start (`local_start_date` + `local_time` in `tz`), using the policy's tier table:
   `FULL`, `NIGHTS (n)`, `PERCENT (basis points, integer)`, `FIXED (minor units)`, `NONE`.
   Night amounts = the segment's share allocated over its nights by §2.3.
3. No-show: the policy's no-show tier applied **only to segments in `A`** (not cancelled).
4. **Override:** the command may replace the computed supplier charge with the amount the
   hotel actually charged (reason required). If the override changes the customer charge, the
   command needs four-eyes approval (A).
5. **Acceptance check:** cancellation and no-show commands carry the charges the user saw
   (`accepted_charges`); if the server's computation differs → `409 charges_changed`.
   The preview comes from `GET …/cancellation-quote` (same function).

### 6.3 Company fee (OD-23) — snapshot

At item creation the tenant's active `catalog.company_fee_rule`s that match the item
(service type / product) are **copied into `booking_item.company_fee_rule_snapshot`** (JSON,
schema-validated: `kind CANCELLATION|NO_SHOW`, `calc FIXED|PERCENT_OF_CHARGE|PERCENT_OF_PRICE`,
`value` (minor units or basis points), `currency`). Later rule changes never affect existing
items. The fee is computed once per charge record of the matching kind, only when the charge's
customer amount is > 0 (A), and stored in `company_fee_minor`. No snapshot → no fee.

## 7. One job of a multi-job segment cancelled late

A segment split across vehicles has one job per part (`12` §1). When **one** part is cancelled
late (`EN_ROUTE`/`ARRIVED`) while another part of the same segment is `CLIENT_ON_BOARD` or later,
`23` §5.0 cancels only that job and the segment stays (it ends `DONE` if any part completed).

- **Customer side:** no automatic charge and no automatic price change: the segment is
  delivered. Any price reduction is a commercial decision through `booking.change_price` (HIGH,
  audited), which changes `T` and therefore re-recognizes the item.
- **Execution side:** the cancelled part's late-cancellation cost (driver or supplier
  assignment rate, if the rate defines one) accrues as an execution cost (§8) on the job.
- An Issue is opened on the segment (`12` §7).

## 8. Execution costs (not part of item recognition)

| Fact | Posting (cost of sales of the job's service type; dimensions job, run, booking item) |
|---|---|
| `ops.job.completed`, assignment to an own driver/rep/guide paid **per job** | Dr `50x0` / Cr `2010 Driver payables` (rate snapshot on the assignment) |
| `ops.job.completed`, assignment to a **supplier** (subcontracted job) | Dr `50x0` / Cr `2000 Supplier payables` (`assignment.agreed_cost_minor` snapshot) |
| `ops.job.cancelled` while `EN_ROUTE`/`ARRIVED` and the assignment rate has a late-cancel amount | Dr `50x0` / Cr `2010` or `2000` |
| `ops.run.completed`, resource paid **per run** | Dr `50x0` / Cr `2010` or `2000`; booking-item dimension left empty; margin reports allocate by pax (A) |
| Per-day driver rates | Daily accrual job per driver and local date with ≥ 1 completed job (A, OQ-OPS-3) |

- Execution costs are **not** reversed by item outcome corrections: the work was done. They are
  corrected only by `fin.adjust_execution_cost` (reason, four-eyes), which posts a reversal and
  a new accrual.
- New columns: `ops.assignment.agreed_cost_minor`, `agreed_cost_currency`,
  `late_cancel_cost_minor`, `rate_basis (PER_JOB | PER_RUN | PER_DAY | NONE)` — snapshots taken
  when the assignment is created.

## 9. Commitments are not journal entries

- A confirmed reservation, an availability hold (`23` §8a) and an accepted supplier offer are
  **commitments**: tracked as open records with expected amounts, never posted. The supplier
  payable arises at recognition (`SUPPLIER` items, §5) or at execution (§8).
- If the tenant pays a supplier **before** delivery (prepaid hotel): Dr `1140 Supplier advances` /
  Cr `1010 Bank`. Settlement allocation (`fin.settlement_allocation`) applies advances against
  the payable once recognition creates it; no automatic netting.
- Reversing or correcting an item's recognition never touches commitments; releasing a hold or
  cancelling a reservation posts nothing (charges come only from `booking.service_charge`).

## 10. Payments, refunds and cash

| Fact | Entry |
|---|---|
| `pay.payment.captured` (non-cash: card, bank, B2B, marketplace) | Dr clearing account of the method (`1120` provider / `1010` bank / `1110` marketplace) / customer side by §4 split (Δ > 0) |
| `pay.payment.settled` (provider payout to bank) | Dr `1010` (net) + Dr `5300` (fees) / Cr `1120` |
| `pay.payment.reversed` (reversal payment, non-cash) | Exact mirror of the captured entry, then §4 normalization |
| `pay.refund.completed`, `reason_kind = DEPOSIT_RETURN` | Customer side by §4 split (Δ < 0: from deposits, then receivable) / Cr payout account (`1120` or `1010`) |
| `pay.refund.completed`, `reason_kind = ALLOWANCE` | Dr `4900 Customer allowances` / Cr payout account — approved goodwill or compensation, outside item recognition |
| CashCollection `RECORDED` (CASH payment `CAPTURED`) | Dr `1020` (collection currency) / customer side by §4 split (FX §11.1 when currencies differ) |
| CashCollection `CONFIRMED` (CASH payment `SETTLED`) | Dr `1000` / Cr `1020` |
| CashCollection `WRITTEN_OFF` (four-eyes) | Dr `5500` (or `1130 Driver receivables` per policy) / Cr `1020` |
| CashCollection `NOT_COLLECTED` (four-eyes; reversal payment of the CASH payment) | Mirror of the `RECORDED` entry, then §4 normalization (the customer owes again) |
| Marketplace payout settling many bookings | Dr `1010` net + Dr `5200` commission / Cr `1110` gross (allocated per booking by `fin.settlement_allocation`) |

- **Refund `reason_kind` is a commanded fact** of the refund (`DEPOSIT_RETURN` or `ALLOWANCE`),
  chosen when requested and visible to the four-eyes approver. This is what makes the end state
  order-independent: a deposit return never becomes P&L, an allowance always is.
- CASH payments post only through CashCollection transitions (`23` §7.3); their payment events
  post nothing.
- Refund cap: unchanged (`13` §5), evaluated in the payment currency under a row lock.

## 11. Foreign currency

### 11.1 Customer money in another currency
One entry: the received currency is debited on the asset account and credited on its FX position
account; the booking currency is debited on its FX position account and credited on the
customer side (§4). The booking-currency amount is `convert(received)` at the recorded rate
(`14` §5.1 example, vector `V02`).

### 11.2 Supplier money in another currency
Same pattern on the supplier side.

### 11.3 FX results and close-out (A)
Base amounts are computed at each entry's own rate (§2.4), so foreign-currency accounts carry
historical base values. Two mechanisms turn the differences into FX results:
1. **FX position in the base currency** (`1900-<base>`) accumulates the real gain or loss in
   base money (e.g. a customer credited EUR 50.00 for EGP that later sold for EUR 49.07). It is
   closed by an ordinary entry to `4200`/`5400` (vector `V09`, step 4).
2. **Base residues** — a non-base-currency account whose currency balance is zero but whose
   base balance is not — are cleared by an `fx_revaluation` entry of base-only lines (§2.5);
   any net base amount goes to a base-only line on `4200`/`5400` in that currency (vector `V09`,
   step 5). Period-end revaluation of open foreign balances, if the accountant requires it, uses
   the same entry form.

## 12. Idempotency of postings

Posting key = `<source_type>:<source_id>:<fact>` (e.g. `payment:<id>:captured`,
`cash_collection:<id>:confirmed`), and for recognition `item_recognition:<item id>:<sha256 of the
canonical T>`; normalization uses `<parent posting key>:normalize`. The key is UNIQUE per tenant,
so a replayed event cannot post twice.

## 13. Derived booking payment status (`23` §7.4) — definition (A)

Per booking, in the booking currency, from ledger lines on the customer position:
`P` = customer money received (payments + cash recorded, net of payment reversals),
`F` = deposit returns and allowances refunded, `N = P − F`.
`Adue` = amount due = `Σ` over the booking's items of: for a non-final active item its
`price_share` total (allocation for package children); for a final item its current `T`
revenue + fee lines (item currency).

Precedence (total):
1. `P = 0` and `Adue = 0` → `PAID`; `P = 0` → `UNPAID`;
2. `F > 0` and `N = 0` → `REFUNDED`;
3. `N > Adue` → `OVERPAID`;
4. `N = Adue` and `F > 0` → `PARTIALLY_REFUNDED`;
5. `N = Adue` → `PAID`;
6. otherwise (`0 ≤ N < Adue`) → `PARTIALLY_PAID`.

## 14. Confirmation guards derived from money (`23` §5.2)

- **B2C stay** may enter `CONFIRMED` only if the booking's customer position covers every
  active B2C stay item of the booking in full: `D − R ≥ Σ sell amounts of those items not yet
  recognized` (booking currency).
- **B2B stay** (customer belongs to an organization with an agreement): confirmed only if
  (a) net money received for the booking (`N`, §13) ≥ `ceil(prepayment_pct_bp × Σ sell of its unrecognized
  active stay items / 10000)`, and (b) the organization's exposure after confirmation — open
  receivables of all its bookings plus unpaid remainders of its confirmed, unrecognized items,
  converted at the reference rate into the agreement currency — is ≤ `credit_limit_minor`.
  Payment is due `due_days` after delivery (open item due date).
- These guards are checked inside the confirm command under row locks on the booking; a failure
  returns `422 guard_failed` with the missing amount.

## 15. Invariants (each becomes a database or contract test)

| Id | Invariant |
|---|---|
| L1 | Every entry balances per currency; every entry balances in base over all lines |
| L2 | Lines in the base currency have `base = amount`; base-only lines only in `fx_revaluation` entries and only in non-base currencies |
| L3 | Entries are append-only; a reversal mirrors its original exactly; one reversal per entry |
| L4 | No entry in a `CLOSED` period |
| CP | Customer position: `D ≥ 0`, `R ≥ 0`, `min(D, R) = 0` per booking and currency after every transaction |
| R1 | At most one effective recognition per item; its P&L lines equal `T(item)` after the recognizer ran |
| R2 | Recognition never posts while the item is held; release posts the current `T` |
| R3 | Package parent items never carry recognition lines |
| X1 | Execution-cost entries are never reversed by recognition |
| K1 | Posting keys are unique per tenant |
| F1 | Refund cap per payment (`13` §5) under concurrency |

## 16. Open for the accountant (OD-08)

Base currency of Tenant Zero; rounding mode; commission recognition (accrual at item
recognition proportional to recognized revenue is the architect's default proposal); VAT and
e-invoicing (OQ-FIN-2); whether allowances post to contra-revenue `4900` or an expense account;
company fee when the charge is zero; per-day driver cost accrual (OQ-OPS-3); FX revaluation
policy.
