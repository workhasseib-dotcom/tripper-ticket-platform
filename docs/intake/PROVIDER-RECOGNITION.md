# Provider recognition

Providers: `INTUI` · `ONWAYTRANSFERS` · `FINDTRANSFERS` · `WORLD_TRANSFER` · `TRAVEL_HUB_DIRECT` · `TRIPPER` ·
`B2B_PARTNER` · `B2B_PARTNER_UNKNOWN` · `MANUAL` · `UNKNOWN`. Recognition is **independent of service recognition**:
`provider = UNKNOWN, service = TRANSFER` and `provider = B2B_PARTNER_UNKNOWN, service = TOUR` are valid, tested
states; service recognition never depends on identifying a known marketplace.

## Signals (deterministic, `recognize.ts`)

| Signal | Confidence | Note |
|---|---|---|
| Channel `MANUAL` | 1.0 | provider MANUAL |
| Connection of a partner API event | 1.0 | tenant config `partnerProviders` |
| Approved sender mapped to a provider (`approvedSenders[].provider`) | 0.9 | e-mail; forwarded mail uses the original sender found in the forward header |
| "Booked via / Provider / Source: …" label naming a profile | 0.9 | |
| Brand name in the text or file name (word boundary) | 0.7 | public brand names only |
| B2B partner name or domain from tenant config | 0.75–0.85 | |
| A self-named source ("Booked via: …") matching no profile or configured partner | `B2B_PARTNER_UNKNOWN` (0.5) | warning `b2b_partner_not_in_partner_list`; no identity-based duplicate check (references of unknown senders may collide) |
| Owner-confirmed channel default (e.g. WhatsApp → `TRAVEL_HUB_DIRECT`) | 0.6 | only if configured (OD-27) |
| Two providers within 0.15 of each other | → `UNKNOWN` (0.3) | never resolved by guessing |
| Nothing | `UNKNOWN` → quarantine `UNKNOWN_PROVIDER` | |

## Recognition profiles are not domain models

A profile (`config.ts`) holds only what is verified: the public brand names, a version, `layout:
NONE_DOCUMENTED`, an empty status vocabulary. **No partner template, field name, reference format or status
vocabulary is invented.** A layout is added only from captured documentation or approved real samples, as a new
profile version. Structure/template detection today distinguishes labelled forms, free text, tables and
structured events; partner templates: none documented.

Corrections by operators are collected as feedback with the profile id and version (`IntakeService.feedback`);
they never modify a profile automatically. A profile change is a reviewed, versioned change.
