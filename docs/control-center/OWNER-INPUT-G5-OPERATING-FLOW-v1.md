# OWNER-INPUT-G5-OPERATING-FLOW-v1 — permit / passport operating flow · SECURE_PASSPORT_IMAGE_STORAGE_REQUIRED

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
| Lane B (G5 docs) | **YES — small amendment before Lane E review** (text §B-amend) | checkpoint / export sheet / inbound channels; replace "DocumentVault" with "secure passport-document storage" + dependency; Q-T5 placeholder |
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
OWNER DIRECT — LANE B, G5 AMENDMENT. Applies on top of my Lane B release and replaces any conflicting G5 line. DOCS ONLY.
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
Remove the earlier UNKNOWN items. Then continue as ordered: freeze → one event → STOP for the Lane E targeted review.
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
