"""Mutation tests for check_vectors: each mutant must be rejected. Run: python test_check_vectors.py

Includes every surviving mutant reported by the independent money review (2026-10-01).
"""
import copy
import pathlib
import sys

import yaml

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import check_vectors  # noqa: E402

LOAD = lambda rel: yaml.safe_load(open(HERE.parent / rel, encoding="utf-8"))  # noqa: E731
DOC = LOAD("finance/posting-vectors.v1.yaml")
CHART = LOAD("finance/chart-of-accounts.template.v1.yaml")
STATUS = LOAD("finance/status-vectors.v1.yaml")


def vec(d, vid):
    return next(v for v in d["vectors"] if v["id"] == vid)


def step(v, sid):
    return next(s for s in v["steps"] if s["id"] == sid)


def entry(d, vid, sid, i):
    return step(vec(d, vid), sid)["entries"][i]


# ── journal mutants ──
def m_unbalanced(d): entry(d, "V01", "s1", 0)["lines"][0][2] = 10001
def m_base_ne_amount(d): entry(d, "V01", "s1", 0)["lines"][0][4] = 9999
def m_base_only_line(d): entry(d, "V09", "s1", 0)["lines"].append(["1900-EGP", "EGP", 0, 0, 5, {}])
def m_float_amount(d): entry(d, "V02", "s1", 0)["lines"][0][2] = 5000.0
def m_unknown_account(d): entry(d, "V02", "s3", 0)["lines"][0][0] = "1000-USD"
def m_expected_wrong(d): vec(d, "V01")["expected"][2][3] = 2700


def m_double_reversal(d):
    step(vec(d, "V01"), "s3")["entries"].insert(1, {"key": "recognition:S1:g1:reversal2", "reverses": "recognition:S1:g1"})


def m_split_wrong(d):
    lines = entry(d, "V03a", "s4", 1)["lines"]
    lines[0][2], lines[1][2], lines[0][4], lines[1][4] = 0, 10000, 0, 10000


def m_cp_violation(d): step(vec(d, "V07"), "s3")["entries"].pop(1)


def m_noshow_on_cancelled_leg(d):
    segs = step(vec(d, "V11"), "s2")["recognize"]["facts"]["segments"]
    segs[1]["outcome_charge"] = "C11b"


def m_two_recognitions(d): step(vec(d, "V05"), "s4")["entries"].pop(0)


def m_package_parent_recognizes(d):
    step(vec(d, "V10"), "s2")["entries"] = [{"key": "recognition:IPX:g1", "source_type": "recognition", "lines": [
        [2100, "EUR", 100, 0, 100, {"booking": "B10"}], [4000, "EUR", 0, 100, -100, {"booking": "B10", "item": "IP", "unit": "IPX"}]]}]


def m_exec_cost_reversed(d):
    step(vec(d, "V05"), "s4")["entries"].insert(0, {"key": "execution_cost:J5b:late_cancelled:reversal",
                                                   "reverses": "execution_cost:J5b:late_cancelled"})


def m_duplicate_key(d):
    s = step(vec(d, "V08"), "s3")
    s["entries"][1]["key"] = s["entries"][0]["key"]


def m_order_dependent(d):
    entry(d, "V03b", "s4", 0)["lines"] = [[4900, "EUR", 7700, 0, 7700, {}], [1120, "EUR", 0, 7700, -7700, {"provider": "PSP"}]]


# ── mutants that survived the first checker (money review M10) ──
def m_cost_to_bank(d):  # V10: stay cost credited to 1010 instead of 2000
    entry(d, "V10", "s4", 0)["lines"][3] = [1010, "EUR", 0, 6000, -6000, {"bank_account": "BA1"}]


def m_rogue_recognition_outside_step(d):
    step(vec(d, "V04"), "s4")["entries"].append({"key": "recognition:S4x:g1", "source_type": "recognition", "lines": [
        [1100, "EUR", 100, 0, 100, {"booking": "B4"}], [4000, "EUR", 0, 100, -100, {"booking": "B4", "item": "I4", "unit": "S4x"}]]})


def m_revenue_other_item(d):
    entry(d, "V08", "s1", 0)["lines"][1][5] = {"booking": "B8a", "item": "I8b", "unit": "S8a"}


def m_payable_wrong_supplier(d):
    entry(d, "V01", "s2", 0)["lines"][3][5] = {"supplier": "H2", "booking": "B1", "item": "I1", "unit": "S1"}


def m_cash_to_revenue(d):
    entry(d, "V06", "s1", 0)["lines"][1] = [4000, "EUR", 0, 4000, -4000, {}]
    vec(d, "V06")["expected"] = []


def m_normalization_to_4900(d):
    entry(d, "V07", "s3", 1)["lines"][1] = [4900, "EUR", 0, 4000, -4000, {"booking": "B7"}]
    vec(d, "V07")["expected"] = []


def m_hotel_charge_differs(d):
    step(vec(d, "V01"), "s3")["recognize"]["facts"]["charges"]["C1"]["customer_charge"] = 2500


def m_generation_collision(d):  # A→B→A reusing g1 (review M1)
    s = step(vec(d, "V12"), "s4")
    s["entries"][1]["key"] = "recognition:S12:g1"


def m_fx_close_wrong(d):  # closing the whole 1900-EUR balance (review M5)
    e = entry(d, "V09", "s5", 0)
    e["lines"] = [[5400, "EUR", 2093, 0, 2093, {}], [1900, "EUR", 0, 2093, -2093, {}]]
    e["lines"][1][0] = "1900-EUR"


def m_relief_at_spot(d):  # cash relieved at the spot base instead of book base
    e = entry(d, "V09", "s4", 0)
    e["lines"][2][4], e["lines"][3][4] = 4907, -4907


def m_fx_refund_wrong_rate(d):  # refund converted at a new rate leaves a residue (review M6)
    e = entry(d, "V13", "s3", 0)
    e["lines"][0][2], e["lines"][0][4] = 4907, 4907
    e["lines"][1][3], e["lines"][1][4] = 4907, -4907


# ── mutants from the second money review ──
def m_customer_side_not_tied_to_revenue(d):  # V10 s4: customer charged 100 for revenue 90, payable 70 for cost 60
    lines = entry(d, "V10", "s4", 0)["lines"]
    lines[0][2], lines[0][4] = 10000, 10000
    lines[3][3], lines[3][4] = 7000, -7000
    lines.append([5500, "EUR", 0, 2000, -2000, {}])


def m_held_item_recognized(d):
    step(vec(d, "V18"), "s2")["entries"] = copy.deepcopy(step(vec(d, "V18"), "s3")["entries"])
    step(vec(d, "V18"), "s3")["entries"] = []


def m_clearing_relieved_at_spot(d):  # V16 s3: USD clearing relieved at the payout rate
    lines = entry(d, "V16", "s3", 0)["lines"]
    lines[2][4], lines[3][4] = 9500, -9500
    lines[0][4] = 9500


def m_deposit_relieved_at_spot(d):  # V16 s2: revenue measured at the recognition-date rate
    lines = entry(d, "V16", "s2", 0)["lines"]
    lines[0][4], lines[1][4] = 9500, -9500


def m_cross_currency_hotel_charge(d):
    step(vec(d, "V15"), "s1")["recognize"]["facts"]["charges"]["CX"] = {
        "kind": "CANCELLATION", "customer_charge": 120, "company_fee": 0, "supplier_charge": 5300, "fx_rate": "0.0188679245"}


def m_cross_currency_without_rate(d):
    step(vec(d, "V15"), "s1")["recognize"]["facts"]["charges"]["CX"] = {
        "kind": "CANCELLATION", "customer_charge": 100, "company_fee": 0, "supplier_charge": 5300}


def m_fx_close_misses_payable_loss(d):  # V15: no relief at recorded base on the payable
    lines = entry(d, "V15", "s2", 0)["lines"]
    lines[0][4], lines[1][4] = 10600, -10600


def m_status_rule1_ignores_refunds(d): STATUS_M["payment_status"][13]["expect"] = "PAID"


# ── mutants from the third money review ──
def m_relief_difference_dropped(d):  # V19: no FX position line for the relief difference
    entry(d, "V19", "s3", 0)["lines"].pop(2)


def m_relief_difference_on_wrong_account(d):  # base-only line on a P&L account outside fx_revaluation
    entry(d, "V19", "s3", 0)["lines"][2][0] = 5400


def m_invented_base_offset(d):  # V16: made-up base on a new line offset by a base-only FX line (round-4 review)
    lines = entry(d, "V16", "s1", 0)["lines"]
    lines[0][4] = 9500
    lines.append(["1900-USD", "USD", 0, 0, -500, {}])


# ── status / guard mutants ──
def m_status_counts_allowance(d): STATUS_M["payment_status"][9]["expect"] = "PARTIALLY_PAID"
def m_status_negative_n(d): STATUS_M["payment_status"][8]["expect"] = "PARTIALLY_PAID"
def m_guard_b2b_uses_n(d): STATUS_M["guards"][4]["expect"] = True


MUTANTS = [v for k, v in sorted(globals().items()) if k.startswith("m_")]
STATUS_M = None


def main():
    global STATUS_M
    assert not check_vectors.check(DOC, CHART, STATUS), "baseline must pass"
    survivors = []
    for mutant in MUTANTS:
        doc = copy.deepcopy(DOC)
        STATUS_M = copy.deepcopy(STATUS)
        mutant(doc)
        if not check_vectors.check(doc, CHART, STATUS_M):
            survivors.append(mutant.__name__)
    print(f"{len(MUTANTS) - len(survivors)}/{len(MUTANTS)} mutants killed")
    for s in survivors:
        print("SURVIVED", s)
    return 1 if survivors else 0


if __name__ == "__main__":
    sys.exit(main())
