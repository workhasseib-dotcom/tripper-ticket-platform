# SEC-1 — subscriber / customer roles can upload files (separate security review item)

| | |
|---|---|
| Opened | 2026-10-06T12:36:43Z by the controller on owner instruction ("Record SEC-1 separately … Open a separate security review item. Do not silently fix it inside Content Studio.") |
| Source | CONTENT-OS-DISCOVERY-v1 D7 (event content-os-discovery-20261006T122945Z, read-only): `upload_files` granted to `subscriber` and `customer` roles — not the WordPress default; registration closed; 4 users (no subscriber / customer users counted in D7 — **customer accounts created by WooCommerce checkout are a possible path; to verify**) |
| State | **OPEN — REVIEW_REQUIRED** · not a Content OS task · no fix authorized |
| Production | none |

## Why it matters
`upload_files` lets a logged-in account add files to the media library (and use media REST endpoints). If customer accounts can be
created (WooCommerce checkout / my-account), an untrusted user could upload files to the site. Exposure depends on allowed MIME types
(D9: webp / avif / heic added, no svg), any upload hardening, and whether customer registration is reachable.

## Proposed review (read-only first; separate lane, not Lane G)
1. Which code grants the capability (role definition in DB vs a plugin / mu-plugin adding it at runtime); when it was added.
2. Whether any customer / subscriber accounts exist or can be created (Woo "create account at checkout", my-account registration).
3. Media REST / async-upload reachability for those roles; allowed MIME list; existing uploads by non-admin users.
4. Business need (e.g. a customer document-upload feature such as passport collection — **must not be broken without a replacement;
   passport data belongs in the existing secure DocumentVault path, never the media library**).
5. Recommendation + owner-gated fix in its own reviewed Production change (e.g. remove the capability or scope it), with backup and
   #457 v2 before / after.

Owner decision will be needed after the read-only review (not before).
