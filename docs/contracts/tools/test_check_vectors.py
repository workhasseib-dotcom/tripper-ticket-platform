"""Mutation tests for check_vectors: each mutant must be rejected. Run: python test_check_vectors.py"""
import copy
import pathlib
import sys

import yaml

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import check_vectors  # noqa: E402

DOC = yaml.safe_load(open(HERE.parent / "finance/posting-vectors.v1.yaml", encoding="utf-8"))
CHART = yaml.safe_load(open(HERE.parent / "finance/chart-of-accounts.template.v1.yaml", encoding="utf-8"))


def vec(doc, vid):
    return next(v for v in doc["vectors"] if v["id"] == vid)


def step(v, sid):
    return next(s for s in v["steps"] if s["id"] == sid)


def m_unbalanced(d):  # L1
    step(vec(d, "V01"), "s1")["entries"][0]["lines"][0][2] = 10001


def m_base_ne_amount(d):  # L2
    step(vec(d, "V01"), "s1")["entries"][0]["lines"][0][4] = 9999


def m_base_only_outside_reval(d):  # L2
    step(vec(d, "V09"), "s5")["entries"][0]["source_type"] = "fx_result"


def m_double_reversal(d):  # L3
    s = step(vec(d, "V01"), "s3")
    s["entries"].insert(1, {"key": "item_recognition:I1:g1:reversal2", "reverses": "item_recognition:I1:g1"})


def m_split_wrong(d):  # §4 split: recognition must draw deposits first
    lines = step(vec(d, "V03a"), "s4")["entries"][1]["lines"]
    lines[0][2], lines[1][2] = 0, 10000
    lines[0][4], lines[1][4] = 0, 10000


def m_cp_violation(d):  # CP: drop normalization
    s = step(vec(d, "V07"), "s3")
    s["entries"].pop(1)


def m_wrong_target(d):  # R1: no-show charge counted on the cancelled leg too
    s = step(vec(d, "V11"), "s2")
    s["recognize"]["facts"]["segments"][1]["outcome_charge"] = "C11b"
    s["recognize"]["facts"]["segments"][1].pop("cancelled")


def m_two_recognitions(d):  # R1: new recognition without reversing the old one
    step(vec(d, "V05"), "s4")["entries"].pop(0)


def m_package_parent_recognizes(d):  # R3
    s = step(vec(d, "V10"), "s2")
    s["entries"] = [{"key": "item_recognition:IP:g1", "source_type": "item_recognition",
                     "lines": [[2100, "EUR", 100, 0, 100, {"booking": "B10"}], [4000, "EUR", 0, 100, -100, {"item": "IP"}]]}]


def m_exec_cost_reversed(d):  # X1
    s = step(vec(d, "V05"), "s4")
    s["entries"].insert(0, {"key": "execution_cost:J5b:late_cancelled:reversal", "reverses": "execution_cost:J5b:late_cancelled"})


def m_duplicate_key(d):  # K1
    s = step(vec(d, "V08"), "s3")
    s["entries"][1]["key"] = s["entries"][0]["key"]


def m_order_dependent(d):  # same_final_as
    step(vec(d, "V03b"), "s4")["entries"][0]["lines"] = [
        [4900, "EUR", 7700, 0, 7700, {}], [1120, "EUR", 0, 7700, -7700, {"provider": "PSP"}]]


def m_float_amount(d):
    step(vec(d, "V02"), "s1")["entries"][0]["lines"][0][2] = 5000.0


def m_unknown_account(d):
    step(vec(d, "V02"), "s3")["entries"][0]["lines"][0][0] = "1000-USD"


def m_expected_wrong(d):
    vec(d, "V01")["expected"][2][3] = 2700


MUTANTS = [v for k, v in sorted(globals().items()) if k.startswith("m_")]


def main() -> int:
    assert not check_vectors.check(DOC, CHART), "baseline must pass"
    survivors = []
    for mutant in MUTANTS:
        doc = copy.deepcopy(DOC)
        mutant(doc)
        if not check_vectors.check(doc, CHART):
            survivors.append(mutant.__name__)
    print(f"{len(MUTANTS) - len(survivors)}/{len(MUTANTS)} mutants killed")
    for s in survivors:
        print("SURVIVED", s)
    return 1 if survivors else 0


if __name__ == "__main__":
    sys.exit(main())
