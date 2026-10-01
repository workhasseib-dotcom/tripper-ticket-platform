"""Cross-checks of the contracts package (called by validate.py)."""
import json
import re

import jsonschema
from jsonschema import Draft202012Validator
from openapi_spec_validator import validate as validate_openapi

import build

EVENT_RE = re.compile(r"^[a-z_]+\.[a-z_]+\.[a-z_]+$")
PHASES = {f"P{i}" for i in range(0, 16)}
RISKS = {"LOW", "MEDIUM", "HIGH", "CRITICAL"}
SPECIAL_PERMISSIONS = {"system", "@target", "@requester", "none"}
PII_FIELD_NAMES = {"name", "email", "phone", "passport", "given_name", "family_name", "display_name",
                   "body", "address", "text", "lead_name", "contact", "reason", "note", "description", "comment"}
SCOPE_RECORDS = {"tenant", "branch", "membership", "customer", "organization", "traveller", "product", "supplier",
                 "driver", "vehicle", "booking", "booking_item", "service_segment", "operation_job", "run", "issue",
                 "incident", "payment", "payment_intent", "refund", "cash_collection", "intake_item", "intake_proposal",
                 "quote_version", "availability_hold", "reservation", "conversation", "message", "subject", "file",
                 "assignment", "settlement", "open_item", "journal_entry", "financial_period", "integration",
                 "external_record", "session", "api_client", "role", "role_assignment", "company_fee_rule", "rule",
                 "automation_policy", "workflow_run", "approval_request", "ai_action", "consent", "message_template",
                 "field_device", "channel_account", "target"}
# path parameter → scope record it must resolve (scope taken from the record named in the path)
PATH_RECORD_ALIASES = {"segment": "service_segment", "job": "operation_job", "entry": "journal_entry",
                       "proposal": "intake_proposal", "hold": "availability_hold", "policy": "automation_policy",
                       "device": "field_device", "template": "message_template", "period": "financial_period",
                       "rule": ("rule", "company_fee_rule")}
APPROVAL_ACTIONS = {"ai.approve_action", "wf.approve_request", "wf.reject_request", "wf.cancel_request"}
SECRET_OUTPUTS = {"ApiClientSecret", "DeviceEnrolmentCode", "UploadTicket"}
CANCEL_WORDS = ("cancel", "reject", "release", "decline", "write_off", "revoke", "not_collected", "reverse")


def _walk(node, fn, path=""):
    fn(node, path)
    if isinstance(node, dict):
        for k, v in node.items():
            _walk(v, fn, f"{path}/{k}")
    elif isinstance(node, list):
        for i, v in enumerate(node):
            _walk(v, fn, f"{path}/{i}")


def check_state_machines(src, docs):
    errors = []
    text = (docs / "23-STATE-MACHINES.md").read_text(encoding="utf-8")
    for name, m in src["machines"].items():
        vals = set(m["values"])
        if len(vals) != len(m["values"]):
            errors.append(f"{name}: duplicate values")
        if m["kind"] not in ("commanded", "derived", "reported"):
            errors.append(f"{name}: bad kind")
        if not re.search(rf"^##+ {re.escape(m['section'])}[ .]", text, re.M):
            errors.append(f"{name}: section {m['section']} not found in 23")
        for v in m["values"]:
            if not re.search(rf"`?\b{re.escape(v)}\b", text):
                errors.append(f"{name}: value {v} not in 23")
        for f in m.get("final", []):
            if f not in vals:
                errors.append(f"{name}: final {f} not a value")
        for t in m.get("transitions", []):
            if t[0] not in vals or t[1] not in vals:
                errors.append(f"{name}: transition {t} uses unknown value")
            if t[0] in m.get("final", []):
                errors.append(f"{name}: transition {t} leaves a final state")
    return errors


def check_schemas(src, openapi):
    errors = []
    schemas = openapi["components"]["schemas"]
    for name, schema in schemas.items():
        try:
            Draft202012Validator.check_schema(schema)
        except jsonschema.exceptions.SchemaError as exc:
            errors.append(f"schema {name}: {exc.message}")

    def visit(node, path):
        if not isinstance(node, dict):
            return
        if node.get("type") == "number" or (isinstance(node.get("type"), list) and "number" in node["type"]):
            errors.append(f"{path}: type number is forbidden in API schemas (money/quantities are integers)")
        r = node.get("$ref")
        if isinstance(r, str) and r.startswith("#/components/schemas/") and r.split("/")[-1] not in schemas:
            errors.append(f"{path}: unresolved {r}")
        props = node.get("properties") or {}
        for pname, pschema in props.items():
            if pname.endswith("_minor"):
                ok = pschema.get("type") == "integer" or str(pschema.get("$ref", "")).endswith(("MinorAmount", "NonNegativeMinorAmount"))
                if not ok:
                    errors.append(f"{path}/{pname}: *_minor must be an integer schema")
                if pschema.get("type") == "integer" and not pschema.get("x-money"):
                    errors.append(f"{path}/{pname}: integer *_minor must carry x-money (lexical check)")
            if pname == "currency" and not (str(pschema.get("$ref", "")).endswith("Currency") or "pattern" in pschema):
                errors.append(f"{path}/{pname}: currency must be ISO 4217 (Currency)")
            if pname == "tenant_id":
                errors.append(f"{path}/{pname}: tenant_id is never an API field (CONVENTIONS §2)")
    _walk(schemas, visit, "schemas")
    return errors


def _schema_closure(name, schemas, seen=None):
    seen = seen if seen is not None else set()
    if name in seen or name not in schemas:
        return seen
    seen.add(name)

    def visit(node, _):
        if isinstance(node, dict) and isinstance(node.get("$ref"), str):
            ref = node["$ref"].split("/")[-1]
            _schema_closure(ref, schemas, seen)
    _walk(schemas[name], visit)
    return seen


def check_registry(src, openapi):
    errors = []
    perms = src["permissions"]["permissions"]
    schemas = openapi["components"]["schemas"]
    events = set(src["events"]["events"])
    actions = src["registry"]
    used_perms = set()
    required = {"phase", "summary", "http", "input", "output", "permission", "scope", "risk", "concurrency",
                "emits", "reversibility", "ai_proposable", "automatable"}
    for name, a in actions.items():
        w = f"action {name}"
        missing = required - set(a) - {"http"}
        if missing:
            errors.append(f"{w}: missing {sorted(missing)}")
            continue
        if not re.match(r"^[a-z]+\.[a-z_]+$", name):
            errors.append(f"{w}: bad name")
        if a["phase"] not in PHASES:
            errors.append(f"{w}: bad phase")
        if a["risk"] not in RISKS:
            errors.append(f"{w}: bad risk")
        for s in (a["input"], a["output"]):
            if s not in schemas:
                errors.append(f"{w}: unknown schema {s}")
        perm = a["permission"]
        if perm not in perms and perm not in SPECIAL_PERMISSIONS:
            errors.append(f"{w}: unknown permission {perm}")
        used_perms.add(perm)
        if a["scope"].get("record") not in SCOPE_RECORDS:
            errors.append(f"{w}: unknown scope record {a['scope'].get('record')}")
        for extra in a.get("additional_permissions", []):
            if extra.get("permission") not in perms or not extra.get("when"):
                errors.append(f"{w}: bad additional permission {extra}")
            used_perms.add(extra.get("permission"))
        fe = a.get("four_eyes")
        if fe:
            if fe.get("approve_permission") not in perms:
                errors.append(f"{w}: unknown four-eyes approve permission {fe.get('approve_permission')}")
            used_perms.add(fe.get("approve_permission"))
        if a["concurrency"] not in ("if_match", "device_seq", "none"):
            errors.append(f"{w}: bad concurrency")
        for e in a["emits"]:
            if e not in events:
                errors.append(f"{w}: emits unknown event {e}")
        rev = a["reversibility"]
        if rev.startswith("compensating:") and rev.split(":", 1)[1] not in actions:
            errors.append(f"{w}: compensating action {rev} unknown")
        elif not rev.startswith("compensating:") and rev not in ("reversible", "irreversible"):
            errors.append(f"{w}: bad reversibility")
        # owner rules and governance
        if a["risk"] == "CRITICAL" and a["ai_proposable"]:
            errors.append(f"{w}: CRITICAL actions are never AI-proposable (09 §2)")
        for k, v in a.items():
            if v is None:
                errors.append(f"{w}: field {k} is null")
        if not all(isinstance(p, str) and len(p) > 8 for p in a.get("preconditions", [])):
            errors.append(f"{w}: preconditions must be full sentences (strings)")
        if perm in ("@target", "@requester") and name not in APPROVAL_ACTIONS:
            errors.append(f"{w}: {perm} is reserved for approval actions")
        if name in APPROVAL_ACTIONS and perm not in ("@target", "@requester", "ai.approvals.view"):
            errors.append(f"{w}: approval actions use @target/@requester")
        pkey = perms.get(perm, {})
        if (pkey.get("step_up") or a["risk"] == "CRITICAL") and not a.get("step_up"):
            errors.append(f"{w}: step-up required by its permission key or CRITICAL risk")
        if a.get("step_up") not in (None, True, False, "inherit"):
            errors.append(f"{w}: bad step_up")
        if a.get("money") and a["ai_proposable"] and not a.get("risk_escalation") and \
                "amount" in (schemas.get(a["input"], {}).get("properties") or {}):
            errors.append(f"{w}: AI-proposable money action needs risk_escalation (CRITICAL above threshold)")
        if a["output"] in SECRET_OUTPUTS and not a.get("secret_output") and a["output"] != "UploadTicket":
            errors.append(f"{w}: secret-bearing output needs secret_output (never stored for replay)")
        if fe_ := a.get("four_eyes"):
            if "wf.approval_request.requested" not in a["emits"]:
                errors.append(f"{w}: four-eyes action must emit wf.approval_request.requested")
        frm = str(a["scope"].get("from", ""))
        m = re.match(r"^path\.([a-z_]+)_id$", frm)
        if m:
            want = PATH_RECORD_ALIASES.get(m.group(1), m.group(1))
            want = want if isinstance(want, tuple) else (want,)
            if a["scope"].get("record") not in want:
                errors.append(f"{w}: scope record {a['scope'].get('record')} does not match {frm}")
        hp = (a.get("http") or {}).get("path", "")
        if frm == "session" and any(p.endswith("_id}") for p in re.findall(r"{[a-z_]+}", hp)):
            errors.append(f"{w}: scope from session although the path names a record")
        is_cancel = any(word in name for word in CANCEL_WORDS) or any(
            e.endswith((".cancelled", ".rejected", ".released", ".declined", ".written_off", ".not_collected", ".reversed"))
            for e in a["emits"])
        if a["automatable"] and (a.get("money") or is_cancel):
            errors.append(f"{w}: money movements and cancellations are not automatable (OD-21(e))")
        if a["automatable"] and not isinstance(a.get("policy_params"), list):
            errors.append(f"{w}: automatable action must declare policy_params (possibly empty)")
        if a["automatable"] and a["risk"] == "CRITICAL":
            errors.append(f"{w}: CRITICAL actions are not automatable")
        if fe and a["automatable"]:
            errors.append(f"{w}: four-eyes actions are not automatable")
        http = a.get("http")
        if http is None:
            if a.get("actor") not in ("system", "integration", "ai", "automation"):
                errors.append(f"{w}: internal action needs actor system|integration|ai|automation")
            if perm != "system":
                errors.append(f"{w}: internal action permission must be system")
            if a["ai_proposable"] or a["automatable"]:
                errors.append(f"{w}: internal actions are neither proposable nor automatable")
        else:
            if http.get("method") != "POST":
                errors.append(f"{w}: commands are POST only (CONVENTIONS §3)")
            if http["surface"] not in ("console", "field", "portal", "partner"):
                errors.append(f"{w}: bad surface")
            if perm in perms and perms[perm]["surface"] != http["surface"]:
                errors.append(f"{w}: permission {perm} belongs to surface {perms[perm]['surface']}")
            if http["surface"] != "console" and a["ai_proposable"]:
                errors.append(f"{w}: only console actions can be AI-proposable")
            if perm == "system":
                errors.append(f"{w}: HTTP action with system permission")
            # inputs never carry tenant_id; derived/read-only fields must be marked readOnly (closure)
            for s in _schema_closure(a["input"], schemas):
                props = schemas[s].get("properties") or {}
                if "tenant_id" in props:
                    errors.append(f"{w}: input closure {s} has tenant_id")
                for pn, ps in props.items():
                    desc = str(ps.get("description", "")).lower()
                    if ("derived" in desc or "read-only" in desc or "set by the hub" in desc) and not ps.get("readOnly"):
                        errors.append(f"{w}: input closure {s}.{pn} is described as derived/read-only but not readOnly")
    review = src.get("automatable_review", {})
    for n, a in actions.items():
        if a.get("automatable") and n not in review:
            errors.append(f"action {n}: automatable but not in automatable_review")
    for n in review:
        if n not in actions or not actions[n].get("automatable"):
            errors.append(f"automatable_review {n}: not an automatable action")
    return errors, used_perms


def check_queries(src, openapi):
    errors = []
    perms = src["permissions"]["permissions"]
    schemas = openapi["components"]["schemas"]
    used = set()
    for name, q in src["queries"]["queries"].items():
        w = f"query {name}"
        if q["permission"] not in perms and q["permission"] != "none":
            errors.append(f"{w}: unknown permission {q['permission']}")
        used.add(q["permission"])
        if q["output"] not in schemas:
            errors.append(f"{w}: unknown output {q['output']}")
        if q["phase"] not in PHASES:
            errors.append(f"{w}: bad phase")
        surf = q["http"]["surface"]
        if q["permission"] in perms and perms[q["permission"]]["surface"] != surf:
            errors.append(f"{w}: permission surface mismatch")
        for p in (q.get("params") or {}):
            if p == "tenant_id":
                errors.append(f"{w}: tenant_id parameter")
    for name, o in src["queries"].get("auth_operations", {}).items():
        for s in (o.get("input"), o.get("output")):
            if s and s not in schemas:
                errors.append(f"auth {name}: unknown schema {s}")
    for name, o in src["queries"].get("ingress_operations", {}).items():
        if o["action"] not in src["registry"]:
            errors.append(f"ingress {name}: unknown action {o['action']}")
    return errors, used


def check_permissions(src, used):
    errors = []
    perms = src["permissions"]["permissions"]
    masks = src["permissions"].get("masks", {})
    used = set(used) | set(masks)
    schemas = build.build_openapi(src, [])["components"]["schemas"]
    for p, pointers in masks.items():
        for ptr in pointers:
            sname, _, prop = ptr.partition("/")
            if sname not in schemas or prop not in (schemas[sname].get("properties") or {}):
                errors.append(f"mask {p}: {ptr} does not resolve to a schema property")
    for p, spec in perms.items():
        if spec.get("mask") and p not in masks:
            errors.append(f"permission {p}: mask: true but no mask fields")
        if p not in used:
            errors.append(f"permission {p}: unused by any action, query, mask or four-eyes rule")
    for role, t in src["permissions"]["role_templates"].items():
        for p in t["permissions"]:
            if p == "*" or p.endswith("*"):
                if not any(k.startswith(p.rstrip("*")) for k in perms):
                    errors.append(f"role {role}: wildcard {p} matches nothing")
            elif p not in perms:
                errors.append(f"role {role}: unknown permission {p}")
            else:
                if role in ("driver", "representative", "guide") and perms[p]["surface"] != "field":
                    errors.append(f"role {role}: {p} is not a field permission")
                if role in ("supplier_user", "customer_portal") and perms[p]["surface"] != "portal":
                    errors.append(f"role {role}: {p} is not a portal permission")
                if role == "integration_client" and perms[p]["surface"] != "partner":
                    errors.append(f"role {role}: {p} is not a partner permission")
    return errors


def _events_in_07(docs):
    text = (docs / "07-EVENTS.md").read_text(encoding="utf-8")
    section = text.split("## 3. Catalogue", 1)[1].split("## 4.", 1)[0]
    found = set()
    for line in section.splitlines():
        if not line.startswith("| `"):
            continue
        cell = line.split("|")[1]
        last_prefix = None
        for tok in re.findall(r"`([^`]+)`", cell):
            if EVENT_RE.match(tok):
                found.add(tok)
                last_prefix = tok.rsplit(".", 1)[0]
            elif tok.startswith(".") and last_prefix and re.match(r"^\.[a-z_]+$", tok):
                found.add(last_prefix + tok)
    return found


def check_events(src, docs, payload_doc):
    errors = []
    catalog = src["events"]["events"]
    for etype, e in catalog.items():
        if not EVENT_RE.match(etype):
            errors.append(f"event {etype}: bad type name")
        if e["class"] not in ("internal", "personal", "financial"):
            errors.append(f"event {etype}: bad class")
        for f, t in e["payload"].items():
            if f in PII_FIELD_NAMES:
                errors.append(f"event {etype}: payload field {f} looks like personal data (07 §1 rule 7)")
            if "Money" in str(t) and e["class"] != "financial":
                errors.append(f"event {etype}: money payload must be classified financial")
    producers = set()
    for a in src["registry"].values():
        producers |= set(a.get("emits", []))
    for o in src["queries"].get("auth_operations", {}).values():
        producers |= set(o.get("emits", []))
    for etype, e in catalog.items():
        if etype not in producers and not e.get("contract_phase"):
            errors.append(f"event {etype}: no producing action (or contract_phase for a later gate)")
    in_doc = _events_in_07(docs)
    for e in sorted(set(catalog) - in_doc):
        errors.append(f"event {e}: in catalog.v1.yaml but not in 07 §3")
    for e in sorted(in_doc - set(catalog)):
        errors.append(f"event {e}: in 07 §3 but not in catalog.v1.yaml")
    try:
        Draft202012Validator.check_schema(payload_doc)
    except jsonschema.exceptions.SchemaError as exc:
        errors.append(f"payloads.v1.json: {exc.message}")
    return errors


def check_static_schemas(contracts):
    errors = []
    for rel in ("events/envelope.schema.json", "adapters/canonical-booking-draft.schema.json"):
        try:
            Draft202012Validator.check_schema(json.loads((contracts / rel).read_text(encoding="utf-8")))
        except Exception as exc:  # noqa: BLE001
            errors.append(f"{rel}: {exc}")
    return errors


def _parse_minor_literal(raw):
    """Reference lexical rule for *_minor (CONVENTIONS §7): JSON integer literal within ±(2^53−1)."""
    def bad_float(_):
        raise ValueError("non-integer literal")
    try:
        value = json.loads(raw, parse_float=bad_float, parse_constant=bad_float)
    except ValueError:
        return False
    return isinstance(value, int) and not isinstance(value, bool) and abs(value) <= 9007199254740991


def check_money_lexical(contracts):
    errors = []
    cases = json.loads((contracts / "tools/vectors/money-lexical.json").read_text(encoding="utf-8"))["cases"]
    for c in cases:
        if _parse_minor_literal(c["raw"]) != c["valid"]:
            errors.append(f"money lexical vector {c['raw']!r}: expected valid={c['valid']}")
    return errors


def run_all(contracts, docs, load):
    src = build.load_sources()
    openapi, openapi_text, payload_text, build_errors = build.render(src)
    results = [("build (generation)", build_errors)]
    stale = []
    for key, text in (("openapi", openapi_text), ("payloads", payload_text)):
        p = contracts / build.TARGETS[key]
        if not p.exists() or p.read_text(encoding="utf-8") != text:
            stale.append(f"{build.TARGETS[key]} is stale — run tools/build.py")
    results.append(("generated files up to date", stale))
    try:
        validate_openapi(openapi)
        results.append(("OpenAPI 3.1 validity", []))
    except Exception as exc:  # noqa: BLE001
        results.append(("OpenAPI 3.1 validity", [str(exc)[:500]]))
    results.append(("state machines vs 23", check_state_machines(src, docs)))
    results.append(("schemas", check_schemas(src, openapi)))
    reg_errors, used_a = check_registry(src, openapi)
    results.append(("action registry", reg_errors))
    q_errors, used_q = check_queries(src, openapi)
    results.append(("queries", q_errors))
    results.append(("permissions and role templates", check_permissions(src, used_a | used_q)))
    results.append(("events vs 07 and payloads", check_events(src, docs, json.loads(payload_text))))
    results.append(("static JSON Schemas", check_static_schemas(contracts)))
    results.append(("money lexical rule", check_money_lexical(contracts)))
    return results
