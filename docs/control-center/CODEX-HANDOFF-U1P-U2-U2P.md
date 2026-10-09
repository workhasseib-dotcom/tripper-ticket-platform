# CODEX HANDOFF — U1' 31fcbff0, U2' (S2 + S-TB) 231eab0b, U2p 6c021d4f

Prepared by the controller at 2026-10-09T15:25Z, for the owner to pass to Codex. These are the same frozen candidates Lane E is reviewing independently (order trig_01MeLLRcCcpphBXHp6PHaXye). Each freeze event lists "Codex: reviewed S2 / provider / S-TB and M13 integration" as a carried open item. A review approval is NOT acceptance, and the pins stay PENDING.

All three are local only: no push, tag or merge. The evidence lives on the lanes' machines. The paths and hashes below are copied from the lanes' own events (CONTROLLER_RECEIVED); the controller has not re-hashed them.

---

## 1. U1' — Phase D successor carrying S-T1 (Lane B)

- **SHA:** `31fcbff0ab2f232203ae28cfff1a2d42458de206`.
- **Tree:** `a40ce735aa3cea074785c9167114630a79c917d8`.
- **Branch:** `step15/u1p`, a new worktree `backend-core/u1p`.
- **Base:** `51f33b5c` (immutable). Lineage: 51f33b5c → 05c93b1b → a839d10a → 31fcbff0.
- **Range:** 51f33b5c..31fcbff0, 12 files, +837 / -54. Patch sha256 `bf242aaed35623e2939479c8654212b709aa9493bb1c6568b9e4af3666b27659`.
- **Evidence:** `D:/travelhub-production-gates/u1p/`.
  - SHA256SUMS: `5b39b051f5d8f8681a7d45189b4465e540d65b9bf35424da80d3624fdb4dad03` (228 entries).
  - Record `00-U1P-FROZEN.md`: `943ba3c027968ffb9fdb7e46ae00e0b45b22b279e37825af8e5f259d3dfcc9d6`.
- **Event:** u1p-frozen-20261009T150854Z.

**What to attack**
1. **Payload.** Exactly ONE row differs from 51f33b5c: TransferIntakeValidation 4ebd9f6d → bd2533ad. The handler c58606b1, T1Decision ab86d123 and the other 28 rows should be byte-identical, and every candidate ref should name 41591feb.
2. **The named consequential change** (the probe successor, doc 21 s1.1). BASELINE status must be byte-identical to the 10ee79e2 baseline, and the request must be equal apart from `infants` === 0. Is this the narrowest correct relaxation, or does it hide a different request change?
3. **Allowlist.** `u1p-allowlist.txt` (sha256 8147394191602c41f2f6077abd73214596cd48ca7d3755a30252c545d23360ec) has 30 rows: 22 ABSENT and 8 PRE. Check them against the live record 4def31b7.
4. **The lineage rule.** stage-wruntime accepts S-T1-SHA256SUMS only if the lineage is ONE commit on T1-CAP-INF that changes exactly those 10 paths. Can it be satisfied by a different commit?
5. **The reset merge attempt.** Lane B's first merge attempt pulled in 427 product files and was reset before any commit was kept (recorded in doc 23). Confirm the branch carries no residue.
6. **Carried conditions:**
   - ST1-4 / C-17 is the deploy gate of the U1' window;
   - PD-C5-1, the full tooling suite at the final SHA, is still open;
   - R-U1, the rollback rehearsal of the 30-row successor, is still open.

---

## 2. U2' = ENTRY-ZERO-S2 + S-TB (Lane C)

- **SHA:** `231eab0b4dfd8ee08ade720301ef0ba8df5c4c5c`.
- **Tree:** `9995ace218318670efb90991e608b5e891ba19a6`.
- **Branch:** `transfer/entry-zero-s2`. The verification worktree, detached at 231eab0b, is `D:/travelhub-platform-worktrees/transfer-entry-zero-s2-at-stb`.
- **Ranges:**

| range | content | files |
|---|---|---|
| 5fa494bb..dd0c6ab5 | merge of S-T1 41591feb (disjoint paths) | 10 (+275 / -13) |
| dd0c6ab5..ba0f1da0 | S2 | 13 (+854 / -18) |
| ba0f1da0..231eab0b | S-TB | 9 (+323 / -5) |
| 5fa494bb..231eab0b | U2' overall | 29 (+1451 / -35) |

- **Evidence:** `D:/travelhub-production-gates/entry-zero-s2/evidence-231eab0b/`, OUTPUT-SHA256SUMS `684c992878ea1b86af032eba5ef5e4e1ff869af0c13b210f970ffab1b1e6026e`.
- **Freeze record:** `00-S-TB-U2-FROZEN.md`, `05fd11d8cdd6013035ed8e4b58481559ba8a001c8a192d796592c736f82c3817`.
- **Event:** s-tb-frozen-20261009T151321Z.

**What to attack**
1. **The merge commit dd0c6ab5.** Does it carry S-T1 41591feb byte-exact, and nothing else?
2. **T1SealBinding 3.1–3.7** (shared with U2p): one snapshot, this order, quantity 1, a `thti_` key, exactly one sealed T1 line, a canonical type-strict seal == engine_args, and exactly one LIVE holder.
   - Can a duplicated, re-used or amended order bind a seal it does not own?
   - S2-2 semantics: refunded, completed and on-hold stay live holders; the line's own order, once released, becomes UNBOUND.
3. **Deferred evidence.** A keyless request carrying the T1 status block is written as `infants` null + `T1_SEAL_REQUIRED`.
   - Is 0 composed ONLY on AUTHENTICATED?
   - Does any reader cast the deferred null to 0? (S2-1 readers inventory.)
   - Is the stored evidence never rewritten?
4. **S2-5.** A refusal keeps the Woo order. Confirm no payment or order state is lost or changed.
5. **RB-2.** The read-only DeferredLineExport plus `bin/s2-deferred-lines.php`, and the rollback precondition (refused while the list is non-empty; OWNER_ON_HOLD_APPROVED only with a named approval). Confirm that it never changes an order.
6. **S-TB.**
   - `_input_infants_key` must be set only from the caller's RAW fact (`array_key_exists('infants', raw params)`).
   - Re-quotes (BookPath PRICE_CHANGED, TransferPriceSourceResolver) must propagate the SOURCE flag `=== true`.
   - H2: book-path evidence only when the cart args equal the persisted engine args.
   - STB-F1 pins the 3 QuoteService callers and the 11 other `->quote(` calls. Is any caller missed?

---

## 3. U2p — infant-count evidence providers (Lane C)

- **SHA:** `6c021d4f8d438746cbdeadbb6f2faa98e79c759e`.
- **Tree:** `1fbd75074ade5520371d139b32ac41afa27e9a5e`.
- **Range:** 231eab0b..6c021d4f. ONE commit, 9 files (+744 / -2). It touches none of the 7 ENTRY-ZERO rows and no T1 row (P-4).
- **Evidence:** `D:/travelhub-production-gates/entry-zero-s2/evidence-6c021d4f/`, OUTPUT-SHA256SUMS `cc09616418b91810ed2b2f4fbc2e0fe0e1d07d10b95aabaf387baffc2d14f3c6`.
- **Freeze record:** `00-U2-U2P-FROZEN.md`, `e9c4f958df2a7c520c3578a9bb4c88d0f6bcca9ba2a7c500397d2e36f479d954`.
- **Event:** u2-u2p-frozen-20261009T151321Z.
- Written fresh. f796f8ad stays PREPARED_UNFROZEN and was not reused.

**What to attack**
1. **P-2, read-only.** Either provider performs no write, save, meta, option or status change and fires no action. Any reader exception gives a whole null.
2. **P-1, book path.** Only a TOP-LEVEL `_input_infants_key === true` on a book-path line counts. A flag inside engine_args, on another path, or not exactly true gives a whole null.
3. **Binding.**
   - C-04 (a) / BC-1: the item belongs to the summary order on EVERY Woo path.
   - 3.8: the line, the booking and the ref all match.
   - 3.9: the original count == the stored party count, for ANY count.
   - Channel: the RAW payload, with the ref == import_id and the stored header.
   - Quote: the id and version == the origin and the header.
4. **Integration with the FROZEN M13 consumer 1653bc7f.** Lane C ran 40 shapes with 0 mismatches. Do the HELD / KNOWN outcomes match the owner infant rule? (A missing count is never 0; preview == final.)
5. **Plugin.php is shared with U2'**, with ONE target hash. Confirm that a U2' window and a U2p window cannot deploy different Plugin.php bytes.
6. **OI-P4 (owner policy, OPEN).** A count >= 1 that differs from the original gives a whole null, which is indistinguishable from "unbound" or "unreadable", and M13 does not consult the provider for counts >= 1. Report factually whether owner options (b) audit flag and (c) hold + audited correction can be built in the consumer without changing this provider. Do NOT recommend an option.

---

No Production write, deployment, activation, acceptance, pin promotion or Owner GO is authorized. Prepared for Travel OS execution.
