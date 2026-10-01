"""Validates the whole contracts package. Usage: python docs/contracts/tools/validate.py

Tooling requirements (contract checks only, not product dependencies):
jsonschema, pyyaml, openapi-spec-validator. Exit code 0 = every section passes.
"""
import contextlib
import io
import pathlib
import sys

import yaml

HERE = pathlib.Path(__file__).resolve().parent
CONTRACTS = HERE.parent
DOCS = CONTRACTS.parent
sys.path.insert(0, str(HERE))

import check_contracts  # noqa: E402
import check_vectors  # noqa: E402
import test_check_contracts  # noqa: E402
import test_check_vectors  # noqa: E402


def load(rel: str):
    with open(CONTRACTS / rel, encoding="utf-8") as fh:
        return yaml.safe_load(fh)


def run() -> int:
    results = [("finance vectors (journal, status, guards)", check_vectors.check(
        load("finance/posting-vectors.v1.yaml"), load("finance/chart-of-accounts.template.v1.yaml"),
        load("finance/status-vectors.v1.yaml")))]
    results += check_contracts.run_all(CONTRACTS, DOCS, load)
    for name, mod in (("mutation tests: finance checks", test_check_vectors),
                      ("mutation tests: contract checks", test_check_contracts)):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            code = mod.main()
        lines = out.getvalue().splitlines()
        results.append((f"{name} ({lines[0] if lines else 'no output'})", [] if code == 0 else lines[1:]))

    failed = 0
    for name, errors in results:
        print(f"{'PASS' if not errors else f'FAIL ({len(errors)})':10} {name}")
        for e in errors:
            print(f"           - {e}")
        failed += bool(errors)
    print(f"\n{len(results) - failed}/{len(results)} sections pass")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(run())
