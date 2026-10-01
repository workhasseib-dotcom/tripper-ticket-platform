# 14 — Finance Architecture

Status: PROPOSED (ADR-0023). The owner decided the recognition **principle** for Tenant Zero on
2026-10-01 (§3: at delivery; receivable if unpaid; deposits before). Posting details, base
currency, tax and e-invoicing remain to be confirmed with the accountant (OD-08).

## 1. Principles

1. **Financial truth is the ledger**, not the booking price. Booking/quote prices are
   commercial snapshots; finance posts what actually happened (sales, costs, payments, refunds,
   settlements, commissions, FX differences).
2. **Double-entry, append-only.** Every posting is a `JournalEntry` whose lines balance **per
   currency** and **in base currency**. Cross-currency events are posted through **FX position
   accounts** (one per currency) so each currency balances on its own, and any base-currency
   rounding residue goes to an **FX rounding** account (worked example in §5.1). Entries are never updated or deleted; corrections are
   reversing entries (`reverses_entry_id` unique — one reversal per entry).
3. **Integer minor units + ISO currency.** No floats. Currency exponent from ISO 4217 (e.g.
   EGP 2, EUR 2, USD 2, GBP 2; JPY 0 if ever needed).
4. **Every entry has a source** (`source_type`, `source_id`: payment, refund, booking item
   completion, supplier invoice, settlement, manual journal) and a correlation to the event
   that caused it; manual journals require four-eyes.
5. **Periods**: postings into a closed period are refused.

## 2. Chart of accounts (default template, tenant-editable)

| Group | Accounts (examples) |
|---|---|
| Assets | Cash on hand (per currency), Bank (per account/currency), Cash in transit (driver collections), Customer receivables, Payment provider clearing, Marketplace receivables |
| Liabilities | Supplier payables, Driver payables, Customer deposits / deferred revenue, Refunds payable, Commissions payable, Taxes payable |
| Income | Revenue by service type (transfer, tour, activity, stay, extras — packages are recognized on their components), Cancellation fees, FX gains |
| Expenses | Cost of sales by service type (supplier cost, driver cost, fuel/vehicle if internal), Commission expense, Payment fees, FX losses, Write-offs |

## 3. Posting model (examples)

| Event | Debit | Credit |
|---|---|---|
| Customer pays deposit online (before service) | Provider clearing | Customer deposits (liability) |
| Provider payout to bank | Bank | Provider clearing (− fees → Payment fees expense) |
| Service delivered (owner decision 2026-10-01: revenue is recognized when the service is delivered) | Customer deposits (if paid in advance) / Receivable (if not yet paid) | Revenue (service type) |
| Supplier cost accrued on completion | Cost of sales | Supplier payable |
| Driver cash collected (CashCollection RECORDED; CASH payment CAPTURED) | Cash in transit (driver sub-ledger) | Customer deposits / Receivable |
| Driver hands over cash, finance confirms (payment SETTLED) | Cash on hand | Cash in transit |
| Cash disputed | — (no posting; the open cash-in-transit balance stays visible and ages) | — |
| Cash written off (customer paid, cash lost / not handed over; four-eyes) — the CASH payment stays `CAPTURED` (debt paid, never settled into company cash) | Write-offs expense (or Driver receivable, per policy) | Cash in transit |
| Item outcome corrected (e.g. `COMPLETED` → `NO_SHOW`) | Reverse the previous recognition (revenue **and** cost accruals); post the new one (fee per policy) | (mirror) |
| Cancellation / no-show fee retained (per product or hotel policy) | Customer deposits / Receivable (if unpaid, e.g. B2B) | Cancellation fees (income); for hotels also Cost of sales against Supplier payable for what the hotel charges |
| Cash not collected (dispute: customer never paid; four-eyes) — reversal payment of the CASH payment, no write-off | Customer deposits / Receivable | Cash in transit |
| Marketplace payout with commission withheld (gross 100, commission 15, net 85) | Bank 85 · Commission expense 15 | Marketplace receivable 100 |
| Refund completed | `DEPOSIT_RETURN`: Customer deposits (then Receivable if no deposit is left) · `ALLOWANCE`: Customer allowances (contra-revenue) — `contracts/finance/posting-rules.v1.md` §10 | Provider clearing / Bank |
| Supplier settlement | Supplier payable | Bank |
| Commission accrued | Commission expense | Commissions payable |

**Owner decision (2026-10-01) for Tenant Zero:** revenue is recognized **when the service is
delivered**. Money received before delivery is a customer deposit (liability), never revenue.
If the service is delivered and the money has not arrived (e.g. a B2B agent paying at month
end), the revenue is recognized at delivery against a **receivable** on that customer. Other
tenants may configure another policy; it is implemented as posting rules, not code forks.
Base currency, VAT and e-invoicing remain open (OD-08, with the accountant).

*Proposed mechanism (architect — to be confirmed with the accountant, OD-08; specified exactly in `contracts/finance/posting-rules.v1.md` with executable vectors):*
**One effective recognition per item:** finance keeps, per component item, one current
recognition = revenue or fee **plus** the related cost-of-sales / supplier-payable accrual. Every
item-final event (`booking.item.completed`, `.no_show`, `.failed`, `.outcome_corrected`) is handled
idempotently per item: compute the target recognition; if it differs from the current one,
reverse the current one (revenue **and** cost accruals) and post the target. Example (prepaid
hotel stay, guest paid 100, hotel cost 70; the hotel later reports a no-show and charges 23,
company fee optional): completion → revenue 100, cost 70; correction → reverse both; post fee
income 23 (+ optional company fee) and cost 23 payable to the hotel; refund the rest of the
deposit. Cancelled legs of an item that ends `COMPLETED` contribute only their cancellation fee
(posted on `booking.segment.cancelled`); their price is excluded from recognized revenue. (The
"fee retained" row above **is** the `NO_SHOW` recognition or the segment's cancellation fee —
never an extra posting on top of them.)
Recognition held by an "unconfirmed service" Issue is released when that Issue is resolved
**or dismissed** (`ops.issue.resolved` / `ops.issue.dismissed`); reopening it does not reverse a
released recognition — later changes go through the outcome command.

*Proposed details (architect — to be confirmed with the accountant, OD-08):* recognition runs on
every item-final event of **component items only** (a package's parent item recognizes nothing;
its price is allocated to the children by `revenue_allocation`); an item `COMPLETED` with one
failed leg recognizes its revenue and the failed leg's refund/credit is a separate posting per
policy; for `NO_SHOW`, revenue is the no-show/cancellation fee per the applicable policy (for
hotels, owner decision OD-23: the hotel's charge plus the optional company fee, and the rest of
the deposit is refunded) and, for other products, the rest is refunded or retained per policy; `FAILED` recognizes no revenue. Recognition is **held** while an "unconfirmed service"
Issue is open on the item. On `booking.item.outcome_corrected` finance reverses the item's
previous recognition (revenue **and** cost accruals) and posts the new one. A receivable opens at recognition only for the
unpaid amount; before delivery, expected payments are tracked as PaymentIntents (not
receivables).

## 4. Receivables, payables, settlements

- Open items per customer/partner (receivable) and per supplier/driver (payable), with due
  dates and ageing; settlements allocate payments to one or many open items (e.g. a
  marketplace payout covering 40 bookings).
- Supplier invoices (later: via supplier portal) are matched to accrued payables; differences
  require review.
- Driver costs (per job or per day rates) accrue from completed jobs.

## 5. Multi-currency

- Supported at minimum: **EUR, USD, GBP, EGP**; currency list is data.
- Each tenant has a **base currency** (OD-08 for Tenant Zero).
- Every monetary line stores **original currency + original amount**; ledger lines also store
  **base amount + fx_rate_id**; `fx.exchange_rate` stores rate, source, timestamp and kind.
- Historical amounts are never rewritten when rates change. Revaluation of open foreign-currency
  balances (if the accountant requires it) posts separate FX gain/loss entries.
- Quote/booking FX: the rate used at quoting is stored on the quote line (`fx_rate_id`); payment
  in another currency than the booking records the conversion and the FX difference.

### 5.1 Worked example: EGP cash against a EUR receivable

Base currency EUR. Receivable EUR 50.00 (5,000 minor). Driver collects EGP 2,650.00 (265,000
minor); conversion rate at collection 1 EUR = 53.00 EGP (→ EUR 50.00). One journal entry:

| Account | Currency | Debit | Credit | Base (EUR) |
|---|---|---|---|---|
| Cash in transit | EGP | 265,000 | | 5,000 Dr |
| FX position (EGP) | EGP | | 265,000 | 5,000 Cr |
| FX position (EUR) | EUR | 5,000 | | 5,000 Dr |
| Customer receivable | EUR | | 5,000 | 5,000 Cr |

EGP lines balance (265,000 = 265,000), EUR lines balance (5,000 = 5,000), base lines balance.
Base amounts are allocated per currency group so that every group — and the entry — balances in
base without residue lines; when the EGP is later deposited and converted at a different rate,
the FX position accounts carry the difference into **FX gain/loss** (exact rules:
`contracts/finance/posting-rules.v1.md` §2 and §11; vector `V09`). Refunds in a
currency different from the original payment use the same pattern; the refund cap (`13` §5)
is evaluated in the payment's currency.

## 6. Derived views (read models, never edited)

Gross revenue, net revenue, margin by booking / item / service type / source / route / supplier
/ salesperson / period; cash collection; outstanding receivables/payables; refunds; booking
payment status (`23` §7.4). Every figure is reproducible from ledger lines.

## 7. Controls

- Four-eyes: refunds, write-offs, cash marked not collected, manual journals, supplier rate changes, price below floor.
- Database-level guards on money tables: append-only triggers, balanced-entry check (deferred
  constraint trigger per entry), unique reversal, refund cap under concurrency, composite
  tenant FKs, FORCE RLS — proven by adversarial tests (`19-TESTING.md`).
- Daily reconciliation jobs (fail closed without tenant context): ledger vs payments, ledger vs
  provider reports, cash-in-transit ageing, open items vs ledger balances; mismatches raise
  issues for finance.

## 8. Out of scope until decided

Statutory accounting/export formats, Egyptian tax e-invoicing / e-receipt obligations and VAT
treatment of tourism services (OQ-FIN-2), payroll. The ledger is designed to export to an
accounting system rather than to become one in v1.
