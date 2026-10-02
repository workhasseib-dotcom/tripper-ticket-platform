-- Travel Hub WordPress / WooCommerce — READ-ONLY discovery (P14, source S08).
-- Stage 1 returns ONLY: schema/table presence, record counts, date ranges, status vocabulary, key names,
-- product/order types. No names, e-mails, phones, addresses, passport values or payment-reference values.
-- Approved approach (owner, 2026-10-02). Original note: no names, e-mails, phones, addresses or
-- message bodies. Every statement is a SELECT.
--
-- How to run (by the Travel Hub site administrator, not by Travel OS):
--   * preferably on a restored copy of a backup, or with a database user that has SELECT only;
--   * never on the live database with a user that can write;
--   * replace the table prefix `wp_` everywhere if the site uses another prefix
--     (SELECT option_value FROM wp_options WHERE option_name = 'siteurl' confirms the prefix works);
--   * send back the result sets as CSV through the approved encrypted channel.
-- Times: post_date is the site's local time (the WordPress timezone setting, §0); *_gmt columns are UTC.

-- §0 Site time zone and WooCommerce settings that affect interpretation (configuration, not personal data)
SELECT option_name, option_value FROM wp_options
WHERE option_name IN ('timezone_string', 'gmt_offset', 'woocommerce_currency', 'woocommerce_version',
                      'woocommerce_custom_orders_table_enabled', 'db_version');

-- §1 Table inventory: every table with estimated rows and last update (finds booking/form plugin tables)
SELECT table_name, engine, table_rows AS estimated_rows, create_time, update_time
FROM information_schema.tables
WHERE table_schema = DATABASE()
ORDER BY table_name;

-- §1b Columns of every table (schema only)
SELECT table_name, ordinal_position, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = DATABASE()
ORDER BY table_name, ordinal_position;

-- §2 Content by post type and status with date range (legacy WooCommerce orders are post_type 'shop_order')
SELECT post_type, post_status, COUNT(*) AS n,
       MIN(post_date_gmt) AS first_gmt, MAX(post_date_gmt) AS last_gmt
FROM wp_posts
GROUP BY post_type, post_status
ORDER BY post_type, post_status;

-- §2b WooCommerce HPOS orders (only if wp_wc_orders exists in §1)
SELECT type, status, currency, COUNT(*) AS n,
       MIN(date_created_gmt) AS first_gmt, MAX(date_created_gmt) AS last_gmt
FROM wp_wc_orders
GROUP BY type, status, currency
ORDER BY type, status, currency;

-- §3 Order meta KEYS with counts (no values) — legacy storage
SELECT pm.meta_key, COUNT(*) AS n
FROM wp_postmeta pm JOIN wp_posts p ON p.ID = pm.post_id
WHERE p.post_type = 'shop_order'
GROUP BY pm.meta_key
ORDER BY n DESC;

-- §3b Order meta KEYS with counts — HPOS storage (only if wp_wc_orders_meta exists)
SELECT meta_key, COUNT(*) AS n FROM wp_wc_orders_meta GROUP BY meta_key ORDER BY n DESC;

-- §3c Non-personal value distributions: currency and payment method per order (codes, not personal data)
SELECT pm.meta_key, pm.meta_value, COUNT(*) AS n
FROM wp_postmeta pm JOIN wp_posts p ON p.ID = pm.post_id
WHERE p.post_type = 'shop_order' AND pm.meta_key IN ('_order_currency', '_payment_method', '_created_via')
GROUP BY pm.meta_key, pm.meta_value
ORDER BY pm.meta_key, n DESC;

-- §3d How many orders carry a payment transaction reference (presence only, never the value)
SELECT COUNT(*) AS orders_with_transaction_id
FROM wp_postmeta pm JOIN wp_posts p ON p.ID = pm.post_id
WHERE p.post_type = 'shop_order' AND pm.meta_key = '_transaction_id' AND pm.meta_value <> '';

-- §4 Order lines: item types and item-meta KEYS (finds transfer/tour fields such as pickup date or flight)
SELECT order_item_type, COUNT(*) AS n FROM wp_woocommerce_order_items GROUP BY order_item_type;
SELECT im.meta_key, COUNT(*) AS n
FROM wp_woocommerce_order_itemmeta im
GROUP BY im.meta_key
ORDER BY n DESC;

-- §4b Products sold: product types and counts (catalog, not personal data)
SELECT p.post_status, t.slug AS product_type, COUNT(*) AS n
FROM wp_posts p
JOIN wp_term_relationships tr ON tr.object_id = p.ID
JOIN wp_term_taxonomy tt ON tt.term_taxonomy_id = tr.term_taxonomy_id AND tt.taxonomy = 'product_type'
JOIN wp_terms t ON t.term_id = tt.term_id
WHERE p.post_type = 'product'
GROUP BY p.post_status, t.slug;

-- §5 Accounts by role (counts only)
SELECT um.meta_value AS capabilities, COUNT(*) AS n
FROM wp_usermeta um
WHERE um.meta_key = 'wp_capabilities'
GROUP BY um.meta_value;

-- §5b WooCommerce customer lookup table, if present (count and date range only)
SELECT COUNT(*) AS customers, MIN(date_registered) AS first_registered, MAX(date_registered) AS last_registered
FROM wp_wc_customer_lookup;

-- §6 Form and booking plugin tables: run COUNT(*) and MIN/MAX of the date column for each table that §1
-- shows with a form/booking/entry/submission/flamingo/inquiry/lead name, for example:
--   SELECT COUNT(*), MIN(<date column>), MAX(<date column>) FROM <table>;
-- and list its columns from §1b. Do not select any other column.
