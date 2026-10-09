# Operator UX (design)

The copy/paste screen is the first proof and the template for every channel's review screen. Design follows the
approved Travel OS design system once it exists (no new visual language here).

## Paste screen

1. One large text area ("Paste the booking — e-mail, WhatsApp, voucher text"), tenant fixed by the session.
2. **Result panel** (same for every channel):
   - detected **provider** and **service** with confidence and the signals that led there;
   - **fields** grouped as booking / passengers / legs / price — each with its value, a confidence chip
     (high ≥ 0.9, medium ≥ 0.7, low), and the **evidence highlighted** in the original text on hover;
   - **missing fields** (red) and **warnings** (amber), each with the suggested follow-up question;
   - **duplicate status**: none / exact duplicate (link) / changed re-import (diff) / potential duplicate (side-by-side);
   - review state badge: READY FOR REVIEW · QUARANTINED (reasons) · CONFLICT (reasons).
3. **Actions**: **CONFIRM** (disabled while QUARANTINED; for CONFLICT requires ticking "I checked the existing
   booking") · **EDIT** (inline; every edit is recorded and re-checks the item) · **REJECT** (reason required) ·
   **SAVE DRAFT**.
4. After CONFIRM: "Booking draft sent to Booking Core" with the booking link once committed.
5. **Not saved — possible card number**: when the paste holds a number that may be a payment card
   (`SENSITIVE_NUMERIC_AMBIGUITY`), nothing is saved; the panel names the line and field label ("line 11 — Note")
   from `sensitiveReview`, never the digits, and asks the operator to remove or mask that number and paste again.
   E-mail items (and WhatsApp items with configured message retention, OD-32) with a withheld number appear as
   QUARANTINED "Check the original message".

## Queues

Inbox by review state (Ready, Quarantined, Conflict, Saved drafts), filters by channel, provider, service, date;
bulk upload screen shows the TOTAL / VALID / READY / DUPLICATE / CONFLICT / QUARANTINED / REJECTED summary with
links per row.

## Rules

- Access control in the API, not by hiding buttons (`../06-AUTHORIZATION.md`).
- Passport numbers never shown (they are not stored); "passport received" badge only.
- Mobile layout for supervisors; keyboard-first for operators.
- Operations output (jobs, dispatch, driver sheets) is **downstream** of Booking Core — not part of UOI-1.
