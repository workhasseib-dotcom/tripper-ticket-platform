# PII classification and passport policy

## 1. Classes (aligned with `../16-SECURITY.md` §6)

| Class | Examples | Discovery and dry runs |
|---|---|---|
| P0 — none | counts, codes, product names, currencies, statuses | may be shared as is |
| P1 — contact | names, phones, e-mails, hotel names linked to a person | redacted in samples; real values only in the approved encrypted channel and staging |
| P2 — sensitive | passport/ID numbers, document scans, dates of birth, payment card data | **not exported**; metadata only (§3) |
| P3 — free text | notes, chat text, form messages | treated as P1 or P2 until reviewed; not used in samples |

## 2. Rules

- Samples for design are redacted: P1 values replaced by placeholders, P2 never included.
- **DATA_RESIDENCY = GERMANY / EU** (OD-24 approved); each external processor handling protected data is verified
  individually. Personal data
  travels only through the approved encrypted channel into approved storage, with least-privilege access.
- Nothing with personal data is committed to this repository or pasted into chats or tickets.
- Card numbers, CVV and full bank details are never imported.

## 3. Passport policy (owner decision, 2026-10-02)

**Passport numbers are not migrated by default.** During discovery and dry runs only metadata is mapped:

| Field | Meaning |
|---|---|
| `passport_required` | the service needs a passport (e.g. permit routes) |
| `passport_received` | the company has received the passport details (yes/no) — no number |
| `permit_required` | the service needs a permit |
| `permit_status` | state of the permit (values from the source, crosswalked) |

No passport number value is copied into Travel OS during discovery or dry runs. If a business process genuinely
requires the number, a **separate security and data-retention decision** must be opened and approved first,
defining: legal/business purpose, encryption at rest, access controls, audit logging, masking, retention
period, deletion policy and export restrictions. Until then no actual passport values are imported.

Target model (G1, approved 2026-10-02): these become entries of an extensible requirement structure —
`requirement_type` PASSPORT / PERMIT / ROOM_NUMBER, `required`, `status` NOT_REQUIRED / REQUIRED / REQUESTED /
RECEIVED / VERIFIED / NOT_AVAILABLE, `received_at`, `source`, item/leg reference — defined in the P2–P6
contracts. Migration rule: **actual passport number ⇒ DROP / REJECT; presence/status metadata ⇒ mapped.**
