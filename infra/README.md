# infra/

- `docker-compose.yml` — optional local PostgreSQL 16 and Redis 7 (127.0.0.1 only, ports 5544 / 6380).
  The default local path is `scripts/db-local.sh`, which needs no Docker.
- Hosted infrastructure (OpenTofu) is **not written yet**: OD-04 decided EU hosting, but the cloud
  provider and exact region still need the owner's confirmation (`OPEN_QUESTIONS.md`). Nothing is
  provisioned and nothing is deployed from this repository in P0.
