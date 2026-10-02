# Reconciliation spec (dry runs)

From `../20-MIGRATION.md` §4. A dry run passes only with **zero unexplained differences**; every difference
has a row reference and an explanation accepted by the owner.

| # | Check | Granularity | Source figure from | Pass condition |
|---|---|---|---|---|
| R1 | Records read = imported + quarantined + rejected + skipped | per source file/tab | extraction log | equal |
| R2 | Bookings per month, per service type, per channel | month × type × channel | authoritative source | equal |
| R3 | Per booking: dates, pax, service, legs, price, currency | per booking | authoritative source | equal, field by field |
| R4 | Selling value per period **per currency** | month × currency | authoritative source (not REVENUE tab) | equal |
| R5 | Payments received per period per currency and method | month × currency × method | S01 PAYMENTS / S09 | equal |
| R6 | Outstanding per customer/partner per currency | customer × currency | S09 / S10 | equal or explained |
| R7 | Supplier/driver costs per period per currency | month × currency | S01 / S10 | equal or explained |
| R8 | Orphans: bookings without customer, payments without booking, legs without booking | — | import report | zero unexplained |
| R9 | Duplicate identities and candidates reviewed | — | review queue | all decided |
| R10 | WordPress-only records (ids not found in other sources) | per type | S08 comparison | listed and decided by the owner |
| R11 | Passport numbers present in Travel OS | — | database scan | zero |
