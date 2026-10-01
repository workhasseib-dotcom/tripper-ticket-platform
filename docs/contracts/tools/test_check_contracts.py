"""Mutation tests for check_contracts: every mutant must be detected. Run: python test_check_contracts.py"""
import copy
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import build  # noqa: E402
import check_contracts as cc  # noqa: E402

DOCS = HERE.parent.parent
BASE = build.load_sources()


def errors_for(src):
    openapi, _, payload_text, build_errors = build.render(src)
    import json
    errs = list(build_errors)
    errs += cc.check_schemas(src, openapi)
    e, used_a = cc.check_registry(src, openapi)
    errs += e
    e, used_q = cc.check_queries(src, openapi)
    errs += e
    errs += cc.check_permissions(src, used_a | used_q)
    errs += cc.check_events(src, DOCS, json.loads(payload_text))
    errs += cc.check_state_machines(src, DOCS)
    return errs


def m_critical_proposable(s):
    s["registry"]["iam.assign_role"]["ai_proposable"] = True


def m_automate_refund(s):
    s["registry"]["pay.request_refund"]["automatable"] = True


def m_automate_cancel(s):
    s["registry"]["booking.cancel_item"]["automatable"] = True


def m_unknown_permission(s):
    s["registry"]["booking.create"]["permission"] = "booking.anything"


def m_unknown_event(s):
    s["registry"]["booking.create"]["emits"].append("booking.booking.teleported")


def m_tenant_id_input(s):
    s["schemas"]["BookingCreate"]["properties"]["tenant_id"] = {"$ref": "#/components/schemas/Uuid"}


def m_float_money(s):
    s["schemas"]["Money"]["properties"]["amount_minor"] = {"type": "number"}


def m_minor_without_lexical(s):
    s["schemas"]["JournalLine"]["properties"]["debit_minor"] = {"type": "integer"}


def m_currency_free_text(s):
    s["schemas"]["Money"]["properties"]["currency"] = {"type": "string"}


def m_event_not_in_07(s):
    s["events"]["events"]["booking.booking.teleported"] = {"aggregate": "booking", "class": "internal", "payload": {"booking_id": "uuid"}}


def m_event_removed(s):
    del s["events"]["events"]["ops.job.no_show"]
    for a in s["registry"].values():
        if "ops.job.no_show" in a["emits"]:
            a["emits"].remove("ops.job.no_show")


def m_pii_payload(s):
    s["events"]["events"]["customer.customer.created"]["payload"]["email"] = "string"


def m_money_event_not_financial(s):
    s["events"]["events"]["pay.payment.captured"]["class"] = "internal"


def m_status_not_in_23(s):
    s["machines"]["refund"]["values"].append("TELEPORTED")


def m_transition_from_final(s):
    s["machines"]["refund"]["transitions"].append(["COMPLETED", "PROCESSING"])


def m_four_eyes_unknown(s):
    s["registry"]["pay.write_off_cash"]["four_eyes"]["approve_permission"] = "pay.nope"


def m_surface_mismatch(s):
    s["registry"]["field.submit_job_events"]["permission"] = "ops.dispatch"


def m_driver_console_permission(s):
    s["permissions"]["role_templates"]["driver"]["permissions"].append("booking.read")


def m_field_action_proposable(s):
    s["registry"]["field.respond_assignment"]["ai_proposable"] = True


def m_duplicate_path(s):
    s["registry"]["booking.reject_booking"]["http"]["path"] = "/bookings/{booking_id}/cancel"


def m_put_method(s):
    s["registry"]["booking.amend_segment"]["http"]["method"] = "PUT"


def m_unknown_status_machine(s):
    s["schemas"]["Refund"]["properties"]["status"]["x-status-machine"] = "refundz"


def m_unused_permission(s):
    s["permissions"]["permissions"]["booking.teleport"] = {"surface": "console", "desc": "x"}


def m_internal_with_http_permission(s):
    s["registry"]["fin.recognize_item"]["permission"] = "fin.read"


def m_bad_compensating(s):
    s["registry"]["booking.create"]["reversibility"] = "compensating:booking.uncreate"


def m_automatable_four_eyes(s):
    s["registry"]["supply.create_supplier_rate"]["automatable"] = True


def m_query_tenant_param(s):
    s["queries"]["queries"]["booking.list"]["params"]["tenant_id"] = "uuid"


# ── checks added after the independent security/consistency reviews ──
def m_step_up_dropped(s):
    s["registry"]["integ.pause_integration"].pop("step_up", None)


def m_critical_without_step_up(s):
    s["registry"]["iam.assign_role"]["step_up"] = False


def m_mask_unresolved(s):
    s["permissions"]["masks"]["finance.cost.view"].append("BookingItem/cost_minor")


def m_automatable_not_reviewed(s):
    s["registry"]["booking.add_segment"]["automatable"] = True


def m_reject_automatable(s):
    s["registry"]["booking.reject_booking"]["automatable"] = True
    s["automatable_review"]["booking.reject_booking"] = "x"


def m_file_scope_tenant(s):
    s["registry"]["doc.request_file_access"]["scope"] = {"record": "tenant", "from": "path.file_id"}


def m_session_scope_with_path(s):
    s["registry"]["fin.write_off_open_item"]["scope"] = {"record": "tenant", "from": "session"}


def m_readonly_input_field(s):
    s["schemas"]["StayDetail"]["properties"]["customer_segment"].pop("readOnly")


def m_event_without_producer(s):
    s["registry"]["pay.apply_provider_event"]["emits"].remove("pay.payment.failed")


def m_four_eyes_without_request_event(s):
    s["registry"]["pay.write_off_cash"]["emits"].remove("wf.approval_request.requested")


def m_secret_output_missing(s):
    s["registry"]["iam.create_api_client"].pop("secret_output")


def m_money_proposable_without_escalation(s):
    s["registry"]["pay.request_refund"].pop("risk_escalation")


def m_null_field(s):
    s["registry"]["booking.create"]["summary"] = None


def m_target_permission_misused(s):
    s["registry"]["booking.create"]["permission"] = "@target"


def m_event_free_text_reason(s):
    s["events"]["events"]["booking.booking.cancelled"]["payload"]["reason"] = "string"


def m_split_precondition(s):
    s["registry"]["catalog.create_rate"]["preconditions"] = ["no overlapping rate for the same variant", "channel"]


def m_automatable_without_policy_params(s):
    s["registry"]["booking.add_note"].pop("policy_params")


def m_record_progress_ai_proposable_critical(s):
    s["registry"]["comm.create_channel_account"]["ai_proposable"] = True


MUTANTS = [v for k, v in sorted(globals().items()) if k.startswith("m_")]


def main():
    base_errors = errors_for(copy.deepcopy(BASE))
    assert not base_errors, base_errors
    survivors = []
    for m in MUTANTS:
        src = copy.deepcopy(BASE)
        m(src)
        if not errors_for(src):
            survivors.append(m.__name__)
    print(f"{len(MUTANTS) - len(survivors)}/{len(MUTANTS)} mutants killed")
    for s in survivors:
        print("SURVIVED", s)
    return 1 if survivors else 0


if __name__ == "__main__":
    sys.exit(main())
