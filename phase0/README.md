# Tripper Ticket Platform

Travel Growth, Distribution, Contracting, CRM, Marketing and Revenue Operating System
for Tripper Ticket — a standalone B2B2C travel distribution and growth company.

> **Status:** Phase 0 — canonical documentation. No application code yet.
> Broad application code is not written until the Architecture Gate and Security Gate pass
> (see `docs/decisions/DECISION-LOG.md` and `docs/product/DELIVERY-ROADMAP.md`).

## Independence

Tripper Ticket is an independent company platform. It shares **no code, database,
credentials, customers, brand assets or business rules** with Travel Hub Egypt or any
other business. A future connection to any operator (including Travel Hub) happens only
through a versioned, authenticated API contract — never through shared databases or
shared code. See `docs/architecture/DOMAIN-OWNERSHIP.md` §1.

## Documentation map

| Area | Document |
|---|---|
| Product | [PRODUCT-VISION](docs/product/PRODUCT-VISION.md) · [MVP-SCOPE](docs/product/MVP-SCOPE.md) · [DELIVERY-ROADMAP](docs/product/DELIVERY-ROADMAP.md) · [DEFINITION-OF-DONE](docs/product/DEFINITION-OF-DONE.md) · [MARKETING-OS](docs/product/MARKETING-OS.md) · [CRM-SALES](docs/product/CRM-SALES.md) · [HOTEL-CONTRACTING](docs/product/HOTEL-CONTRACTING.md) |
| Business | [BUSINESS-MODEL](docs/business/BUSINESS-MODEL.md) · [FINANCE-MODEL](docs/business/FINANCE-MODEL.md) · [ATTRIBUTION-MODEL](docs/business/ATTRIBUTION-MODEL.md) |
| Architecture | [ARCHITECTURE](docs/architecture/ARCHITECTURE.md) · [DOMAIN-OWNERSHIP](docs/architecture/DOMAIN-OWNERSHIP.md) · [ERD](docs/architecture/ERD.md) · [STATE-MACHINES](docs/architecture/STATE-MACHINES.md) |
| Security | [SECURITY-MODEL](docs/security/SECURITY-MODEL.md) · [RBAC](docs/security/RBAC.md) · [AI-GOVERNANCE](docs/security/AI-GOVERNANCE.md) |
| Decisions | [DECISION-LOG](docs/decisions/DECISION-LOG.md) |
| Recovery | [RECOVERY](docs/recovery/RECOVERY.md) |
| Brand | [brand/README](brand/README.md) |

## Engineering workflow

`PLAN → BUILD → TEST → REVIEW → GATE → MERGE`. `main` is never edited directly; every
change arrives through a reviewed branch. No writer approves their own work.
