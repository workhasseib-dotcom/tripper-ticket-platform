"""Checks finance/posting-vectors.v1.yaml and finance/status-vectors.v1.yaml against posting-rules.v1.md.

Journal invariants: L1 L2 L3 CP N1 R1 R2 R3 R4 X1 K1 H1 FX1, §2.4 group base balance, §4 split
rule, §11.2 holding relief at book base, expected balances, order independence.
"""
import re
from collections import defaultdict

from reference_finance import b2b_guard, b2c_guard, payment_status, target_units

CUSTOMER_DEPOSITS = "2100"
CUSTOMER_RECEIVABLES = "1100"
SUPPLIER_PAYABLES = "2000"

def _is_balance_sheet(code):
    """Foreign-currency relief rule (§11.2) applies to assets/liabilities except FX positions."""
    return code[0] in ("1", "2") and not code.startswith("1900")


def _round_half_away(numerator, denominator):
    q, r = divmod(abs(numerator), abs(denominator))
    if 2 * r >= abs(denominator):
        q += 1
    return q if (numerator >= 0) == (denominator > 0) else -q
RECOGNITION_KEY = re.compile(r"^recognition:([A-Za-z0-9_]+):g([0-9]+)$")
# P1: which entry types may touch which P&L accounts (posting-rules §5, §8, §10, §11)
PNL_SOURCES = [
    (("4000", "4010", "4020", "4030", "4040", "4050", "4060", "4100", "4110", "5100"), {"recognition", "manual_journal"}),
    (("5000", "5010", "5020", "5030", "5040", "5050", "5060"), {"recognition", "execution_cost", "manual_journal"}),
    (("4900",), {"refund", "credit_note", "manual_journal"}),
    (("4200", "5400", "5410"), {"fx_result", "fx_revaluation"}),
    (("5200",), {"settlement", "commission"}),
    (("5300",), {"payment", "settlement"}),
    (("5500",), {"cash_collection", "write_off", "manual_journal"}),
]


def _pnl_sources(code):
    for codes, sources in PNL_SOURCES:
        if code in codes:
            return sources
    return set()


def _resolve_account(code, currency, chart, errors, where):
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


def _is_pnl(code):
    return code.split("-")[0].startswith(("4", "5"))


def _decimal_ratio(rate):
    whole, _, frac = str(rate).partition(".")
    return int(whole + frac), 10 ** len(frac)


def _key_of(ln):
    return (ln["a"], ln["c"], tuple(sorted(ln["dims"].items())))


def check_journal(vectors_doc, chart_doc):
    errors = []
    chart = {a["code"]: a for a in chart_doc["accounts"]}
    base_ccy = vectors_doc["base_currency"]
    finals = {}

    for vec in vectors_doc["vectors"]:
        vid = vec["id"]
        items = vec.get("items", {})
        entries_by_key, reversed_keys, keys = {}, set(), set()
        ledger = []
        facts_by_item = {}
        generations = defaultdict(int)

        def account_balance(code, currency, dims):
            amt = base = 0
            for ln in ledger:
                if ln["a"] == code and ln["c"] == currency and all(ln["dims"].get(k) == v for k, v in dims.items()):
                    amt += ln["dr"] - ln["cr"]
                    base += ln["base"]
            return amt, base

        def position(booking, currency):
            d = r = 0
            for ln in ledger:
                if ln["c"] != currency or ln["dims"].get("booking") != booking:
                    continue
                if ln["a"] == CUSTOMER_DEPOSITS:
                    d += ln["cr"] - ln["dr"]
                elif ln["a"] == CUSTOMER_RECEIVABLES:
                    r += ln["dr"] - ln["cr"]
            return d, r

        def effective_recognitions(unit):
            return [k for k, e in entries_by_key.items()
                    if e["source_type"] == "recognition" and "reverses" not in e and k not in reversed_keys
                    and k.startswith(f"recognition:{unit}:")]

        for step in vec["steps"]:
            ws = f"{vid}/{step['id']}"
            recognize = step.get("recognize")
            if recognize:
                facts_by_item[recognize["item"]] = recognize
            for raw in step.get("entries", []):
                key = raw["key"]
                w = f"{ws}/{key}"
                if key in keys:
                    errors.append(f"{w}: K1 duplicate posting key")
                keys.add(key)
                if "reverses" in raw:
                    orig_key = raw["reverses"]
                    orig = entries_by_key.get(orig_key)
                    if orig is None:
                        errors.append(f"{w}: reverses unknown entry {orig_key}")
                        continue
                    if orig_key in reversed_keys:
                        errors.append(f"{w}: L3 entry {orig_key} reversed twice")
                    if key != f"{orig_key}:reversal":
                        errors.append(f"{w}: K1 reversal key must be {orig_key}:reversal")
                    if orig["source_type"] == "execution_cost" and recognize:
                        errors.append(f"{w}: X1 execution cost reversed by recognition")
                    reversed_keys.add(orig_key)
                    lines = [dict(ln, dr=ln["cr"], cr=ln["dr"], base=-ln["base"]) for ln in orig["lines"]]
                    entry = {"source_type": orig["source_type"], "lines": lines, "reverses": orig_key}
                else:
                    entry = {"source_type": raw["source_type"], "lines": [_line(l) for l in raw["lines"]]}
                st = entry["source_type"]
                for ln in entry["lines"]:
                    _resolve_account(ln["a"], ln["c"], chart, errors, w)
                    for f in ("dr", "cr", "base"):
                        if not isinstance(ln[f], int) or isinstance(ln[f], bool):
                            errors.append(f"{w}: non-integer {f} in {ln['a']}")
                    if ln["dr"] < 0 or ln["cr"] < 0 or (ln["dr"] and ln["cr"]):
                        errors.append(f"{w}: line {ln['a']} must have exactly one non-negative side")
                    if _is_pnl(ln["a"]) and st not in _pnl_sources(ln["a"]):
                        errors.append(f"{w}: P1 {st} entries may not post to {ln['a']}")
                    base_only = ln["dr"] == 0 and ln["cr"] == 0
                    if ln["c"] == base_ccy and ln["base"] != ln["dr"] - ln["cr"]:
                        errors.append(f"{w}: L2 base-currency line {ln['a']} base != amount")
                    if base_only:
                        if (st != "fx_revaluation" and not ln["a"].startswith("1900-")) or ln["c"] == base_ccy or ln["base"] == 0:
                            errors.append(f"{w}: L2 base-only line {ln['a']} not allowed here")
                    elif ln["base"] * (ln["dr"] - ln["cr"]) < 0:
                        errors.append(f"{w}: base sign differs from amount sign on {ln['a']}")
                # L1 + §2.4
                per_ccy, base_per_ccy = defaultdict(int), defaultdict(int)
                for ln in entry["lines"]:
                    per_ccy[ln["c"]] += ln["dr"] - ln["cr"]
                    base_per_ccy[ln["c"]] += ln["base"]
                for ccy, v in per_ccy.items():
                    if v:
                        errors.append(f"{w}: L1 unbalanced in {ccy} by {v}")
                if sum(base_per_ccy.values()):
                    errors.append(f"{w}: L1 unbalanced in base by {sum(base_per_ccy.values())}")
                # §11.2: a base-only FX position line only in a group with at least two reliefs
                if st != "fx_revaluation" and "reverses" not in entry:
                    for ln in entry["lines"]:
                        if ln["dr"] == 0 and ln["cr"] == 0 and ln["a"].startswith("1900-"):
                            reliefs = [o for o in entry["lines"] if o is not ln and o["c"] == ln["c"]
                                       and _is_balance_sheet(o["a"]) and (o["dr"] or o["cr"])]
                            if len(reliefs) < 2:
                                errors.append(f"{w}: §11.2 base-only {ln['a']} line without two reliefs in its group")
                if st != "fx_revaluation":
                    for ccy, v in base_per_ccy.items():
                        if v:
                            errors.append(f"{w}: §2.4 currency group {ccy} unbalanced in base by {v}")
                if "reverses" not in entry:
                    # §11.2 / FX2: every reduction of a foreign-currency balance-sheet balance at recorded base
                    pending = []
                    for ln in entry["lines"]:
                        if _is_balance_sheet(ln["a"]) and ln["c"] != base_ccy and ln["base"] is not None:
                            amt_bal, base_bal = account_balance(ln["a"], ln["c"], ln["dims"])
                            for pl in pending:
                                if pl["a"] == ln["a"] and pl["c"] == ln["c"] and pl["dims"] == ln["dims"]:
                                    amt_bal += pl["dr"] - pl["cr"]
                                    base_bal += pl["base"]
                            move = ln["dr"] - ln["cr"]
                            if amt_bal and move and (move > 0) != (amt_bal > 0):
                                if abs(move) > abs(amt_bal):
                                    errors.append(f"{w}: §11.2 {ln['a']} crosses its balance through zero")
                                else:
                                    expected = -base_bal if abs(move) == abs(amt_bal) else _round_half_away(move * base_bal, amt_bal)
                                    if ln["base"] != expected:
                                        errors.append(f"{w}: FX2 {ln['a']} reduced at base {ln['base']}, recorded base {expected}")
                            pending.append(ln)
                    # FX1 realized result
                    if st == "fx_result":
                        fx_base = sum(l["base"] for l in ledger if l["a"].startswith("1900-"))
                        pnl = sum(l["dr"] - l["cr"] for l in entry["lines"] if l["a"] in ("4200", "5400"))
                        if pnl != fx_base:
                            errors.append(f"{w}: FX1 result {pnl} != Σ FX position base {fx_base}")
                    # N1 normalization shape
                    if st == "customer_position_normalization":
                        bookings = {ln["dims"].get("booking") for ln in entry["lines"]}
                        if any(ln["a"] not in (CUSTOMER_DEPOSITS, CUSTOMER_RECEIVABLES) for ln in entry["lines"]) or len(bookings) != 1:
                            errors.append(f"{w}: N1 normalization must touch only 1100/2100 of one booking")
                    # R4 / K1 recognition shape
                    if st == "recognition":
                        m = RECOGNITION_KEY.match(key)
                        if not m:
                            errors.append(f"{w}: K1 recognition key must be recognition:<unit>:g<n>")
                        else:
                            unit, gen = m.group(1), int(m.group(2))
                            if gen != generations[unit] + 1:
                                errors.append(f"{w}: K1 generation {gen} for {unit}, expected {generations[unit] + 1}")
                            generations[unit] = gen
                            if not recognize:
                                errors.append(f"{w}: R1 recognition posted outside a recognize step")
                            else:
                                item = items.get(recognize["item"], {})
                                for ln in entry["lines"]:
                                    if _is_pnl(ln["a"]):
                                        if ln["dims"].get("unit") != unit or ln["dims"].get("item") != recognize["item"] \
                                                or ln["dims"].get("booking") != item.get("booking"):
                                            errors.append(f"{w}: R4 P&L line {ln['a']} with wrong unit/item/booking dimensions")
                                    elif ln["a"] in (CUSTOMER_DEPOSITS, CUSTOMER_RECEIVABLES):
                                        if ln["dims"].get("booking") != item.get("booking"):
                                            errors.append(f"{w}: R4 customer line of another booking")
                                    elif ln["a"] == SUPPLIER_PAYABLES:
                                        if ln["dims"].get("supplier") != item.get("supplier") or ln["dims"].get("unit") != unit:
                                            errors.append(f"{w}: R4 supplier line with wrong supplier/unit")
                                    else:
                                        errors.append(f"{w}: R4 recognition may not touch {ln['a']}")
                                # R5: customer side = income lines, supplier side = cost lines (per currency)
                                cust, inc, supp, cost = defaultdict(int), defaultdict(int), defaultdict(int), defaultdict(int)
                                for ln in entry["lines"]:
                                    amt = ln["dr"] - ln["cr"]
                                    if ln["a"] in (CUSTOMER_DEPOSITS, CUSTOMER_RECEIVABLES):
                                        cust[ln["c"]] += amt
                                    elif ln["a"] == SUPPLIER_PAYABLES:
                                        supp[ln["c"]] -= amt
                                    elif ln["a"].startswith("4"):
                                        inc[ln["c"]] -= amt
                                    elif ln["a"].startswith("5"):
                                        cost[ln["c"]] += amt
                                if {k: v for k, v in cust.items() if v} != {k: v for k, v in inc.items() if v}:
                                    errors.append(f"{w}: R5 customer side {dict(cust)} != income lines {dict(inc)}")
                                if {k: v for k, v in supp.items() if v} != {k: v for k, v in cost.items() if v}:
                                    errors.append(f"{w}: R5 supplier side {dict(supp)} != cost lines {dict(cost)}")
                # §4 split rule
                if "reverses" not in entry and st != "customer_position_normalization":
                    by_booking = defaultdict(lambda: defaultdict(int))
                    for ln in entry["lines"]:
                        if ln["a"] in (CUSTOMER_DEPOSITS, CUSTOMER_RECEIVABLES):
                            by_booking[(ln["dims"].get("booking"), ln["c"])][("dr" if ln["dr"] else "cr") + ln["a"]] += ln["dr"] or ln["cr"]
                    for (booking, ccy), m in by_booking.items():
                        if booking is None:
                            errors.append(f"{w}: customer-side line without booking dimension")
                            continue
                        d, r = position(booking, ccy)
                        debit = m["dr2100"] + m["dr1100"]
                        credit = m["cr2100"] + m["cr1100"]
                        if debit and credit:
                            errors.append(f"{w}: §4 entry both debits and credits the customer position")
                        elif debit and m["dr2100"] != min(debit, d):
                            errors.append(f"{w}: §4 split — debit deposits {m['dr2100']} expected {min(debit, d)}")
                        elif credit and m["cr1100"] != min(credit, r):
                            errors.append(f"{w}: §4 split — credit receivable {m['cr1100']} expected {min(credit, r)}")
                if st == "recognition":
                    unit_m = RECOGNITION_KEY.match(entry.get("reverses") or key)
                    if unit_m:
                        for item_id, rec in facts_by_item.items():
                            f = rec["facts"]
                            units = {sg["id"] for sg in f.get("segments", [])} | set(f.get("charges", {}))
                            if f.get("held") and unit_m.group(1) in units:
                                errors.append(f"{w}: R2 recognition entry for unit {unit_m.group(1)} of held item {item_id}")
                entries_by_key[key] = entry
                ledger.extend(entry["lines"])

            # R1 / R3 / H1 for every item with known facts, after every step
            for item_id, rec in facts_by_item.items():
                item = items.get(item_id)
                if item is None:
                    errors.append(f"{ws}: recognize unknown item {item_id}")
                    continue
                facts = rec["facts"]
                if facts.get("held"):
                    continue
                try:
                    expected_units = target_units(item, facts)
                except (KeyError, ValueError) as exc:
                    errors.append(f"{ws}: invalid facts for {item_id}: {exc}")
                    continue
                if item.get("package_parent"):
                    if any(k.startswith("recognition:") and entries_by_key[k]["lines"] and any(
                            l["dims"].get("item") == item_id for l in entries_by_key[k]["lines"]) for k in entries_by_key):
                        errors.append(f"{ws}: R3 package parent {item_id} has recognition")
                for unit, expected in expected_units.items():
                    current = effective_recognitions(unit)
                    if len(current) > 1:
                        errors.append(f"{ws}: R1 {len(current)} effective recognitions for unit {unit}")
                    actual = defaultdict(int)
                    for k in current:
                        for ln in entries_by_key[k]["lines"]:
                            if _is_pnl(ln["a"]):
                                actual[(ln["a"], ln["c"])] += ln["dr"] - ln["cr"]
                    actual = {k: v for k, v in actual.items() if v}
                    if actual != expected:
                        errors.append(f"{ws}: R1 unit {unit}: {sorted(actual.items())} != T {sorted(expected.items())}")
                if item["service_type"] == "stay":
                    for cid, ch in facts.get("charges", {}).items():
                        if item["currency"] == item["cost_currency"]:
                            want = ch["supplier_charge"]
                        elif "fx_rate" not in ch:
                            errors.append(f"{ws}: H1 cross-currency hotel charge {cid} needs the stored fx_rate")
                            continue
                        else:
                            num, den = _decimal_ratio(ch["fx_rate"])
                            want = _round_half_away(ch["supplier_charge"] * num, den)
                        if ch["customer_charge"] != want:
                            errors.append(f"{ws}: H1 hotel charge {cid}: customer {ch['customer_charge']} != converted supplier charge {want}")
            # CP after every step
            for booking, ccy in {(ln["dims"].get("booking"), ln["c"]) for ln in ledger
                                 if ln["a"] in (CUSTOMER_DEPOSITS, CUSTOMER_RECEIVABLES)}:
                d, r = position(booking, ccy)
                if d < 0 or r < 0 or min(d, r):
                    errors.append(f"{ws}: CP violated for {booking}/{ccy}: D={d} R={r}")

        bal = defaultdict(lambda: [0, 0])
        for ln in ledger:
            bal[_key_of(ln)][0] += ln["dr"] - ln["cr"]
            bal[_key_of(ln)][1] += ln["base"]
        for exp in vec.get("expected", []):
            account, ccy, dims, amount = str(exp[0]), exp[1], exp[2] or {}, exp[3]
            got_amount = got_base = 0
            for (a, c, d), (am, bs) in bal.items():
                dd = dict(d)
                if a == account and c == ccy and all(dd.get(k) == v for k, v in dims.items()):
                    got_amount += am
                    got_base += bs
            if got_amount != amount:
                errors.append(f"{vid}: expected {account}/{ccy}/{dims} balance {amount}, got {got_amount}")
            if len(exp) > 4 and got_base != exp[4]:
                errors.append(f"{vid}: expected {account}/{ccy}/{dims} base {exp[4]}, got {got_base}")
        finals[vid] = {k: tuple(v) for k, v in bal.items() if v[0] or v[1]}
        ref = vec.get("same_final_as")
        if ref:
            if ref not in finals:
                errors.append(f"{vid}: same_final_as {ref} must come earlier")
            elif finals[ref] != finals[vid]:
                diff = set(finals[ref].items()) ^ set(finals[vid].items())
                errors.append(f"{vid}: final balances differ from {ref}: {sorted(diff)}")
    return errors


def check_status(status_doc):
    errors = []
    for c in status_doc["payment_status"]:
        got = payment_status(c["P"], c["F"], c["W"], c["C"], c["Adue"])
        if got != c["expect"]:
            errors.append(f"status '{c['case']}': got {got}, expected {c['expect']}")
    for c in status_doc["guards"]:
        if c["kind"] == "b2c":
            got = b2c_guard(c["D"], c["R"], c["unrecognized_b2c_stays"])
        else:
            got = b2b_guard(c["D"], c["R"], c["prepayment_bp"], c["unrecognized_stays"],
                            c["exposure_after"], c["credit_limit"])
        if got != c["expect"]:
            errors.append(f"guard '{c['case']}': got {got}, expected {c['expect']}")
    # totality of the status function over a grid
    for P in range(0, 4):
        for F in range(0, 4):
            for W in range(0, 3):
                for C in range(0, 3):
                    for A in range(0, 6):
                        if payment_status(P, F, W, C, A) not in {"UNPAID", "PARTIALLY_PAID", "PAID", "OVERPAID",
                                                                 "PARTIALLY_REFUNDED", "REFUNDED"}:
                            errors.append("status function not total")
    return errors


def check(vectors_doc, chart_doc, status_doc=None):
    errors = check_journal(vectors_doc, chart_doc)
    if status_doc is not None:
        errors += check_status(status_doc)
    return errors
