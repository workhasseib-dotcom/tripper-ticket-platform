# OWNER-INPUT-G5-OPERATING-FLOW-v1 — permit / passport operating flow · SECURE_PASSPORT_IMAGE_STORAGE_REQUIRED

> **SUPERSEDED IN PART 2026-10-07T02:30Z by OWNER-DECISIONS-QT5-QT7-v1:** permanent secure storage replaced by SECURE_TEMPORARY_PASSPORT_HANDLING_REQUIRED (same-day deletion after permit issuance); Q-T5 closed; §B-amend replaced by §B-amend-FINAL.

Recorded: 2026-10-06T22:11Z (UTC) · Controller · Authority: owner "OWNER INPUT — G5 PERMIT / PASSPORT OPERATING FLOW"
Builds on OWNER-DECISION-CHECKPOINT-MANUAL-v1. Corrects every earlier "DocumentVault-only" statement (DocumentVault does NOT
provide the required storage). No Production write. Theme + Content OS HOLD.

## 1. G5 owner inputs — CLOSED
| Item | Owner input |
|---|---|
| Checkpoint recording | **OPS MANUAL SELECTION**, recorded by Ops in the permit workflow. No automatic derivation, no customer selection. Permit-required booking stays PENDING_PERMIT until the required permit information is operationally complete. |
| Permit submission | **OPS DATA → PERMIT EXPORT SHEET → Ops sends / submits the permit package to the authority.** Sheet: full name (every passenger) · nationality (every passenger) · hotel · room number(s) · movement date · movement time · vehicle details · driver details · checkpoint selected by Ops. Passport images handled separately from the sheet. No authority API, no automated submission. |
| Customer passport receipt | **WHATSAPP or EMAIL** = approved inbound channels, **not** storage. Customer → WhatsApp / Email → Ops receives → secure passport-document storage → booking stores secure document reference / status only. Never in order notes, free text, logs, public URLs, ordinary WordPress Media; no unnecessary duplication into internal email or other records. |

Reconciliation with earlier wording: "never in email" (earlier records) now means never as storage / never re-sent internally;
customer-sent inbound email is an approved receipt channel.

## 2. New pre-launch dependency — SECURE_PASSPORT_IMAGE_STORAGE_REQUIRED
| | |
|---|---|
| Why | Current DocumentVault does NOT provide the required secure image / document storage path |
| Required capability (owner) | private document storage · image / file support · inaccessible by public URL · access limited to authorized Ops roles · booking linked by opaque document id / reference · no passport binary / base64 in booking-status tables · no passport data in logs · upload / read audit trail · safe removal / retention control · customer source channel recorded only as EMAIL or WHATSAPP, never as the canonical document location |
| Gate | independently reviewed (Lane E) **before Public Booking ON** |
| Boundary | do NOT modify G1 / T1 / G2 to solve it; small isolated secure-document capability |
| Scoping | after the current G4 / G5 review determines the clean integration point (Lane C names it in the G4 freeze report) |
| Not a blocker for | W-RUNTIME, W-RATES |
| Related | SEC-1 (upload_files on subscriber / customer): the SEC-1 read-only review must confirm customers cannot place documents in ordinary Media |

## 3. Data-protection gap carried (owner question Q-T5)
The inbound copy stays in the WhatsApp chat / email mailbox after Ops moves the image into secure storage. Its retention or
deletion is not decided. Lane B leaves it as an OWNER INPUT placeholder.

## 4. Impact on lane orders
| Lane | Amend? | Change |
|---|---|---|
| Lane B (G5 docs) | **YES — small successor commit on top of frozen 9dac58bf before Lane E review** (text §B-amend) | checkpoint / export sheet / inbound channels; replace "DocumentVault" with "secure passport-document storage" + dependency; Q-T5 placeholder |
| Lane C (G4) | **YES** (text §C-amend) | no passport image capture / upload / display in G4; permit-booking customer states point to Ops contact via WhatsApp / Email; no new name / nationality storage; read-only report on existing per-passenger data + Ops permit export; recommend integration point for secure storage |
| Read-only baseline (E2) | no | — |
| Lane F (G3) | no | — |
| G5 resolver | stays CANCELLED | — |

Controller note: whether an Ops PERMIT EXPORT SHEET already exists in the runtime is unknown; Lane C reports read-only. If it does
not exist, an Ops-only export becomes a separate, reviewed change outside G1 / T1 / G2 — scoped only after that report.

---

# Appendix

## §B-amend — Lane B
```
OWNER DIRECT — LANE B, G5 AMENDMENT. Your docs delta 9dac58bf stays frozen as is. Make ONE successor docs commit on top of
9dac58bf (doc 16 + any line in 13 / 14 / 15 that conflicts) that closes the OWNER INPUT items in doc 16. DOCS ONLY.
1. Checkpoint: OPS MANUAL SELECTION, recorded by Ops as part of the permit workflow. No automatic derivation, no customer
   selection. A permit-required booking stays PENDING_PERMIT until the required permit information is operationally complete.
2. Permit submission: OPS DATA → PERMIT EXPORT SHEET → Ops sends / submits the permit package to the authority.
   Sheet fields: full name (every passenger); nationality (every passenger); hotel; room number(s); movement date; movement
   time; vehicle details; driver details; checkpoint selected by Ops. Passport images are handled separately from the sheet.
   No authority API, no automated submission. The sheet is sensitive: never in order notes, free text, logs or public URLs.
3. Passport receipt: customers may send passport images via WhatsApp or Email — approved INBOUND channels, not storage.
   Flow: customer → WhatsApp / Email → Ops receives → secure passport-document storage → booking keeps only a secure
   document reference / status. Record the source channel only as EMAIL or WHATSAPP. Never copy images into order notes,
   free text, logs, public URLs or ordinary WordPress Media; do not duplicate them into internal email or other records.
4. Replace every "DocumentVault" reference: the current DocumentVault does NOT provide this. Write "secure passport-document
   storage" and carry the explicit technical dependency SECURE_PASSPORT_IMAGE_STORAGE_REQUIRED (not yet available;
   independently reviewed before Public Booking ON). Do not describe a storage mechanism that does not exist.
5. What happens to the inbound WhatsApp / Email copy after secure storage: leave as an OWNER INPUT placeholder until I decide.
Remove the earlier UNKNOWN / OWNER INPUT items 1–4. Freeze the successor; `git diff --stat c9fd8930..<successor>` = docs paths
only; one event; then STOP. Lane E reviews c9fd8930..<successor> as one docs delta (not 9dac58bf alone).
```

## §C-amend — Lane C (G4)
```
OWNER DIRECT — LANE C, G4 AMENDMENT. Applies on top of my G4 release and replaces its passport line.
- G4 must NOT capture, upload, store or display passport images, and must not reference DocumentVault (it does not provide
  secure image storage). No passport upload field anywhere in G4.
- Permit-required bookings: the customer-facing request / confirmation states say that Travel Hub Operations will contact
  them for the permit documents, which they may send by WhatsApp or Email. Use only contact details already approved in the
  site configuration — invent none. No promised times, no checkpoint wording.
- Do not build new storage for passenger names / nationality in G4. Report read-only (no change) whether the 5048bc0f runtime
  already holds per-passenger name / nationality, and whether an Ops permit export already exists (file + function).
- Secure passport-document storage is a separate later capability (SECURE_PASSPORT_IMAGE_STORAGE_REQUIRED). In your freeze
  report, name the clean integration point you recommend for it — do not build it.
Everything else in my G4 release stays as written.
```

## Addendum 22:12Z — events received while recording
- **Lane B** froze docs delta **9dac58bf93af6af898b314f8eac128f84c1c0914** on c9fd8930 at 22:02Z (event laneb-g2-docs-9dac58bf-20261006T220213Z):
  docs/release/step15 13 (M1, M2, G1-M2), 14 (runbook line, G1-M3), 15 owner adoption copy (unsigned), 16 G5 procedure; 4 docs
  files only; payload / G1 / T1 untouched. Its doc 16 leaves exactly the items this input closes as OWNER INPUT → §B-amend
  produces one successor commit; Lane E reviews c9fd8930..successor. Lane B also posted the late G2 freeze event
  laneb-g2-frozen-c9fd8930-20261006T220213Z.
- **Read-only baseline** w-runtime-prep-baseline-20261006T220848Z (read-only SSH, production_mutation false, writes 0):
  manifest 1,701 files = pinned d19a79de (0 drift) · 8 / 8 payload PRE files MATCH 8fb22f70 blobs · regions 62–74 13 / 13 MATCH
  (frozen source has no name field; live permit field absent — G1 data not yet deployed, expected) · T2 ON · public Transfer
  Booking OFF · proxy 458 MATCH · maintenance NO · **G1-M1 PASS** (travelhub-quotation not installed; channels constant undefined).
  **#457 v2 NOT RUN** — the approved fp457-v2.php method needs `wp eval-file`, which text E2 forbade (owner question Q-T6).
  Informational: live locations 75–78 (Sharm El Sheikh, Cairo, Luxor, Aswan hotel zones) are outside the frozen 62–74 source →
  at runtime they take the owner-decided D-A fallback (AUTO_CONFIRMED + PENDING_PERMIT, UNRESOLVED_REGION_PERMIT_FALLBACK).
