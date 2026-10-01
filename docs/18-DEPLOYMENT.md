# 18 — Deployment Architecture

Status: PROPOSED (ADR-0019). Hosting is in the EU (owner decision OD-04, 2026-10-01); the cloud
provider and exact EU region are proposed in P0 infra for owner confirmation. The design is
provider-neutral (containers + managed PostgreSQL + Redis + S3-compatible storage + KMS).

## 1. Environments

| Environment | Purpose | Data |
|---|---|---|
| local | Developer machines (Docker Compose: PostgreSQL, Redis, MinIO, mail catcher, OTel collector) | Synthetic seed only |
| development | Shared integration environment, deployed on every merge to main | Synthetic |
| staging | Production-like; release candidates; migration rehearsals; provider sandboxes | Synthetic or anonymized copies (never raw production PII) |
| production | Tenants | Real |

Each environment has its own database, buckets, secrets, KMS keys, provider credentials and
domain. No credential is shared across environments. Production access is limited, audited,
and break-glass for direct DB access.

## 2. Topology (per environment)

```
DNS + CDN/WAF ─► app.<domain> (web) · field.<domain> (PWA) · portal.<domain> · api.<domain>
                         │
          container platform (managed Kubernetes or managed container service)
          ├─ web (Next.js) ×N      ├─ api ×N        ├─ worker pools ×N (per queue class:
          │                        │                 integrations, messaging, documents, ai, default)
          └─ private network ─► managed PostgreSQL (primary + standby, PITR, read replica for reporting)
                               ─► managed Redis
                               ─► object storage (private, versioned)
                               ─► KMS / secrets manager
                               ─► OTel collector → observability backend
```
- The new platform lives on its **own domain/subdomain** and infrastructure, separate from
  Travel Hub Production (OD-20).
- **Hosting as decided (OD-04, 2026-10-01):** containers run on Hostinger VPS in Germany (a Hostinger account
  separate from any Travel Hub hosting); PostgreSQL is a managed EU service in Germany (provider to be
  confirmed). Across providers the database connection uses TLS with server-certificate verification and an
  allow-list of the VPS addresses; Redis runs on the VPS and is never the source of truth (the outbox is).
  The diagram above is the logical shape; managed Kubernetes is not used at this stage.
- Workers are split by queue class so a provider outage or AI backlog cannot starve operations
  messaging.
- The edge forwards to `api` only the surface prefixes (`/auth/v1`, `/console/v1`, `/field/v1`,
  `/portal/v1`, `/partner/v1`, `/hooks/v1`); `/health/live` and `/health/ready` are reachable only
  from the container platform's probes. The API itself sends HSTS on every response.
- Every service checks at start-up that its database login is its own runtime role (never an
  administrator, never BYPASSRLS) and refuses to start otherwise.

## 3. CI/CD

1. Pull request: typecheck, lint (including module-boundary rules), unit tests, contract tests,
   database tests on an ephemeral PostgreSQL (migrations from zero + adversarial RLS/role
   tests), build, dependency and secret scanning, SBOM.
2. Merge to main: build signed images → deploy to development → smoke tests.
3. Release: promote the same image digest to staging → migration rehearsal on staging data →
   E2E + performance smoke → manual approval → production (rolling/blue-green), migrations
   first, **expand/contract** schema changes only (no breaking change in one step).
4. Rollback: previous image; migrations are forward-only with expand/contract so the previous
   release keeps working.

## 4. Infrastructure as code

OpenTofu/Terraform for all cloud resources; environment configuration in code; secrets values
never in code. Drift detection scheduled.

## 5. Data residency

All production data stores, backups, logs and AI processing (where the provider allows region
pinning) stay in the EU region approved by the owner (OD-04). Third-party processors are listed in
a processor register per tenant.
