# BUILDER-RETRY-PRECHECK-v1 — before the Phase 3 retry GO pack (READ-ONLY)

Authority: OWNER CONSOLIDATED UPDATE §8 (2026-10-05). Controller validation PHASE3-RETRY-VALIDATION-v1: inputs d8e50086… are
VALID (checks 1–9 PASS). Two items are open before the owner can receive the GO pack:

1. Read OWNER-OPERATING-CONTRACT-v2 (control/owner-operating-contract-v2; docs/control-center/OWNER-OPERATING-CONTRACT-v2.md)
   and ACK on the transfer row: `contract_read: OWNER-OPERATING-CONTRACT-v2 f71cddd72981d362cbefa89f7eb6ce3cbeee8bff8f07d66e6fcfb0266e7192e0`,
   with any conformance gap for Phase 3 (expected: none). Do NOT change the published inputs unless v2 requires it; if it does → STOP + report.
2. NO-NEW-DRIFT pre-check, READ-ONLY, stdout only, no server file, now (production_lock = NO_MUTATION_IN_PROGRESS):
   no `.maintenance`; T2 OFF (wp-config exactly 1 OFF line, t2_on=false); TB OFF (tb_enabled=false, 0 public routes);
   OLDPOST e43d609d, ACCEPTED d19a79de, OLD3/PG1-verify.json 579a29f9; live scan `manifest.sh ~/public_html/wp-content | manifest-delta.php same ACCEPTED php://stdin` → PASS
   (run from the local/staged eaa933fd tools via stdin; NOT from a new server stage — W0 is not authorized yet);
   the 47 V3.3 wp-cron facts → WPCRON_FACTS=PASS facts=47; hook inventory 2a3abfcb, drop-in d6dfd9e3; 0 ungated WordPress
   crontab lines; thte_proxy_product_id absent; control meta 0; newest backup set status (6/6 on 98350B1C4AF531E7 or not yet run).
   Any mismatch → report exactly (no fix, no write).
Event: transfer-retry-precheck-<UTC> with PRECHECK=PASS|FAIL + each value. Then STOP. No Production write; no window before
owner GO + controller lock.
