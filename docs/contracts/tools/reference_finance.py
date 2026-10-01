"""Reference functions of finance/posting-rules.v1.md — contract-test oracles only (no I/O, not product code).

- target_units(item, facts): recognition target T per unit (§5.3)
- payment_status(P, F, W, C, Adue): derived booking payment status (§13)
- b2c_guard / b2b_guard: confirmation guards (§14)
"""
from collections import defaultdict

REVENUE_ACCOUNT = {
    "transfer": "4000", "tour": "4010", "activity": "4020", "stay": "4030",
    "extra": "4040", "guide": "4050", "ticket": "4060",
}
COST_ACCOUNT = {
    "transfer": "5000", "tour": "5010", "activity": "5020", "stay": "5030",
    "extra": "5040", "guide": "5050", "ticket": "5060",
}
FEE_ACCOUNT = "4100"
COMPANY_FEE_ACCOUNT = "4110"
SUPPLIER_CHARGE_ACCOUNT = "5100"
SEGMENT_STATUSES = {"SCHEDULED", "READY", "IN_PROGRESS", "DONE", "NO_SHOW", "FAILED", "CANCELLED"}
FINAL_SEGMENT = {"DONE", "NO_SHOW", "FAILED", "CANCELLED"}


def _clean(d):
    return {k: v for k, v in d.items() if v != 0}


def _charge_lines(charge, item, out):
    out[(FEE_ACCOUNT, item["currency"])] -= charge["customer_charge"]
    out[(COMPANY_FEE_ACCOUNT, item["currency"])] -= charge["company_fee"]
    if item["fulfilment_mode"] == "SUPPLIER":
        out[(SUPPLIER_CHARGE_ACCOUNT, item["cost_currency"])] += charge["supplier_charge"]


def target_units(item: dict, facts: dict) -> dict:
    """Return {unit_id: {(account, currency): signed_minor}} (debit positive), zero lines removed.

    Units: every segment of a non-package item, and every CANCELLATION charge referenced by a
    cancelled segment. Package parents have no units.
    """
    if item.get("package_parent"):
        if facts.get("segments"):
            raise ValueError("package parents have no segments")
        return {}
    charges = facts.get("charges", {})
    units = {}
    for seg in facts["segments"]:
        status = seg["status"]
        if status not in SEGMENT_STATUSES:
            raise ValueError(f"unknown segment status {status}")
        for key in ("price_share", "cost_share"):
            if not isinstance(seg.get(key, 0), int) or isinstance(seg.get(key, 0), bool):
                raise ValueError("shares must be integers")
        out = defaultdict(int)
        if status == "DONE":
            out[(REVENUE_ACCOUNT[item["service_type"]], item["currency"])] -= seg["price_share"]
            if item["fulfilment_mode"] == "SUPPLIER":
                out[(COST_ACCOUNT[item["service_type"]], item["cost_currency"])] += seg["cost_share"]
        elif status == "NO_SHOW" and seg.get("outcome_charge"):
            charge = charges[seg["outcome_charge"]]
            if charge["kind"] != "NO_SHOW":
                raise ValueError("outcome charge must be NO_SHOW")
            _charge_lines(charge, item, out)
        elif status == "CANCELLED" and seg.get("outcome_charge"):
            raise ValueError("a cancelled segment cannot carry a no-show charge")
        units[seg["id"]] = _clean(out)
        if status == "CANCELLED" and seg.get("cancellation_charge"):
            cid = seg["cancellation_charge"]
            charge = charges[cid]
            if charge["kind"] != "CANCELLATION":
                raise ValueError("cancellation charge must be CANCELLATION")
            if cid not in units:
                out_c = defaultdict(int)
                _charge_lines(charge, item, out_c)
                units[cid] = _clean(out_c)
    return units


def amount_due(item: dict, facts: dict) -> int:
    """Adue contribution of one item (§13): open segments at price_share, final ones at T."""
    if item.get("package_parent"):
        return 0
    t = target_units(item, facts)
    due = 0
    for seg in facts["segments"]:
        if seg["status"] not in FINAL_SEGMENT:
            due += seg["price_share"]
    for unit in t.values():
        due += -sum(v for (acct, _), v in unit.items() if acct.startswith("4"))
    return due


def payment_status(P: int, F: int, W: int, C: int, Adue: int) -> str:
    N = P - F + W + C
    if P == F == W == C == 0:
        return "PAID" if Adue == 0 else "UNPAID"
    if N > Adue:
        return "OVERPAID"
    if N == Adue:
        if F == 0:
            return "PAID"
        return "REFUNDED" if N == 0 else "PARTIALLY_REFUNDED"
    if N <= 0:
        return "UNPAID"
    return "PARTIALLY_PAID"


def b2c_guard(D: int, R: int, unrecognized_b2c_stays: int) -> bool:
    return D - R >= unrecognized_b2c_stays


def b2b_guard(D: int, R: int, prepayment_bp: int, unrecognized_stays: int,
              exposure_after: int, credit_limit: int) -> bool:
    required = -((-prepayment_bp * unrecognized_stays) // 10000)  # ceil for non-negative inputs
    return D - R >= required and exposure_after <= credit_limit
