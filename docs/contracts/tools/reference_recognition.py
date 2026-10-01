"""Reference implementation of the recognition target T(item) — posting-rules.v1.md §5.3.

Contract-test oracle only: it defines the expected P&L lines for given item facts so that the
posting vectors (and later the product's recognizer) can be checked against one executable
definition. It is not product code and has no I/O.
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

FINAL_OR_RUNNING = {
    "REQUESTED", "ON_REQUEST", "CONFIRMED", "IN_SERVICE",
    "COMPLETED", "NO_SHOW", "FAILED", "CANCELLED", "DECLINED",
}


def _distinct(values):
    return list(dict.fromkeys(v for v in values if v is not None))


def target(item: dict, facts: dict) -> dict:
    """Return {(account, currency): signed_minor} with debit positive, zero lines removed."""
    status = facts["status"]
    if status not in FINAL_OR_RUNNING:
        raise ValueError(f"unknown item status {status}")
    if item.get("package_parent"):
        return {}
    for key in ("price_share", "cost_share"):
        for seg in facts["segments"]:
            if not isinstance(seg.get(key, 0), int):
                raise ValueError("shares must be integers")

    out = defaultdict(int)
    currency = item["currency"]
    cost_currency = item["cost_currency"]
    supplier_mode = item["fulfilment_mode"] == "SUPPLIER"
    charges = facts.get("charges", {})
    cancelled = [s for s in facts["segments"] if s.get("cancelled")]
    active = [s for s in facts["segments"] if not s.get("cancelled")]

    def add_charge(charge_id: str, expected_kind: str) -> None:
        charge = charges[charge_id]
        if charge["kind"] != expected_kind:
            raise ValueError(f"charge {charge_id} is {charge['kind']}, expected {expected_kind}")
        out[(FEE_ACCOUNT, currency)] -= charge["customer_charge"]
        out[(COMPANY_FEE_ACCOUNT, currency)] -= charge["company_fee"]
        if supplier_mode:
            out[(SUPPLIER_CHARGE_ACCOUNT, cost_currency)] += charge["supplier_charge"]

    # Cancellation charges count in every status (fees are earned when the leg is cancelled).
    for charge_id in _distinct(s.get("cancellation_charge") for s in cancelled):
        add_charge(charge_id, "CANCELLATION")

    if status == "COMPLETED":
        out[(REVENUE_ACCOUNT[item["service_type"]], currency)] -= sum(s["price_share"] for s in active)
        if supplier_mode:
            out[(COST_ACCOUNT[item["service_type"]], cost_currency)] += sum(s["cost_share"] for s in active)
    elif status == "NO_SHOW":
        # Only legs that were not cancelled carry the no-show charge (no double charge).
        for charge_id in _distinct(s.get("outcome_charge") for s in active):
            add_charge(charge_id, "NO_SHOW")

    return {k: v for k, v in out.items() if v != 0}
