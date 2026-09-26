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
entries plus a new entry. Refund entries reference their `payment_record`. Payables carry
`due_on`; settlement entries reference the payable via `settles_entry_id`, and
OPEN/PARTIAL/SETTLED is **derived** from their sum (never stored), which feeds the
dashboard "overdue payables" risk.
Entries are created by domain events, per booking line, according to the line's
`revenue_model_code`:

| Revenue model of booking line | Entries on booking confirmed |
|---|---|
| `NET_RATE_MARKUP`, `SERVICE_MARGIN` | `gross_revenue` (sell) + `supplier_cost` (cost) |
| `BOOKING_COMMISSION` (we sell at supplier's price and receive commission) | `commission_receivable` (commission) + `gross_booking_value_memo` (sell, memo only — **not** revenue) |
| `AFFILIATE_MARGIN` | as NET_RATE_MARKUP, plus `affiliate_payable` |
| `CORPORATE_SERVICE_FEE`, `CONTRACTING_REVENUE`, `DISTRIBUTION_REVENUE` | `gross_revenue` (fee) only |

Reported **Revenue** = sum of `gross_revenue` + `commission_receivable`; **Gross margin** =
Revenue − `supplier_cost`. Gross booking value (GBV) is reported separately. This prevents
commissionable bookings from being counted as full revenue.

| Event | Entries |
|---|---|
| Booking confirmed | per revenue-model table above |
| Booking attributed to partner/affiliate | partner_payable / affiliate_payable per agreement terms (pending until eligibility) |
| Booking cancelled | reversals + cancellation fee entries per supplier policy |
| Refund issued | refund entry linked to payment_record |
| Settlement paid | settlement entry clearing payables |

Commission eligibility (e.g. after travel completion, after payment received) is defined
per agreement (OD-05) and applied by a job; payouts require FINANCE preparation + OWNER
approval.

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

## 5. Payments

MVP 1 records payment facts manually (`payment_record`: amount, method, reference, date).
No card numbers, CVV or bank credentials are ever stored. Online payment integration is
a later decision (OD-02) through a PCI-compliant hosted provider.

## 6. Controls

- Four-eyes on payouts, refunds above threshold, manual adjustments.
- Period close (monthly, `financial_period`): entries dated in a closed period cannot be
  posted; corrections go to the open period.
- Daily reconciliation job per booking line, by revenue model: NET_RATE_MARKUP /
  SERVICE_MARGIN / AFFILIATE_MARGIN → `gross_revenue` = line sell and `supplier_cost` =
  line cost; BOOKING_COMMISSION → `commission_receivable` = sell × `commission_bp` and memo
  = sell; fee models → `gross_revenue` = fee. Mismatches raise an alert.
- **Revenue model of a booking line** is derived, never typed: hotel line from a
  `commissionable` offer/contract → BOOKING_COMMISSION (commission_bp copied); `net` →
  NET_RATE_MARKUP; plus AFFILIATE_MARGIN when the booking's attribution snapshot names an
  affiliate with an active agreement; service lines → SERVICE_MARGIN; fee lines → the
  agreement's revenue model.
- **Paid**: a booking is paid when the sum of `payment_record` (direction in, in the
  booking sell currency) ≥ total sell, or ≥ the deposit required by the active
  `approval_policy`; **credit** requires active `credit_terms` approved by FINANCE/OWNER
  (approver ≠ requester) with sufficient limit.
