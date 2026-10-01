"""Checks finance/posting-vectors.v1.yaml against posting-rules.v1.md invariants.

L1, L2, L3, CP, R1, R3, X1, K1, split rule (§4), expected balances, order independence.
"""
from collections import defaultdict

from reference_recognition import target

INCOME_EXPENSE_PREFIXES = ("4", "5")
CUSTOMER_DEPOSITS = "2100"
CUSTOMER_RECEIVABLES = "1100"


def _resolve_account(code: str, currency: str, chart: dict, errors: list, where: str) -> str:
    if code in chart:
        return code
    if "-" in code:
        base, suffix = code.split("-", 1)
        acct = chart.get(base)
        if acct and acct.get("per_currency") and suffix == currency:
            return base
    errors.append(f"{where}: unknown account {code} for currency {currency}")
    return code


def _line(raw):
    account, currency, dr, cr, base, dims = raw
    return {"a": str(account), "c": currency, "dr": dr, "cr": cr, "base": base, "dims": dims or {}}


def _is_pnl(code: str) -> bool:
    return code.split("-")[0].startswith(INCOME_EXPENSE_PREFIXES)


def check(vectors_doc: dict, chart_doc: dict) -> list:
    errors = []
    chart = {a["code"]: a for a in chart_doc["accounts"]}
    base_ccy = vectors_doc["base_currency"]
    finals = {}

    for vec in vectors_doc["vectors"]:
        vid = vec["id"]
        items = vec.get("items", {})
        entries_by_key = {}
        reversed_keys = set()
        ledger = []  # all lines posted so far
        keys = set()

        def balances():
            bal = defaultdict(lambda: [0, 0])
            for ln in ledger:
                k = (ln["a"], ln["c"], tuple(sorted(ln["dims"].items())))
                bal[k][0] += ln["dr"] - ln["cr"]
                bal[k][1] += ln["base"]
            return bal

        def position(booking: str, currency: str):
            d = r = 0
            for ln in ledger:
                if ln["c"] != currency or ln["dims"].get("booking") != booking:
                    continue
                if ln["a"] == CUSTOMER_DEPOSITS:
                    d += ln["cr"] - ln["dr"]
                elif ln["a"] == CUSTOMER_RECEIVABLES:
                    r += ln["dr"] - ln["cr"]
            return d, r

        def current_recognitions(item_id: str):
            return [k for k, e in entries_by_key.items()
                    if e["source_type"] == "item_recognition" and k.startswith(f"item_recognition:{item_id}:")
                    and "reverses" not in e and k not in reversed_keys]

        for step in vec["steps"]:
            where_step = f"{vid}/{step['id']}"
            recognize = step.get("recognize")
            for raw_entry in step.get("entries", []):
                key = raw_entry["key"]
                where = f"{where_step}/{key}"
                if key in keys:
                    errors.append(f"{where}: K1 duplicate posting key")
                keys.add(key)
                if "reverses" in raw_entry:
                    orig_key = raw_entry["reverses"]
                    orig = entries_by_key.get(orig_key)
                    if orig is None:
                        errors.append(f"{where}: reverses unknown entry {orig_key}")
                        continue
                    if orig_key in reversed_keys:
                        errors.append(f"{where}: L3 entry {orig_key} reversed twice")
                    if orig["source_type"] == "execution_cost" and recognize:
                        errors.append(f"{where}: X1 execution cost reversed by recognition")
                    reversed_keys.add(orig_key)
                    lines = [dict(ln, dr=ln["cr"], cr=ln["dr"], base=-ln["base"]) for ln in orig["lines"]]
                    entry = {"source_type": orig["source_type"], "lines": lines, "reverses": orig_key}
                else:
                    entry = {"source_type": raw_entry["source_type"], "lines": [_line(l) for l in raw_entry["lines"]]}
                for ln in entry["lines"]:
                    ln["a_code"] = _resolve_account(ln["a"], ln["c"], chart, errors, where)
                    for f in ("dr", "cr", "base"):
                        if not isinstance(ln[f], int) or isinstance(ln[f], bool):
                            errors.append(f"{where}: non-integer {f} in {ln['a']}")
                    if ln["dr"] < 0 or ln["cr"] < 0 or (ln["dr"] and ln["cr"]):
                        errors.append(f"{where}: line {ln['a']} must have exactly one non-negative side")
                    base_only = ln["dr"] == 0 and ln["cr"] == 0
                    if ln["c"] == base_ccy and ln["base"] != ln["dr"] - ln["cr"]:
                        errors.append(f"{where}: L2 base-currency line {ln['a']} base != amount")
                    if base_only:
                        if entry["source_type"] != "fx_revaluation" or ln["c"] == base_ccy or ln["base"] == 0:
                            errors.append(f"{where}: L2 base-only line {ln['a']} not allowed here")
                    elif ln["base"] * (ln["dr"] - ln["cr"]) < 0:
                        errors.append(f"{where}: base sign differs from amount sign on {ln['a']}")
                # L1 per currency and in base
                per_ccy = defaultdict(int)
                base_per_ccy = defaultdict(int)
                for ln in entry["lines"]:
                    per_ccy[ln["c"]] += ln["dr"] - ln["cr"]
                    base_per_ccy[ln["c"]] += ln["base"]
                for ccy, v in per_ccy.items():
                    if v != 0:
                        errors.append(f"{where}: L1 unbalanced in {ccy} by {v}")
                if sum(base_per_ccy.values()) != 0:
                    errors.append(f"{where}: L1 unbalanced in base by {sum(base_per_ccy.values())}")
                if entry["source_type"] != "fx_revaluation":
                    for ccy, v in base_per_ccy.items():
                        if v != 0:
                            errors.append(f"{where}: §2.4 currency group {ccy} unbalanced in base by {v}")
                # §4 split rule for ordinary customer-side movements
                if "reverses" not in entry and entry["source_type"] != "customer_position_normalization":
                    by_booking = defaultdict(lambda: {"dr2100": 0, "cr2100": 0, "dr1100": 0, "cr1100": 0, "c": None})
                    for ln in entry["lines"]:
                        if ln["a"] in (CUSTOMER_DEPOSITS, CUSTOMER_RECEIVABLES):
                            b = by_booking[(ln["dims"].get("booking"), ln["c"])]
                            b[("dr" if ln["dr"] else "cr") + ln["a"]] += ln["dr"] or ln["cr"]
                    for (booking, ccy), m in by_booking.items():
                        if booking is None:
                            errors.append(f"{where}: customer-side line without booking dimension")
                            continue
                        d, r = position(booking, ccy)
                        debit = m["dr2100"] + m["dr1100"]
                        credit = m["cr2100"] + m["cr1100"]
                        if debit and credit:
                            errors.append(f"{where}: §4 entry both debits and credits the customer position")
                        elif debit and m["dr2100"] != min(debit, d):
                            errors.append(f"{where}: §4 split — debit deposits {m['dr2100']} expected {min(debit, d)}")
                        elif credit and m["cr1100"] != min(credit, r):
                            errors.append(f"{where}: §4 split — credit receivable {m['cr1100']} expected {min(credit, r)}")
                entries_by_key[key] = entry
                ledger.extend(entry["lines"])

            # R1 / R3: recognition result of this step equals the reference target
            if recognize:
                item_id = recognize["item"]
                item = items.get(item_id)
                if item is None:
                    errors.append(f"{where_step}: recognize unknown item {item_id}")
                else:
                    expected = target(item, recognize["facts"])
                    current = current_recognitions(item_id)
                    if len(current) > 1:
                        errors.append(f"{where_step}: R1 {len(current)} effective recognitions for {item_id}")
                    actual = defaultdict(int)
                    for k in current:
                        for ln in entries_by_key[k]["lines"]:
                            if _is_pnl(ln["a"]):
                                actual[(ln["a"], ln["c"])] += ln["dr"] - ln["cr"]
                    actual = {k: v for k, v in actual.items() if v}
                    if actual != expected:
                        errors.append(f"{where_step}: R1 recognition {sorted(actual.items())} != T {sorted(expected.items())}")
                    if item.get("package_parent") and current:
                        errors.append(f"{where_step}: R3 package parent has a recognition entry")
            for k, e in entries_by_key.items():
                if e["source_type"] == "item_recognition" and "reverses" not in e:
                    pass
            # CP after every step
            bookings = {(ln["dims"].get("booking"), ln["c"]) for ln in ledger
                        if ln["a"] in (CUSTOMER_DEPOSITS, CUSTOMER_RECEIVABLES)}
            for booking, ccy in bookings:
                d, r = position(booking, ccy)
                if d < 0 or r < 0 or min(d, r) != 0:
                    errors.append(f"{where_step}: CP violated for {booking}/{ccy}: D={d} R={r}")

        bal = balances()
        for exp in vec.get("expected", []):
            account, ccy, dims, amount = exp[0], exp[1], exp[2] or {}, exp[3]
            got_amount = got_base = 0
            for (a, c, d), (am, bs) in bal.items():
                dd = dict(d)
                if a == str(account) and c == ccy and all(dd.get(k) == v for k, v in dims.items()):
                    got_amount += am
                    got_base += bs
            if got_amount != amount:
                errors.append(f"{vid}: expected {account}/{ccy}/{dims} balance {amount}, got {got_amount}")
            if len(exp) > 4 and got_base != exp[4]:
                errors.append(f"{vid}: expected {account}/{ccy}/{dims} base {exp[4]}, got {got_base}")
        finals[vid] = {k: v[0] for k, v in bal.items() if v[0] or v[1]}
        ref = vec.get("same_final_as")
        if ref:
            if ref not in finals:
                errors.append(f"{vid}: same_final_as {ref} must come earlier")
            elif finals[ref] != finals[vid]:
                diff = set(finals[ref].items()) ^ set(finals[vid].items())
                errors.append(f"{vid}: final balances differ from {ref}: {sorted(diff)}")
    return errors
