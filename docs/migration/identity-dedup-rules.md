# Identity, dedup, round-trip and provenance rules

## 1. Booking identity (G2 — approved by the owner 2026-10-02, multi-tenant)

```
UNIQUE (tenant_id, source_system_or_channel, external_booking_id)
```

- Identity is always **per tenant**; nothing is ever deduplicated across tenants.
- Re-importing the same identity matches the existing booking; differing content becomes a **conflict** for
  review, never a silent overwrite.
- The same real booking seen in two sources is linked only when one source records the other's booking id;
  otherwise the pair is a **review candidate**.

## 2. Never canonical identity

Name, phone, e-mail, route, date and amount — **alone or combined** — never form identity and never cause an
automatic merge. They may contribute **signals** to a duplicate-review candidate, which a person decides.

## 3. Round trips (locked rule, owner 2026-10-02)

- **A round trip is ONE canonical booking**, containing separate legs / service items for outbound and return.
- Two legs never produce two canonical bookings by themselves.
- Each leg keeps its **source leg reference** when the source has one.
- Legs are grouped into one booking when the source identifies them as one booking (same source and external
  booking id with leg markers) or links them explicitly (a round-trip reference from one record to the other).
- Rows that only *look* like a round trip (mirrored route and dates, same guest name) but carry different
  external ids and no link are **not** grouped automatically: they become a review candidate "possible round
  trip"; a person decides, and the decision is recorded.

## 4. Customers and partners

- Source customer ids are kept per source; customers from several sources become one Customer only after review
  (CustomerMerge with audit).
- B2B partners (Organization) are matched by the owner-confirmed partner list, never by name similarity.

## 5. Provenance (every imported record)

Enough to answer: which tenant, which source, which export, which source record, which source timestamp, which
mapping version, which import run.

| Field / concept | Meaning |
|---|---|
| `tenant_id` | the tenant the record was imported into |
| `source_system` | registered source system (e.g. `travelhub_sheets`, `intui`, `travelhub_wordpress`) |
| `source_export_id` | the export file/run the record came from (with its checksum) |
| `source_record_id` | row or record id inside that export (tab + row, order id, …) |
| `external_booking_id` | the booking id in the source (bookings only) |
| `source_leg_ref` | the leg reference in the source, when present |
| `source_timestamp` | `ORIGINAL_TIMESTAMP` + `SOURCE_TIMEZONE` of the record's own time, if any |
| `mapping_version` | version of the mapping specification applied |
| `import_batch_id` | the import run; a batch is reversible as a whole |
| `imported_at` | instant of import |
| `payload_hash` | hash of the raw source record kept in staging |

Normalization never drops these: they travel with the record through quarantine, review and import.
