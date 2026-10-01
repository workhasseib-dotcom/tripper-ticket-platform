"""Validates the contracts package. Usage: python docs/contracts/tools/validate.py

Requires: jsonschema, pyyaml, openapi-spec-validator (contract tooling only).
Exit code 0 = all checks pass.
"""
import pathlib
import sys

import yaml

HERE = pathlib.Path(__file__).resolve().parent
CONTRACTS = HERE.parent
DOCS = CONTRACTS.parent
sys.path.insert(0, str(HERE))

import check_vectors  # noqa: E402


def load(rel: str):
    with open(CONTRACTS / rel, encoding="utf-8") as fh:
        return yaml.safe_load(fh)


def run() -> int:
    results = []

    def section(name, errors):
        results.append((name, errors))

    section("finance vectors", check_vectors.check(
        load("finance/posting-vectors.v1.yaml"), load("finance/chart-of-accounts.template.v1.yaml")))

    try:
        import check_contracts  # noqa: E402
        for name, errors in check_contracts.run_all(CONTRACTS, DOCS, load):
            section(name, errors)
    except ModuleNotFoundError as exc:
        if exc.name != "check_contracts":
            raise

    failed = 0
    for name, errors in results:
        status = "PASS" if not errors else f"FAIL ({len(errors)})"
        print(f"{status:10} {name}")
        for e in errors:
            print(f"           - {e}")
        failed += bool(errors)
    print(f"\n{len(results) - failed}/{len(results)} sections pass")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(run())
