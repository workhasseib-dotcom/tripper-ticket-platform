#!/usr/bin/env bash
# Runs the same checks as CI on this machine. Database checks run when .local/app.env exists
# (created by scripts/db-local.sh up) or TEST_DATABASE_ADMIN_URL is set; otherwise they are reported as skipped.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
export NEXT_TELEMETRY_DISABLED=1 TURBO_TELEMETRY_DISABLED=1

step() { printf '\n== %s\n' "$1"; }

step "install (frozen lockfile)";        pnpm install --frozen-lockfile --silent
step "generated contracts are current";  pnpm --silent --filter @travel-os/contracts run check-generated
step "format";                           pnpm --silent format:check
step "lint";                             pnpm --silent lint
step "dependency direction";             node --test scripts/check-deps.test.mjs && node scripts/check-deps.mjs
step "typecheck";                        pnpm --silent typecheck --output-logs=errors-only
step "unit tests";                       pnpm --silent test --output-logs=errors-only
step "build";                            pnpm --silent build --output-logs=errors-only

PY="${PYTHON:-python3}"
step "contracts v1 validation"
"$PY" -c 'import jsonschema, yaml, openapi_spec_validator' 2>/dev/null || {
  echo "contract tools need: pip install -r docs/contracts/tools/requirements.txt (or set PYTHON to a venv)" >&2; exit 1; }
"$PY" docs/contracts/tools/validate.py
"$PY" docs/contracts/tools/test_check_vectors.py
"$PY" docs/contracts/tools/test_check_contracts.py

step "migration source inventory (frozen schema v2) and integration schemas"
"$PY" -c 'import json, yaml, jsonschema
s = json.load(open("docs/migration/inventory/source-inventory.schema.json"))
jsonschema.Draft202012Validator.check_schema(s)
jsonschema.Draft202012Validator(s).validate(yaml.safe_load(open("docs/migration/inventory/sources.v1.yaml")))
print("source inventory: valid")
c = json.load(open("docs/integrations/connector-event.v1.draft.schema.json"))
jsonschema.Draft202012Validator.check_schema(c)
print("connector event schema: valid")
p = json.load(open("docs/integrations/partner-policy.schema.json"))
jsonschema.Draft202012Validator.check_schema(p)
jsonschema.Draft202012Validator(p).validate(json.load(open("docs/integrations/partner-policy.example.synthetic.json")))
print("partner policy schema + synthetic example: valid")'

if [ -f .local/app.env ] && [ -z "${TEST_DATABASE_ADMIN_URL:-}" ]; then set -a; . .local/app.env; set +a; fi
if [ -n "${TEST_DATABASE_ADMIN_URL:-}" ]; then
  step "database: migrate, conformance, adversarial tests"
  pnpm --silent db:migrate
  pnpm --silent db:conformance
  pnpm --silent test:db
else
  step "database: SKIPPED (run scripts/db-local.sh up first)"
fi

if command -v gitleaks >/dev/null; then
  # committed history, then staged changes (git-ignored local files such as .local/ are never scanned or committed)
  step "secret scan"; gitleaks git --redact --no-banner --exit-code 1 .
  gitleaks git --staged --redact --no-banner --exit-code 1 .
else
  step "secret scan: SKIPPED (gitleaks not installed; CI runs it)"
fi
printf '\nverify: all checks passed\n'
