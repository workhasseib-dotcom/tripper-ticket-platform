# THEME-REVIEW-STATE-v1 — Theme final = REVIEWED; Production gate prerequisites (no Production action)

| | |
|---|---|
| Authority | OWNER — "THEME FINAL REVIEW — CONTROL CENTER INGEST" (chat, received 2026-10-05, before 2026-10-05T23:57:14Z) |
| Source | Lane E event theme-e-review-final-20261005T235107Z — THEME_FINAL_REVIEW_RESULT = **REVIEW_GO**; report REVIEW-RESULT-THEME-FINAL-768ee365.md sha256 7ce5d3aaa486d3ce17471ad5d19a4793a8e60cd80d7f6bd60e3918b1cc6195fa |
| Official state | **THEME = REVIEWED** · candidate frozen · **NOT PRODUCTION_READY** · do not deploy |
| Production | writes 0; no window; no lock |

## Frozen candidate
| Item | Value | Verified against |
|---|---|---|
| Commit | **768ee3658e88affed95bc193a50132cf7847a4e4** | Lane E event |
| Tree | 744c09eb6fb6e2b10bc9b09deb04746e212dd392 | Lane E event (744c09eb) |
| Theme subtree | 8802184b640c28c0616ce6f87a22c06168daa0b8 | Lane E event (8802184b) |
| Hiace asset sha256 | c917d0807fc79e7f5fad6738f78e73180438593aea16bd5a5cc6f83aca6f26b3 | Lane E event (c917d080) |
| Evidence commit | f0d2729b | owner message only (not named in the Lane E event) |
| Lineage | base claude/theme-reskin-v1 @ 88e3b6d3 (LANE-D-BASE-FINAL) → theme/final-v1 → 523ba962 (REVIEW_GO_CONDITIONAL 22:08:45Z: Hiace photo condition) → asset-only delta 768ee365 | Lane E events |

Review: blocking 0, medium 0; final delta asset-only (no code / CSS / JS change); narrow EN/AR 1440/390 evidence verified; the
removed old transfer images are gone and unreachable; official logo files unchanged.

## Open Theme owner decisions — carried to the Theme Production gate (not inferred)
| # | Decision needed | Note |
|---|---|---|
| TH-1 | Approval to publish the **real Hiace fleet photo** (asset c917d080…), including the treatment of the visible number plates (and the physical decal) | Lane E: "real fleet photo (physical decal, legible plates)". If not approved as is, the asset changes → a new candidate and a new narrow review. |
| TH-2 | Hajj & Umrah final scope: (a) remove Hajj/Umrah from the home search tabs, and (b) keep the legacy Hajj page as a **302** redirect to the dedicated external Hajj/Umrah site | If the answer differs from what 768ee365 implements, a new candidate is needed. The 302 is not a theme file; see P5. |

Counted apart from the Transfer launch counter: **OPEN THEME OWNER QUESTIONS = 2.**

## Theme Production gate — prerequisites (prepare only; each a STOP)
| # | Prerequisite | Owner of the step |
|---|---|---|
| P1 | TH-1 and TH-2 answered by the owner, recorded | owner |
| P2 | Sequencing: LANE-D-THEME-FINAL-v3 says Theme Production comes in its own window **after the Transfer/Core gates**, unless the owner explicitly approves otherwise. Single writer: never overlaps a Transfer window | owner gate + controller |
| P3 | Theme deploy pack (read-only prep, then Lane E review): the exact changed-file list = theme directory only; live theme backup + restore (rollback) procedure; cache / opcache handling; post-install narrow render check EN/AR 1440/390 on the reviewed pages; logo files byte-identical; the 2 removed images absent | Lane D (pack) → Lane E |
| P4 | Manifest interaction: a theme deploy changes the live wp-content files. Verify read-only whether the Step15 PG-1 manifest covers the theme directory. If it does, the theme window must re-baseline it (or declare a delta) so the next Transfer window (W-RUNTIME) does not stop on unexplained drift | Lane D + Lane B / BUILDER (read-only) |
| P5 | Hajj items outside the theme files: (a) the header/footer external link, if it can only be set through a WordPress menu (a database change), is a deploy-time step (LANE-D-THEME-FINAL-v3 §4); (b) the legacy Hajj page 302 — verify read-only whether it already exists live and how it is implemented. Creating or changing it is a non-theme Production change that needs its own explicit scope in the gate | Lane D (read-only verify) |
| P6 | Window requirements: fresh backup (current key; restore-proven), named operator present for the full window, own owner gate, controller lock, #457 **v2** read-only before and after (component compare if the aggregate differs), Transfer Booking state unchanged, T2 unchanged | owner + controller + BUILDER |

## Next Theme gate
**THEME-G1 — Theme deploy pack (read-only):** Lane D prepares P3 + P4 + P5 against frozen 768ee365 (no candidate change) →
Lane E reviews the pack. In parallel the owner answers TH-1 / TH-2 at any time. Then **W-THEME** (Theme Production window) with its
own owner gate after the Transfer/Core gates per P2. Not dispatched: owner instruction was "prepare prerequisites only".
