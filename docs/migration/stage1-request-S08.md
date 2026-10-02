# Stage-1 discovery request — S08 Travel Hub WordPress / WooCommerce (READ_ONLY_LEGACY_SOURCE)

**Status: prepared — to be approved and sent by the owner to whoever administers the site's database.**

Rules: WordPress is **not** a Travel OS target. Nothing is installed, modified or written; its database is not
changed. Run on a **backup copy** (preferred) or with a database account that has **SELECT-only** privileges.

Stage 1 may return **only**: schema/table presence, record counts, date ranges, status vocabulary, key names,
product/order types. **Not**: names, e-mails, phones, addresses, passport values, payment-reference values.

Steps for the administrator:

1. Restore the latest backup to a private database (or create a SELECT-only user).
2. Run `docs/migration/wordpress-readonly-discovery.sql` (replace the `wp_` prefix if different; skip the HPOS
   queries if `wp_wc_orders` does not exist; run §6 per form/booking plugin table found in §1).
3. Export each result set as CSV and send through the approved encrypted channel.
4. Drop the restored copy or the temporary user afterwards.

What the results answer: whether WooCommerce orders, booking/inquiry records, customer records, payment
references (presence only), transfer/tour requests, form submissions and booking ids not present elsewhere exist,
with counts and date ranges — so the owner can decide whether a redacted stage-2 sample is needed.
