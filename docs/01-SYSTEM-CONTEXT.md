# 01 — System Context

Status: PROPOSED. C4 level 1. External system capabilities marked *(unverified)* are not
assumed: each connector starts with a discovery step against the provider's official,
documented interface (see `10-INTEGRATIONS.md` §2).

## 1. Context diagram

```mermaid
flowchart LR
  subgraph People
    STAFF[Tenant staff<br/>sales · ops · finance · management]
    FIELD[Drivers · reps · guides]
    SUP[Suppliers]
    CUST[Travellers / customers]
    PADM[Platform operator<br/>break-glass only]
  end

  subgraph TOS[Travel OS]
    CORE[Travel OS platform<br/>multi-tenant]
  end

  subgraph Sources[Booking sources]
    TT[TripperTicket *(unverified API)*]
    WEB[Travel Hub website / WordPress<br/>*(unverified)*]
    FORMS[Direct web forms]
    B2B[B2B partners]
    MKT[Transfer marketplaces<br/>Intui · OnWayTransfers · FindTransfers · World Transfer<br/>*(unverified)*]
    OTA[Future OTA / channel APIs]
  end

  subgraph Channels[Communication]
    WA[WhatsApp Business Platform]
    MAIL[E-mail provider]
    SMS[SMS provider — later]
  end

  subgraph Services[Third-party services]
    LLM[AI model providers<br/>via AI Gateway]
    PAY[Payment providers *(TBD)*]
    FLT[Flight data provider *(TBD)*]
    MAPS[Maps / geocoding *(TBD)*]
    FX[Exchange-rate source *(TBD)*]
    GS[Google Sheets — bridge only]
    ACC[Accounting / e-invoicing — later *(TBD)*]
    OBJ[Object storage S3-compatible]
  end

  STAFF --> CORE
  FIELD --> CORE
  SUP --> CORE
  CUST --> CORE
  PADM -. audited .-> CORE
  TT <--> CORE
  WEB <--> CORE
  FORMS --> CORE
  B2B <--> CORE
  MKT <--> CORE
  OTA <--> CORE
  CORE <--> WA
  CORE <--> MAIL
  CORE --> SMS
  CORE <--> LLM
  CORE <--> PAY
  CORE --> FLT
  CORE --> MAPS
  CORE --> FX
  CORE <--> GS
  CORE --> ACC
  CORE <--> OBJ
```

## 2. External systems — role and trust

| System | Role | Direction | Trust | Notes |
|---|---|---|---|---|
| TripperTicket | Booking source / tool | in (+ out if API allows) | External, untrusted input | Adapter only; capability discovery first; no scraping (`11-TRIPPERTICKET.md`) |
| Travel Hub website (WordPress) | Sales/content channel | in (+ catalog out later) | External | Must not modify Production to integrate; read-only paths need owner approval |
| Direct forms | Lead / booking requests | in | Untrusted public input | Bot protection, rate limits |
| B2B partners | Bookings, allotments | in / out | Contracted, authenticated | Per-partner credentials, scoped |
| Transfer marketplaces | Bookings | in / out | External | Each via its documented interface or structured import |
| WhatsApp Business Platform | Customer messaging | in / out | External; inbound content untrusted | Provider/BSP choice open (OD-09); template + 24-hour-window rules apply |
| E-mail provider | Outbound + inbound parsing | in / out | Inbound untrusted | SPF/DKIM/DMARC for tenant domains |
| AI model providers | Inference | out (data leaves) | Processor | Only via AI Gateway with per-task data policy (`08`, `09`) |
| Payment providers | Payment links, captures, refunds | in / out | Processor; webhooks verified | Choice open (OD-10) |
| Flight data | Schedule / status | in | External | Choice and cost open (OD-11) |
| Maps | Geocoding, ETA | in | External | Choice open |
| FX source | Exchange rates | in | Reference data | Rate + source + timestamp stored |
| Google Sheets | Export / legacy bridge | in / out (controlled) | Not a source of truth | Controlled sync only (`10` §9) |
| Object storage | Files, generated documents | in / out | Infrastructure | Private buckets, signed URLs |

## 3. Boundary rules

1. Every inbound byte from an external system is **untrusted data**: validated, stored raw
   (encrypted where it contains PII), normalized by an adapter, and never executed or
   interpreted as instructions — including by the AI Brain (prompt-injection boundary,
   `09-AI-GOVERNANCE.md` §6).
2. Outbound calls go through connector modules with credentials per tenant, rate limits,
   retries with backoff, circuit breakers and health reporting.
3. Personal data sent to any third party (AI provider, messaging, payments) is limited to the
   minimum for the purpose and covered by that tenant's processing policy (OQ-SEC-1).
4. Travel OS never depends on undocumented behaviour of an external system unless the owner
   approves it explicitly for a named connector (ADR-0014).
