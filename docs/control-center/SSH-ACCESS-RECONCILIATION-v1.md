# SSH ACCESS RECONCILIATION — evidence check (recorded 2026-10-08T02:21:08Z; read-only)

- Authority: the owner message "TRAVEL HUB — SSH ACCESS CLARIFICATION AND EVIDENCE CHECK" (received ~2026-10-08T02:19Z). It
  authorizes read-only inspection of existing evidence only.
- No Production access was made by the controller. No host name, user name, IP address, path to a key, or credential content is
  recorded here.
- Sources:
  - dashboard events (status/current/events, 574 documents exported 2026-10-08T01:15Z, plus later queries);
  - Control Center records;
  - the owner screenshot.

## 1. States, kept separate

| State | Value | Evidence label | Evidence |
|---|---|---|---|
| CONNECTIVITY — owner machine, manual session | REACHABLE, INTERMITTENT | VERIFIED by owner-supplied screenshot (owner instruction) | Three `ssh` attempts. All three reached the remote shell prompt. Sessions 1 and 2 were then dropped (`client_loop: send disconnect: Connection reset`). Session 3 held at the moment of the screenshot. Screenshot time: taskbar 05:19, 2026-10-08 local → ~2026-10-08T02:19Z if the machine runs UTC+3 (INFERRED; timezone not verified). The symptom is a reset AFTER login, which differs from the 2026-10-07 lane failures, which were refused at key exchange. |
| CONNECTIVITY — lane (SEC-1 / BUILDER) execution | CONNECTIVITY_NOT_TESTED since 2026-10-07T22:58:34Z | — | Last lane success: one read-only run 2026-10-07T21:53:13Z–21:58:55Z (sec1-f02-ir-assessment-20261007T220714Z). Lane failures: ~2026-10-07T21:40Z and ~21:43Z (refused at key exchange), 22:58:34Z (handshake failed). Earlier session loss: 2026-10-05 ~19:32Z, connection timed out (w-phase3-6-result-stop-20261005T193400Z). |
| AUTHENTICATION — method used by lanes | PUBLIC KEY via the Windows ssh-agent | REPORTED_NOT_VERIFIED (lane records; consistent across windows) | transfer-pregrant-w-phase3-7-20261005T194942Z: SSH stability proof with `-T -o BatchMode=yes -o ConnectTimeout=30`, agent identity label "travelhub-prod-discovery-2026". BatchMode forbids password prompts, so every recorded successful lane session authenticated without a password, i.e. key-based. transfer-r0-w-phase3-6-20261005T191001Z: when the ssh-agent service was STOPPED, every session failed with `Permission denied (...)` — authentication depends on the agent key. |
| AUTHENTICATION — authorized public key configured on the account | YES at the time of the recorded lane sessions; current state not re-checked | REPORTED_NOT_VERIFIED | Inferred from the BatchMode successes (2026-10-05 windows; 2026-10-07T19:32Z–19:39Z SEC-1 read-only review; 2026-10-07T21:53Z IR run). No direct listing of the account's authorized keys exists in the evidence. |
| AUTHENTICATION — password authentication permitted | The server ADVERTISED password as an allowed method on 2026-10-05 | REPORTED_NOT_VERIFIED | transfer-r0-w-phase3-6-20261005T191001Z quotes the server's refusal string: `Permission denied (publickey,gssapi-keyex,gssapi-with-mic,password)`. That lists password among the methods offered. It does not prove a password login would succeed; current config UNKNOWN. |
| AUTHENTICATION — method of the owner's screenshot session | UNKNOWN | — | No verbose output. No password prompt is visible between the command and the banner, which is consistent with key / agent authentication but not proof. |
| EXECUTION AUTHORIZATION — SEC-1 read-only security-status check (SEC1-SSH-ACCESS-1 = A; owner directive V1 §3) | ORDER_RECEIVED / EXECUTION_NOT_STARTED / WAITING_DIRECT_OWNER_GO | REPORTED_NOT_VERIFIED (lane evidence) | Governing rule: the SEC-1 lane accepts Production-facing access only on a direct owner GO typed in its own chat. Its events cite that GO each time (sec1-f02-contain-result-20261007T210118Z "owner chat 'GO SEC1-F02 Phase 2'"; sec1-f02-ir-assessment "owner chat 'GO SEC1-F02-IR'"; sec1-f14-lookup-20261008T015236Z "owner chat 'GO F14'", ssh_access_check "NOT RUN - owner declined the panel navigation and has not re-authorized it"). Program rule: no agent gives an owner GO on the owner's behalf. This owner message does not replace that GO. |
| EXECUTION AUTHORIZATION — Production writes / windows | NONE open | VERIFIED (Control Center) | Every window needs an owner GO + the controller lock (production_lock). The last lock (W-SEC1-F02-CONTAIN-1) closed on 2026-10-07. |

**Correction to the controller's earlier wording.** The gate matrix row G03 said SSH was "BLOCKED". From now on it is split:
- connectivity (owner machine): reachable, intermittent;
- connectivity (lane): NOT TESTED;
- authentication: key-based per records;
- authorization: WAITING_DIRECT_OWNER_GO.

SSH is not described as technically blocked.

## 2. Was SSH used successfully by a lane before? YES (REPORTED_NOT_VERIFIED, per lane records)

| Lane | UTC | Purpose | Reference |
|---|---|---|---|
| BUILDER | 2026-10-03 ~07:4xZ–08:27Z | Phase 2 deploy (writes) | transfer-20261003T075410Z / T075600Z / T082700Z |
| Lane C | 2026-10-04 ~15:40Z–19:12Z | W-HOLD-1 + backup re-key (writes) | core-c1-done-20261004T154114Z, core-rekey-*, core-hold-resolve-done-20261004T191253Z |
| BUILDER | 2026-10-04 ~19:56Z–20:00Z | W-PHASE3-1 (stopped) | phase3-* events 2026-10-04 |
| BUILDER | 2026-10-05 multiple windows | W-PHASE3-4 / -6 / -7, W-PHASE4-1 | see §3 |
| BUILDER | 2026-10-06T22:07:54Z–22:08:00Z | read-only W-RUNTIME prep baseline | w-runtime-prep-baseline-20261006T220848Z |
| SEC-1 | 2026-10-07T19:32:52Z–19:39:50Z | read-only security review | sec-1-readonly-review-20261007T194250Z |
| SEC-1 | 2026-10-07T20:59:55Z | F02 containment write | sec1-f02-contain-result-20261007T210118Z |
| SEC-1 | 2026-10-07T21:53:13Z–21:58:55Z | read-only IR run | sec1-f02-ir-assessment-20261007T220714Z |

## 3. Deployment history — upload vs activation vs verified deployment

All entries are lane AGENT_DIRECT events with evidence files on the owner's machine. The controller did not re-verify Production, so
each is REPORTED_NOT_VERIFIED at controller level. Release directories are given home-relative, as the lanes recorded them.

| # | Window / lane | UTC | Candidate | Destination | Upload | Activation | Post-deployment verification |
|---|---|---|---|---|---|---|---|
| D1 | Phase 2 deploy / BUILDER | 2026-10-03T07:54:10Z (deploy) – 08:27:00Z (observation) | b1111b55 | 8 runtime files in place (paths in the lane evidence) | 8/8 replaced and verified; POST manifest 4def31b7 | maintenance ON → OFF 07:54:47Z; DEPLOY_RESULT=PASS | PHASE_2_PASS 3/3 HEALTHY at 2026-10-03T08:27:00Z; T2 OFF, TB OFF |
| D2 | W-PHASE3-1 / BUILDER | 2026-10-04T19:56:52Z–19:59:59Z | 2574c7dc | ~/releases/step15-2574c7dc-20261004T195613Z | W0 staged 36/36 | NOT activated: WINDOW_RESULT=STOPPED_NOTHING_CHANGED (gate refusal); maintenance was turned on, then off | stop result recorded |
| D3 | W-PHASE3-4 / BUILDER | 2026-10-05T13:50:38Z–13:51:24Z | eaa933fd | ~/releases/step15-eaa933fd-20261005T010806Z | W0 only (staging, outside the docroot) | NOT activated (STOPPED_SAFE_AFTER_W0) | read-only close checks PASS (w-phase3-4-result-20261005T140700Z) |
| D4 | W-PHASE3-6 / BUILDER | 2026-10-05 ~19:3xZ | eaa933fd | (W0 staging) | W0 | NOT activated (STOPPED_AFTER_W0: SSH session lost) | stop result recorded |
| D5 | W-PHASE3-7 / BUILDER | 2026-10-05T19:57:28Z – 20:34:14Z | eaa933fd (payload tree a0e02f86) | ~/releases/step15-eaa933fd-20261005T195706Z | W0 36/36 | Phase 3 provisioning (W2–W8: proxy product 458 kept, control 459 deleted); WINDOW_RESULT=PASS 20:01:22Z; T2 stayed OFF | W9 observations +5 / +15 / +30 HEALTHY (20:32:38Z); final read-only check 20:34:00Z |
| D6 | W-PHASE4-1 / BUILDER | 2026-10-05T21:02:42Z – 21:39:32Z | a6562049 (tree 97a44145, payload tree 4ceb4e07) | ~/releases/step15-p4-a6562049-20261005T210229Z | W0 13 files, host sha256sum -c 13/13 | wp-config T2 OFF → ON 2026-10-05T21:05:15Z; ACTIVATION_RESULT=PASS 21:07:45Z | observations +5 / +15 / +30 HEALTHY (to 21:39:16Z); final read-only 21:39:18Z |
| D7 | W-SEC1-F02-CONTAIN-1 / SEC-1 | 2026-10-07T20:59:55Z | — (one config file) | one .htaccess in a private uploads month directory | sha 35e7f7ed | effective (17/17 return 403) | PASS re-verified 21:01:11Z |
| (config) | W-HOLD-1 / Lane C | 2026-10-04T15:40Z–19:12Z | — | quarantine dir + .htaccess + backup keyring / config | — | backup job re-keyed; one backup run OK 19:02:09Z | core-hold-resolve-done-20261004T191253Z |

**Conclusion.** Previous uploads and activations are evidenced by lane records with hashes and observation results, i.e.
REPORTED_NOT_VERIFIED at controller level. They are not proven by an independent re-check of the live server.
- The last recorded independent read-only confirmation of the live code state is BUILDER 2026-10-06T22:07:54Z: manifest d19a79de
  IDENTICAL to the pinned baseline.
- The reviewed lineage (A1 … A3, SEATS, Phase D) has NEVER been uploaded or deployed. W-RUNTIME has not run.

## 4. Single next action

One lane-side read-only SSH connectivity + authentication-method probe from SEC-1:
- connect with the recorded BatchMode command;
- run only `true`;
- record the authentication method from verbose output, method names only, never key material;
- repeat 3 times to measure the post-login resets.

It needs the owner's direct GO typed in the SEC-1 chat. The probe order text is prepared here but NOT dispatched:
**Prepared for Travel OS execution.** The cPanel / WHM security-status view (SEC1-SSH-ACCESS-1) stays available; the probe is
narrower and answers connectivity and authentication first.

## 5. State reconciliation — probe completed (recorded 2026-10-08T02:39:35Z)

The owner reports (authoritative, OWNER_ATTESTED) that the direct read-only SSH probe has already completed after owner authorization:

| Gate | State |
|---|---|
| G03A SSH CONNECTIVITY | **PASS** |
| G03B PUBLIC-KEY AUTHENTICATION | **PASS** |
| G03C PRODUCTION WRITE AUTHORIZATION | **NOT GRANTED** (per-window owner GO + controller lock, as always) |
| G03D SESSION STABILITY | **CONDITIONAL** — stability precheck at each Production window |

- No Production mutation occurred.
- §4's 'single next action' (a GO for a probe) is SUPERSEDED. The controller does NOT request GO SSH-CHECK again.
- No further SSH probe runs unless a future window precheck requires one.
- The SEC-1 lane record does not yet show the probe on the dashboard, so its state is **STATE RECONCILIATION PENDING**, not
  WAITING_DIRECT_OWNER_GO. The record was requested at 2026-10-08T02:39:11Z (event sec1-ssh-probe-record-*); no new probe.
- SEC1-SSH-ACCESS-1 (the cPanel / WHM security-status view) is CLOSED as superseded. It is not needed while G03A / G03B pass.
