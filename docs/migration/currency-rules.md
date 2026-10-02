# Currency rules

1. **Original currency is preserved.** Every amount is imported as integer minor units **in the currency the
   source recorded** (`CONVENTIONS` §7). No conversion at import; FX rates, where needed for reporting, are
   applied by Travel OS later with their own recorded rate.
2. **Missing currency → reject/quarantine, never guess.** A column-level currency (one currency for a whole
   tab or export) counts only when the owner confirms it in writing for that source and period; it is recorded
   in the field dictionary with the confirmation.
3. **Ambiguous symbols** (`$`, `£`, `ج.م`, `LE`, `L.E.`) map only through an owner-confirmed table per source;
   `$` is never assumed to be USD.
4. **Decimals:** parsed with the source's decimal and thousands separators (recorded per source); a value with
   more fractional digits than the currency's exponent is rejected (no rounding at import).
5. **Mixed currencies in one booking** are kept per line; totals are never summed across currencies.
6. **Negative amounts** (refunds, corrections) keep their sign and are imported as their own facts (Refund,
   correction), never netted into another row.
7. **Derived money columns** (totals, revenue, profit formulas) are not imported; they are used only as
   reconciliation figures.

Fill-in template for owner confirmations: [`crosswalks/currency-crosswalk.template.csv`](crosswalks/currency-crosswalk.template.csv).
Never aggregate different currencies before an explicit conversion layer exists.
