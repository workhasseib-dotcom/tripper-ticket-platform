# 15 — Communication Architecture

Status: PROPOSED. Message lifecycle: `23-STATE-MACHINES.md` §9.

## 1. Structure

```
Trigger (user · AI draft · automation policy · system event)
  → Composer: template version (channel, language) + variables from records (+ optional AI personalization)
  → Policy checks: consent, channel rules (e.g. WhatsApp 24-hour window / template requirement),
                   quiet hours, rate limits, risk class / approval
  → Message (DRAFT/PENDING_APPROVAL/QUEUED) → outbox → channel connector → provider
  → Delivery receipts (SENT/DELIVERED/READ/FAILED) via provider webhooks (verified, idempotent)
Inbound → webhook → Message(RECEIVED) → Conversation → classification → intake / support / ops
```

## 2. Channels

| Channel | Provider | Notes |
|---|---|---|
| WhatsApp | WhatsApp Business Platform — Cloud API direct or a BSP (OD-09) | Business-initiated messages outside the customer-service window require pre-approved templates; template approval status tracked per template version; opt-in recorded |
| E-mail | Transactional e-mail provider (TBD) | Per-tenant sender domains with SPF/DKIM/DMARC; inbound via provider parsing to a per-tenant address |
| SMS | Later | Same abstraction |
| Internal | Notifications + web push (PWA) | Staff and field users |

Connectors expose health, rate limits and errors like any integration (`10` §4).

## 3. Message record (required fields)

`tenant · customer · booking · channel · template + version · language · sender (user / AI-draft
approved by user / AI concierge reply under OD-22 (`09` §4a) / automation policy / system) · delivery state · timestamps · provider message
id · ai_action_id (if AI drafted) · conversation`. Bodies containing personal data are stored
encrypted with classification; logs carry ids only.

## 4. Templates and languages

- Per tenant, per channel, per language template versions; variables declared with schemas;
  previews with real data in the console.
- Initial languages: **English, Arabic, German, Russian**; additional languages are data
  (template versions), not code. Arabic is RTL in documents and portals.
- The template fixes operational/legal content (times, places, prices, policies); AI may only
  personalize within allowed variables and tone; translation of templates is a human-approved
  version.
- Standard library (tenant-editable): welcome, arrival confirmation, pickup confirmation,
  departure reminder, room-number request, passport request, tour reminder, driver details,
  payment reminder, upsell, follow-up, review request.

## 5. Consent and suppression

- Two separate checks: the **lawful basis** for the purpose (operational messages such as pickup,
  changes, reminders typically rely on the contract — to be confirmed by the tenant's legal
  review, OQ-SEC-1; marketing such as upsell or review requests requires recorded consent) and the
  **channel's own rule** (WhatsApp requires the customer's opt-in to receive messages from the
  business, independent of the lawful basis).
- Withdrawal is immediate and global for that purpose/channel; suppression is checked at send
  time, not only at draft time.

## 6. Reliability

- Outbox-driven dispatch with **at-least-once** semantics: retries reuse the message id as the
  idempotency key where the provider supports one, and provider message ids are unique; a
  provider timeout after acceptance can still, rarely, produce a duplicate on providers without
  idempotency support — such retries are limited and visible in monitoring.
- Retry with backoff on transient errors; permanent failures raise an issue on the booking if
  the message was operationally critical (e.g. pickup confirmation).
- Quiet hours per tenant/customer locale; urgent operational messages may override per policy.
