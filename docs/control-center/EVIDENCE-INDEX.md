# Evidence index (pointers only)

| Topic | Pointer | Holder | Verified here? |
|---|---|---|---|
| Live indicator | claude.ai artifact N7LJatAD4ohJNrvubti27y, `status/current` (+ `status/current/events`) | dashboard DB | read v215 |
| Step15 Phase 1/2 | BUILDER deploy log: DEPLOY_RESULT=PASS 07:54:56Z; Phase 2 healthy samples to 08:25Z; runtime SHA b1111b55 | BUILDER machine | no (relayed) |
| Step15 Phase 3 design | phase3-control-plan/04-PHASE3-DESIGN-V5.md, REVIEW-RESULT-DESIGN-V5.md | BUILDER machine | no (relayed) |
| Inquiry R5H2-F2 | live code 9ccc25a9e41c457b0b525d969015b0675f2924f6; evidence commit 9742bf68 | Theme / inquiry repo | no (owner statement) |
| Theme R5 / remediation | commits f9a890d2 (R5-d), 88e3b6d3 (TR-B25 remediation); R5P-1 audit 144/144 | Theme Agent | no (relayed) |
| P14-J baseline | c5a69bd — see Preservation | owner attachment + ephemeral container | yes (bundle verified) |
| UOI-1 hold point | patch — see Preservation | owner attachment + ephemeral container | yes (patch verified) |

## Preservation (MCC-002 §10) — DURABILITY_RISK: delivered to owner as attachments only; no agent-written durable store

| Artifact | SHA-256 | Verification |
|---|---|---|
| `travel-os-p14j-baseline.bundle` (head p14j-baseline = c5a69bd971b6…) | e3455d1e42419b5ad8e262b94a84c9164ca6b9fed7bad192c9ed16da00ef56fc | cloned from bundle → HEAD c5a69bd; gitleaks clean |
| `uoi1-text-intake-hold.patch` (UOI-1 HOLD state, uncommitted, applies on c5a69bd) | b7de2b7216ace8af8d0f4be412dbede632bddbfd9e1c7bb3068e64f0f2cc6722 | applied to the bundle clone → candidate fingerprint ef6d949ca760… (= HOLD tree); gitleaks clean |
| `WP1-STEP15-PHASE3-PACKAGE-v1.md` (WP-1 execution package) | ba80c7bf3971dc863db60016f33bd544dd5f1ddd74c53d88a06e03bbcf190069 | issued to owner for BUILDER / Codex |
