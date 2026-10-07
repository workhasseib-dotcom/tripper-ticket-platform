# OWNER DECISIONS — D-AGREE + SEC-1-ORDER (DUX-PREVIEW stays open)

Received 2026-10-07T17:25Z (UTC; owner message after the 17:21Z status). Recorded by Travel OS (controller). Verbatim intent; layout only.

## 1. D-AGREE — Option A — CLOSED

- Close D-AGREE as superseded by OD-MARSA-74. Do NOT import the matching RMF ↔ legacy post 74 rate keys into the new automatic pricing model.
- Post 74 remains LEGACY · AMBIGUOUS · NOT CANONICAL NORTH · NOT CANONICAL SOUTH.
- New automatic Marsa pricing uses only the canonical Marsa Alam North / Marsa Alam South locations.
- Do not allow an old post-74 mapping or rate key to reintroduce automatic pricing through another import path.
- Historical records remain intact. Unexpected additional post-74 dependencies must be surfaced, not silently migrated.

Controller application: added as an explicit check to Lane E's G3 S3 review (any import path — G2 payload, id-map, capture,
rates apply, restore — that could re-create a priced 63↔74 key). A positive finding goes back to Lane F as a successor; it is not
fixed silently. G4 successor dependency "id-map RS-MARSA-N/S → canonical posts by code, never 74" stands.

## 2. SEC-1-ORDER — Option A — CLOSED

Authorize the SEC-1 READ-ONLY SECURITY REVIEW now. Evidence gathering and assessment only.

Allowed: inspect current security controls; authorization / capability boundaries; exposed endpoints and operational surfaces;
secrets-handling patterns; PII / privacy boundaries; logging / audit behavior; deployment / runtime security assumptions; produce
findings, severity and recommended remediation; identify prerequisites for Public Booking ON.

Not authorized: Production configuration changes; secret rotation; permission changes; firewall / server changes; plugin
installation / removal; destructive testing; Production writes; remediation implementation. Any remediation becomes a separate
reviewed successor.

SEC-1 stays independent and must not delay PI / REGION-S1 / A2 unless it finds a genuine critical safety blocker.

Controller application: order text SEC-1-READONLY-REVIEW-ORDER-v2.md (v1 upload_files items kept, owner scope added) dispatched to
the read-only lane, not Lane E (Lane E stays on PI → G3 S3).

## 3. DUX-PREVIEW — OPEN (pending owner visual acceptance)

Do not replace the live dashboard yet. Technical / review evidence accepted as sufficient to present the preview; visual acceptance
needs the owner's review of the rendered interface. Keep the live dashboard unchanged and rollbackable. No new build unless the
visual review asks for changes. On acceptance: record current live version for rollback → publish the reviewed Phase 2 page →
verify live rendering / data contract → independent post-publish smoke check.

## 4. PI + G3 reviews

Lane E order unchanged: PI 0312f455, then G3 S3 0a5deb49. PI REVIEW_GO → dispatch REGION-S1 immediately. G3 S3 REVIEW_GO → close
the G3 S2 condition; mark the G3 rates successor ready for later W-RATES sequencing. No W-RUNTIME or W-RATES Production authorization
is implied.

## 5. G5

No final G5 adoption request yet. Wait for Lane E's PI review to confirm PI-NSP and whether the four OWNER INPUT REQUIRED items are
genuinely unresolved; if so, return them as one concise owner decision block.
