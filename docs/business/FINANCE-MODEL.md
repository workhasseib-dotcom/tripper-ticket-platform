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

## 2. Tracked quantities

gross_revenue, supplier_cost, gross_margin, commission (receivable from suppliers),
affiliate_payable, partner_payable, settlements, refunds, adjustments.

## 3. Ledger approach

`financial_entry` is **append-only**. Corrections are reversal entries (`reversal_of`)
plus a new entry — never updates or deletes. Entries are created by domain events:

| Event | Entries |
|---|---|
| Booking confirmed | gross_revenue (sell), supplier_cost (cost), commission_receivable (if commissionable) |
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

- Each booking has a selling currency; each line keeps its supplier cost currency.
- Margin in selling currency uses the FX snapshot fixed **at quote approval** and stored
  on the quote; realized FX differences are recorded as adjustments by FINANCE.
- Reports declare the reporting currency and the FX snapshot date used.

## 5. Payments

MVP 1 records payment facts manually (`payment_record`: amount, method, reference, date).
No card numbers, CVV or bank credentials are ever stored. Online payment integration is
a later decision (OD-02) through a PCI-compliant hosted provider.

## 6. Controls

- Four-eyes on payouts, refunds above threshold, manual adjustments.
- Period close (monthly): entries dated in a closed period cannot be posted; corrections
  go to the open period.
- Daily reconciliation job: sum of booking-line sells = gross_revenue entries per booking;
  mismatches raise an alert.
