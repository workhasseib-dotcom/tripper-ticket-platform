# Evidence index (pointers only)

| Topic | Pointer | Holder | Verified here? |
|---|---|---|---|
| Live indicator | claude.ai artifact N7LJatAD4ohJNrvubti27y, `status/current` (+ `status/current/events`) | dashboard DB | read v222 |
| Step15 Phase 1/2 | BUILDER deploy log: DEPLOY_RESULT=PASS 07:54:56Z; Phase 2 healthy samples to 08:25Z; runtime SHA b1111b55 | BUILDER machine | no (relayed) |
| Step15 Phase 3 design | phase3-control-plan/04-PHASE3-DESIGN-V5.md, REVIEW-RESULT-DESIGN-V5.md | BUILDER machine | no (relayed) |
| Inquiry R5H2-F2 | live code 9ccc25a9e41c457b0b525d969015b0675f2924f6; evidence commit 9742bf68 | Theme / inquiry repo | no (owner statement) |
| WP-1 lineage | canonical 8e364c0a2e46907a658f2f9678e6d27f6f50b0c2; P1 diagnosis BUILDER wp1-p1diag-v1/DIAG-RESULT.md; 4aee2af4 + 418e93c6 superseded (evidence preserved on BUILDER machine) | BUILDER machine / owner git evidence | no (relayed) |
| Control Center incident CC-SEC-1 | gitleaks full-history report sha256 37517e5f3dc66819f61f5a7bb8ace1921282415f10551d2defa5c3eb0985b570; dashboard events sec-private-verified / sec-history-scan / sec-incident-contained | controller session + dashboard DB | yes |
| Theme R5 / remediation | commits f9a890d2 (R5-d), 88e3b6d3 (TR-B25 remediation); R5P-1 audit 144/144 | Theme Agent | no (relayed) |
| P14-J baseline | c5a69bd — see Preservation | owner attachment + ephemeral container | yes (bundle verified) |
| UOI-1 hold point | patch — see Preservation | owner attachment + ephemeral container | yes (patch verified) |

## Preservation (MCC-002 §10) — DURABILITY_RISK: delivered to owner as attachments only; no agent-written durable store

| Artifact | SHA-256 | Verification |
|---|---|---|
| `travel-os-p14j-baseline.bundle` (head p14j-baseline = c5a69bd971b6…) | e3455d1e42419b5ad8e262b94a84c9164ca6b9fed7bad192c9ed16da00ef56fc | cloned from bundle → HEAD c5a69bd; gitleaks clean |
| `uoi1-text-intake-hold.patch` (UOI-1 HOLD state, uncommitted, applies on c5a69bd) | b7de2b7216ace8af8d0f4be412dbede632bddbfd9e1c7bb3068e64f0f2cc6722 | applied to the bundle clone → candidate fingerprint ef6d949ca760… (= HOLD tree); gitleaks clean |
| `WP1-STEP15-PHASE3-PACKAGE-v1.md` (WP-1 execution package) | ba80c7bf3971dc863db60016f33bd544dd5f1ddd74c53d88a06e03bbcf190069 | issued to owner for BUILDER / Codex |
| `WP1-P1DIAG-v1.md` (COMPLETED — DIAG_RESULT HARNESS_BUG; dashboard control/wp1-p1diag-v1) | 382b90cc62c8f2fa8e0cc6510ed57a5b70d439c5390f1c67afc0dc412d7882d8 | issued 2026-10-03T18:56:36Z |
| `WP1-DIAG-v1.md` (CANCELLED, on 4aee2af4) | 35ac237a261e6ac80827729a1bc1b7a9b91f5a9a51b074414c0f2ae6658e4203 | cancelled by owner reconciliation |
| `WP1-CANDV3-v1.md` (COMPLETED → a8da1c76; acceptance superseded by WP1-V31-v1; dashboard control/wp1-candv3-v1) | bdf36190ad539b2db39af4dbbff94620377b388d544753c3cbb7304e7dc9db3f | issued 2026-10-03T19:39:39Z |
| `WP1-CANDV3-v1-A1.md` (C4 amendment; dashboard control/wp1-candv3-v1-a1) | 89c2d4c2a0196d55b05580ea465cdc2d8a9b7a71b02a571976fd47a0f3adf1f6 | issued 2026-10-03T20:13:13Z |
| `WP1-V31-v1.md` (COMPLETED → 3578249c; dashboard control/wp1-v31-v1) | 189137cc7ce4be737f581637153b4914745edbf068d3e1cb4631215ed9e7e960 | issued 2026-10-03T21:40:36Z |
| war-room package (dashboard control/war-room-common-v1) | 6bbce8d6888b8901f9668d4d7f04bbaaf74a2d1c1f9ba04390b92fe0c8b0a810 | issued 2026-10-03T22:22:36Z |
| war-room package (dashboard control/lane-b-phase4-prep-v1) | b9720f6a7659846d8a06765c180d2886eaa9e07db64b750767386cacce0bc6dd | issued 2026-10-03T22:22:36Z |
| war-room package (dashboard control/lane-c-core-closure-v1) | 8611f1aec05fa38cd7b53a62b82442044ee75e4410f51d56adcb7154f4edd7f1 | issued 2026-10-03T22:22:36Z |
| war-room package (dashboard control/lane-d-theme-final-v1) | 3f6f7a7230ed67605d7f164d4e6023dd850e563aaca1347c42f394de7fe87f71 | issued 2026-10-03T22:22:36Z |
| war-room package (dashboard control/lane-e-review-v1) | 435d794b2ce54302f2f428b18134e0ee3785063de451ab343c99f895dfccd4a7 | issued 2026-10-03T22:22:36Z |
| `WP1-V32-v1.md` (FINAL Phase-3 candidate package; dashboard control/wp1-v32-v1) | ad89c258fb55bdfd957e0cc014a0805905a7e4f62f3630c150c98bcc0a5b994b | issued 2026-10-04T07:28:46Z |
| `REVIEW-REQUEST-PHASE4-R5P1-v1.md` (dashboard control/review-request-phase4-r5p1-v1) | d8f24e5df4fafb07f34e8938e682e6078c4b82f112a4a5bf8d0bff8f3929ed94 | issued 2026-10-03T23:16:21Z |
| war-room package (dashboard control/lane-f-hotel-geo-v1) | 5011c6964419e42fb81b251752854900f578ab498293d5771deb58cfad3b7d09 | issued 2026-10-04T10:02:13Z |
| war-room package (dashboard control/lane-f-hotel-geo-v1-a1) | 0b4d676fa94aceac64550414e135e6be07f1596c674f21a895f87d6640fa9ab3 | issued 2026-10-04T10:05:45Z |
| war-room package (dashboard control/lane-f-hotel-geo-v1-a2) | 72b264d12df7c60afb35b6af2e94dd22ccf66e2de51c3d034787ffe86cf2af2d | issued 2026-10-04T10:31:10Z |
| review request (dashboard control/review-request-geo-red-sea-v1) | c3d355c70a4f725d7962e8dea1f0b6d7be3c4480c77634af34b8a637d57807aa | issued 2026-10-04T10:31:10Z |
| Lane F RED_SEA pack (owner machine) | geo-lane/SHA256SUMS ef5c9848208b267e95e071e496648d6c02c67f2a1c9632268cfeb3553aff286b (pre-A2) | relayed via dashboard |
| Travel OS fast-track pack (dashboard control/travel-os-fast-track-v1) | 6a744721f734a884d506179c862eea2ee2f7d17101b17d5670225f12c1f4393b | issued 2026-10-04T10:47:44Z |
| review-changes package (dashboard control/review-changes-v1) | 7ff4450207fd18a92d029fd1463203bc80c676c1aedba122bf8f7e887a4b572a | issued 2026-10-04T10:58:38Z |
| review request (dashboard control/review-request-geo-red-sea-delta-a2-v1) | d4eb4f779f862877c8bc6566183732e911b7238a0cda7d0fe238b161db18c9e0 | issued 2026-10-04T12:19:51Z |
| review request (dashboard control/review-request-r5p1-delta-v1) | 8a9a660cbc3ab9a4587bb599b00114d8363d3ef0e850dc21065d8fda20ad7aed | issued 2026-10-04T12:48:00Z |
| review-changes (dashboard control/review-changes-geo-da1-v1) | 1bf3b8150b6819102aaace39340d67520a22970a3fff39abd62197349d293de7 | issued 2026-10-04T12:48:00Z |
| Travel OS OS-2 bundle (P2 Transfers, head 064a08f; REVIEW_PASS final) | a711d3cff776254501e82e4b294e8a81951ca19d5900a3c7c0d59fca6812283a; review f9288911faf49b2f1edd4354dd967bf5e4b3295446c61c23443a9f8eaf10dedc | delivered to owner 2026-10-04T13:15Z |
| Travel OS OS-3 bundle (connector framework + Intui harness, head cca3517; REVIEW_PASS) | e34aeaa694a586995a56be178ed00deaf784bf40ea272a43269266318c3628dc; review 49e47f8beb34685f4f5258072a7199b1afa7237b4572e76ae5b12c4b9c07b2cf | delivered to owner 2026-10-04T12:28Z |
| Travel OS OS-4 bundle (P4 ops DRAFT contracts, head cba9149; REVIEW_PASS final) | 5a9254406cba2aa030c7595dd79e6e23c3f68326e1f67f1e2124ecc5e2ed79a0; review ab7bf0ac2822f900200b2091266db204a22d45c40ceba33806c0eba586e4686f | delivered to owner 2026-10-04T12:58Z |
| control/review-request-wp1-v32 (BUILDER, on owner instruction) + controller addendum control/review-request-wp1-v32-ctl-addendum-v1 | e0adc6d70941e74e14289c9658e1170c392fe4d968ccda9c2f0f077270ca3ecf; addendum ac63f58e2088cc1c3dd8c7c0c71a54a183f88bc623d35c08c23ec7272e14455c | issued 2026-10-04T13:46:00Z / 13:48:15Z |
| Lane E REVIEW-RESULT-WP1-V32.md — REVIEW_GO (CLASS 1 = 0, CLASS 2 = 1, CLASS 3 = 7) | 28c419f0e26307e66cb80fcd98c5fa073552d94b30c9d8150c536a6c8015b1b0 | 2026-10-04T14:12:15Z (owner machine) |
| `OWNER-PHASE3-PACK-v1.md` (dashboard control/owner-phase3-pack-v1) | 0e0d3e7c1f06af69a5969796a985f419210189bed972cea5374a68510b0261ad | returned to owner 2026-10-04T14:16:57Z |
| `OWNER-HOLD-OD1-OD2-v1.md` (dashboard control/owner-hold-od1-od2-v1) | aaa150286d3202eb5d05a03981446f0958127476b650424b27dcfc5b3f522873 | issued 2026-10-04T14:21:31Z |
| Lane C HOLD-OD1-OD2-RESULT.md (owner machine) — OD-1 NOT_FOUND, OD-2 SAME_USER, PG-3 recorded | 71567d02… (SUMS f84a2abf…) | 2026-10-04T15:14:37Z |
| review-changes (dashboard control/review-changes-r5p1-dr1-v1) | 547cca288fde54ef2a04b74648fcf76dab4c9020f4512ea0c3299e03320f6d02 | issued 2026-10-04T14:51:30Z |
| review request (dashboard control/review-request-phase4-delta-v1) | 5902656e14d255452b22dac1ba3b5cc6506f866373dd5469892d478de25adde0 | issued 2026-10-04T15:23:14Z |
| review request (dashboard control/review-request-geo-da1-recheck-v1) | e7bcb9f73d602a0c7b36865461b149e30fd32496e93092e928f77b486c241da5 | issued 2026-10-04T15:23:14Z |
| `OWNER-HOLD-RESOLVE-v1.md` (dashboard control/owner-hold-resolve-v1; production_lock W-HOLD-1) | 0a587988f53afe9cb0d20df7111d5ccb8a865025ebfadb43d01b4a8b580bebf1 | issued 2026-10-04T15:27:08Z |
| `PHASE3-GOPACK-PREP-v1.md` (dashboard control/phase3-gopack-prep-v1) | 54fd30a37979233987209d4cff344ca4bb58dc20dc18813856b189f9a44dc217 | issued 2026-10-04T15:27:08Z |
| Lane C HOLD-RESOLVE-RESULT.md (owner machine) — W-HOLD-1 complete | a345cfa0… (SUMS 7a1edb31…) | 2026-10-04T19:12:53Z |
| Fresh backup set 20261004T184648Z-weekly (6 artifacts, subkey 98350B1C4AF531E7) — restore proof PASS | key primary 2D8721387F9721784AB452B0FBD0619C66869377 | 2026-10-04T19:07:53Z |
| Lane E REVIEW-RESULT-PHASE4-DELTA-v1 (PASS) / REVIEW-RESULT-GEO-DA1-RECHECK-v1 (PASS) | e83438e6… / b59f82e7… | 2026-10-04T19:06Z |
| BUILDER PHASE3-GOPACK-INPUTS.md (owner machine) | 4f75930e5ddeebd7b1eac149b74f4ff7dd107b804d1852aa80a46541e13194a9 | 2026-10-04T15:45:00Z |
| `FINAL-PHASE3-GOPACK-v1.md` (dashboard control/final-phase3-gopack-v1) | 5aa9f15458460134969e4a3c28153f36953beb76075cdd2d584281497e01e92c | returned to owner 2026-10-04T19:20:58Z |
| control/phase3-gopack-inputs-v1 (BUILDER, verbatim W0–W9 + PG-1 tables) | doc a1a13eb1…; W0–W9 table 398fd2f7efc31658689dcc09315d8152de84206abea87ff302fe692ec643074d; PG-1 table d00a1fab5ea4484c65e50c4d1403cd70b7c2c1567100922e377e877b1bcea2ad (controller recomputed = published) | 2026-10-04T19:31:12Z |
| `PHASE3-GO-v1.md` (dashboard control/phase3-go-v1; production_lock W-PHASE3-1 → BUILDER) | 530742d535396965e8ebacd773e353ba9a0e8f1ba9c6739ff840575e3040fe4f | issued 2026-10-04T19:43:41Z |
| Phase 3 Production window W-PHASE3-1 — STOPPED_NOTHING_CHANGED (C gate: /wp-cron.php 200 under maintenance) | evidence dir ~/releases/step15-2574c7dc-20261004T195613Z/evidence/phase3-P3-20261004T195806Z-aadfd36e (file list 32fb0148…); PG1-LIVE-MANIFEST d19a79de…; .maintenance 4b9265b9… | 2026-10-04T19:59:59Z |
| `WP1-V33-CGATE-v1.md` (dashboard control/wp1-v33-cgate-v1) | 179d5c2c9188af9c03bffaf0ede6f2f316689526b8e653a1e88f534451489b15 | issued 2026-10-04T20:34:45Z |
| fast-track directives (dashboard control/transfer-fasttrack-v1, lane-b-p4-t1-t2-v1, lane-c-public-transfer-booking-v1, lane-d-theme-final-v2) | 9bd6b188… / ee705320… / 4d6d8079… / c10664f2… | issued 2026-10-04T20:40:52Z |
| `LANE-D-THEME-FINAL-v3.md` (dashboard control/lane-d-theme-final-v3 + theme row inline) | 5910068afbc6ba31978c4531b01286aaa854ea34f799567d288290371c808d96 | issued 2026-10-04T20:52:52Z |
| `LANE-D-THEME-FINAL-v3-A1.md` (dashboard control/lane-d-theme-final-v3-a1 + theme row inline) | 5618efef5ff414bad5138a1196796e1d6753e8ebdf4fd38d943eade916a19137 | issued 2026-10-04T21:03:58Z |
| `COMMERCIAL-APPROVAL-PACK-v1.md` directive (dashboard control/commercial-approval-pack-v1; Lane F A–C, Lane C D–E) | 213ae3cac4b0d17d06fedd806c2ed5f77b05f296a73607350576edb342dd58c2 | issued 2026-10-04T21:15:43Z |
| `LANE-B-COMPOSITION-R1-v1.md` (dashboard control/lane-b-composition-r1-v1; R1 Phase-4-only staging + H1; R2 not chosen) | 2860849ffc87167cb57649627e9c9f444299ac4e1afbe6437f5b40388ad2410a | issued 2026-10-04T21:38:34Z |
| `PUBLIC-TRANSFER-COMMERCIAL-PACK-v1.md` (one-page owner decision summary; sections A–E on owner machine, Lane F ABC 6f8f65c6…, Lane C DE 334d50aa…) | 2ef2500c0b68897425f29adfd8be2f197a6ec22c12d559e4296675aef79b1b4f | assembled 2026-10-04T22:13:03Z |
| `REVIEW-REQUEST-WP1-V33-v1.md` (dashboard control/review-request-wp1-v33; V3.3 eaa933fd, rank 1) | debceb876ec0d1eeea52ed79efdef6db76e33385eb7a803a4d5a58043d89cc02 | issued 2026-10-04T22:14:42Z |
| `COMMERCIAL-PACK-ASSEMBLY-v1.md` (Lane F full-file assembly, documentation only) | 00c7809a57ab7a6b3a061d9d563e516f3b5d047d0709c04085d440b9ceed1119 | issued 2026-10-04T22:14:42Z |
| `TRIAGE-PAY-RECOVER-1-v1.md` (Lane C read-only triage, payment_recover invalid_schedule 20:00Z) | a1aa643f0a00dbdc5a9e85dc882307babce73589490dcca30b250a6bed72688d | issued 2026-10-04T22:14:42Z |
| `REVIEW-REQUEST-PUBLIC-BOOKING-v1.md` (dashboard control/review-request-public-booking-v1; candidate 8fb22f70, rank 3) | a6f2d83dfa6c312719ae351c6cd4e724dc7a919fd7f320e89e1441443dad9a2a | issued 2026-10-04T22:47:38Z |
| `OWNER-TRANSFER-PRICING-v1.md` (owner direct override; dashboard control/owner-transfer-pricing-v1) | 66dc9286785ccb3bdc30da7f2ec803fbd5ccba8b940e7f81ad8aef28371c139e | issued 2026-10-04T22:50:14Z |
| `OWNER-OPERATING-CONTRACT-v1.md` (AUTHORITATIVE, REQUIRED READING; dashboard control/owner-operating-contract-v1 + status.required_reading) | e22a307568926a22a7e231c671b86ab09b9426bb2b9a473328f02cd69e835f9d | published 2026-10-05T00:07:52Z |
| `OWNER-QUESTIONS-REGISTER.md` (living; dashboard control/owner-questions-register + status.open_owner_questions = 27) | ab88b5d3cfe98ee2e7fc5af4e34a806252c8204ac1fb8a09317b08740b48eb43 | 2026-10-05T00:07:52Z |
| `PHASE3-RETRY-GOPACK-v1.md` (V3.3 eaa933fd retry, after Lane E REVIEW_GO 23:59:48Z 8a4d5788…; dashboard control/phase3-retry-gopack-v1) | 1ef573b39ca69f710842633c739d55dfb62831f67c39376b01c90c7a47fe0476 | returned 2026-10-05T00:07:52Z |
| `OWNER-DECISIONS-PRICING-v1.md` (owner direct; dashboard control/owner-decisions-pricing-v1) | fd67df5841cbb4d80fbb24d76ce0d04037f4d69cdf86e1f6316b5282e4ab8cc8 | issued 2026-10-05T00:20:00Z |
| `OWNER-QUESTIONS-REGISTER.md` reclassified (15 open: T1–T8, N1–N7) | 66e1353434eb7c7d0c52db880bf222c52ebcb02917c888b67cd5adaeb33e41b5 | 2026-10-05T00:20:00Z |
| `OWNER-OPERATING-CONTRACT-v2.md` (AUTHORITATIVE, REQUIRED READING; supersedes v1 e22a3075… which stays unchanged) | f71cddd72981d362cbefa89f7eb6ce3cbeee8bff8f07d66e6fcfb0266e7192e0 | published 2026-10-05T00:34Z |
| `OWNER-QUESTIONS-REGISTER.md` reclassified for v2 (15 open: T1–T3, T5–T9, N1–N7) | 72163efbb6a094d291ab141cc19b07b9b2de247f7924f44b686a78c9266ce6ae | 2026-10-05T00:34Z |
| `OWNER-DECISIONS-CONSOLIDATED-v1.md` (owner direct; REQUIRED READING with v2) | d560e0ab61257700a98f659c4565c9f33122da8fb9d75484656db5382e266f1f | 2026-10-05T00:45Z |
| `PHASE3-RETRY-VALIDATION-v1.md` (inputs d8e50086… VALID 1–9; open: BUILDER v2 ACK, no-new-drift pre-check) | 4008e56b5b9dbdd49beae36dae2c221312e40ca0d025064ce994a1a5602b6f97 | 2026-10-05T00:45Z |
| `BUILDER-RETRY-PRECHECK-v1.md` (read-only; dashboard control/builder-retry-precheck-v1) | 7e618cc35f9228759965353f722d64e87de5b783d8fa2c28d251878ae9ed9215 | 2026-10-05T00:45Z |
| `OWNER-QUESTIONS-REGISTER.md` rebuilt (12 open: T1, T2, T6, T7, T8, N1–N7) | 7e1943c5fca8e55d182f938b37d4ea3ba7318186b2e8bbb69e428a13fdba6210 | 2026-10-05T00:45Z |
| `PHASE3-RETRY-SHORT-GOPACK-v1.md` (owner GO request; inputs d8e50086, validation 11/11, PRECHECK PASS) | 6496d63fdd96d1ad7c77fb42f204aa92b2346169ff421f2dc79f694b6a729d8a | issued 2026-10-05T01:00Z |
| `PHASE3-RETRY-VALIDATION-v1.md` updated 11/11 PASS | f26595721bc2230f3814c40e49a282ad68f3a37a216f69158d927ec908d931ac | 2026-10-05T01:00Z |
| `OWNER-QUESTIONS-REGISTER.md` (13 open: P1, T1, T2, T6, T7, T8, N1–N7) | 5a87f080176437ff13b2bb2265612590c09b93ee37ba87da2f820335955977d9 | 2026-10-05T01:00Z |
| `OWNER-DECISIONS-TRANSFER-LAUNCH-v1.md` (owner direct; conditional Phase 3 GO + lock grant W-PHASE3-2) | 5160391766a8e5a4b4faca54d69b77f16602ae5c54edb74e336ac85f1a0a0ce8 | 2026-10-05T01:05Z |
| `OWNER-QUESTIONS-REGISTER.md` (transfer launch 0 open; parked N1–N7) | 08590beccb73d903de73ab5ae1dbf119f39893ba31e0556b10dc670c252d35ad | 2026-10-05T01:05Z |
| `OWNER-OPERATING-CONTRACT-v3.md` (AUTHORITATIVE, REQUIRED READING; supersedes v2 f71cddd7… which stays unchanged) | 30c2266802b26f4ea8b81e69504502ea8b1dd36d102a3815c9242e3fe7ed6f13 | 2026-10-05T01:30Z |
| `PB-DELTA-DUAL-STATUS-v1.md` (requirements-level bounded delta for v3 §16 on 8fb22f70) | aa1b81a77f78a14b8242f95f56b05f6dd7756da8c91e21538cf887d85ddc0532 | 2026-10-05T01:30Z |
| `LANE-C-DUAL-STATUS-v1.md` (Lane C: report file:line delta first) | 31ae2f7b7634b874952f2a11725281be02d473ec68c2ded2e135779a0213fffd | 2026-10-05T01:30Z |
| `OWNER-QUESTIONS-REGISTER.md` (transfer launch 1 open: T10; parked N1–N7) | 499999a8ea7ad39bbe46f8659a4df9d1e6eca2dcf261b39cfe4c43cde17130ac | 2026-10-05T01:30Z |
| `OWNER-DECISION-T10-PERMIT-v1.md` (owner direct; REQUIRED READING with v3) | d9687a265d4157f32cb0b61788f9228d497177e1a3d38d471d83a84a5bbffc0f | 2026-10-05T01:39Z |
| `PB-DELTA-DUAL-STATUS-v1-A1.md` (addendum D10 to the bounded delta) | 0a300e7059be3ff44eb2c27eaf185bf587e8d97db1deb0788c3b1dc82ba75388 | 2026-10-05T01:39Z |
| `OWNER-QUESTIONS-REGISTER.md` (transfer launch 0 open; parked N1–N7) | fafce0c7805376c0dd086d0fbf9ecc8fae0943d45337893df16478bb3da14732 | 2026-10-05T01:39Z |
| `PHASE4-GATE-ADDENDUM-v1.md` (Phase 4 a6562049 REVIEWED; manual-rollback operator note; evidence-gap note) | 78d5b98e8f05d4a0d6997a56db2fe5b89151fb91bc58a164034cb85aa3a97e98 | 2026-10-05T01:52Z |
| `PB-SCOPE-1.0A-1.0B-v1.md` (DRAFT scope/dependency record; build stopped) | e1949e3ccb4db042dd5fe5e5c9382b392272f863ce10cb37db038223543855a0 | 2026-10-05T02:04Z |
| `LANE-C-PB-SCOPE-REPORT-v1.md` (Lane C: complete PB-DELTA-REPORT + items 1–6, then STOP) | 41b30446ce0afc3e7a8e85153197917fbe619c3e13a64a2987f2726521d3fc61 | 2026-10-05T02:04Z |
| `OWNER-DECISIONS-S1-S4-S5-v1.md` (owner direct) | 70e86dbfb40c299d20cc793a5629b67ebd63b45f6b23f2b64bb14c8b010d806e | 2026-10-05T02:22Z |
| `PB-RESCOPE-CROSS-SYSTEM-v1.md` (controller re-scope M1–M11, successors, migration, tests, estimate) | e6e94493a25f3666778fde72e500fe8a96f1ec757991455d6f1524a7b6e5ff43 | 2026-10-05T02:22Z |
| `LANE-C-RESCOPE-v1.md` (Lane C exact file list, no code) | 203f4acd297296fc7c89f097576c4e00cf719a4cce445ec633b5eb74dea0cfa0 | 2026-10-05T02:22Z |
| `PB-SCOPE-1.0A-1.0B-v1.md` marked SUPERSEDED (1.0A rejected) | 9e69d0d6beecb7e0982531716548aef58f127f868efd82f78707430f42e8c31e | 2026-10-05T02:22Z |
| `OWNER-QUESTIONS-REGISTER.md` (transfer launch 2 open: C1, C2; parked 7) | 72c7b39f9343af0143f16a0ef627c33bae39ddd9e8990b5831278cb99e66425b | 2026-10-05T02:22Z |
| `W-PHASE3-2-RESULT-v1.md` (STOP before first write; ledger NONE; #457 identical; lock closed) | 505965838a1ca17e688fd1bb6176ae67fa0bb5db076b4fa35930b767d344c55a | 2026-10-05T02:39Z |
| `OWNER-QUESTIONS-REGISTER.md` (transfer launch 3 open: P2, C1, C2) | 5551e749ec0f37a10357b0d155385e676c2b8674a69bc9661701465e1d59f740 | 2026-10-05T02:39Z |
| `PB-RESCOPE-CROSS-SYSTEM-v1-A1.md` (Lane C exact-file findings 3b4803c6; corrections; SEQ) | 04a8222dff7eaf20cc669e1588b9ba9a18f1660df51e6132337f4e8e7c38febc | 2026-10-05T02:40Z |
| `OWNER-DECISION-P2-W-PHASE3-3-v1.md` (owner direct; corrected backup condition; W-PHASE3-3 grant) | 0473ba4b0a0d421d8a2203022acd23beba8f021ee9a017e5cfc97959e5118b7a | 2026-10-05T02:53Z |
| `OWNER-QUESTIONS-REGISTER.md` (transfer launch 2 open: C1, C2) | 8a30acdc4514344ce28672f966fada56d66a94f42ed504016ef1b0181065ed1d | 2026-10-05T02:53Z |
| `W-PHASE3-3-RESULT-v1.md` (STOP before first write; R0 time-out on extra weekly re-checksum; ledger NONE; lock closed) | 6b6904b169f6dc355b921f00ec41fdc82eaa70a15136d42f80cb6d91d39304e1 | 2026-10-05T04:02Z |
| `OWNER-QUESTIONS-REGISTER.md` (transfer launch 3 open: P3, C1, C2) | ae5beb67f164e3cd0579d19625653cbe710590dbff405905a329323f100f4830 | 2026-10-05T04:02Z |
| `OWNER-AVAILABILITY-HOLD-v1.md` (owner direct; no Production mutation while away; prep only) | f5a682cdbcc242c8d2e3b15b1f1b516dcc199c264a57fa86d7c81878a243a997 | 2026-10-05T04:24Z |
| `OWNER-QUESTIONS-REGISTER.md` (P3 on hold; C1, C2 open) | ca87bc7da272f88bdc918cbd357dd963bd6b40c7aa4b908f3cbf5811b0ee2704 | 2026-10-05T04:24Z |
| `OVERNIGHT-PLAN-v1.md` (owner direct; overnight safe-progress plan) | 67b995a3678d25ea59fd3794d06725bc5a21aea3fad73de378be5261e030a2f2 | 2026-10-05T04:28Z |
| `PHASE4-SEQUENCING-v1.md` (deployment order record) | f8236d7a61988e5a4f4924ca89d0c811237d9b3f6de14938fd05b85f39bc4bbf | 2026-10-05T04:28Z |
| `OWNER-QUESTIONS-REGISTER.md` (owner correction: transfer launch 1 open = C1; P3 WAITING_OWNER_AVAILABILITY; C2 EVIDENCE_REQUIRED) | 7d61ad0222efcef910891833274a45eee80b4533a8d6071479a09eb42324df78 | 2026-10-05T04:30Z |
