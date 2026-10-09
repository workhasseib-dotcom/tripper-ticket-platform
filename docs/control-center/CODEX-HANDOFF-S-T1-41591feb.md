# CODEX HANDOFF — S-T1 (T1-CAP-INF successor) — FROZEN 41591feb

Prepared by the controller, 2026-10-09T13:30Z, for the owner to pass to Codex. It is the same package Lane E reviews independently (order trig_01Rhj1PWyPZe1hSS5WmZNYJu). A review approval is NOT acceptance.

## Candidate

- **SHA:** `41591febafe36b623c6272dc9354d1ddc0845b35`
- **Tree:** `c4bab5fcb36c12320256efe94f78e262e049c0c2`
- **Branch / worktree:** `transfer/t1-st1` (Lane C's machine: D:/travelhub-platform-worktrees/transfer-t1-st1). Local only: no push, no tag, no merge.
- **Base / range:** `57c340f8546ad0e83f248e0e304dbeed5f24c5a8` (T1-CAP-INF, frozen, unmodified) .. `41591feb`. One commit.

## Evidence (Lane C's machine)

| Item | Path | sha256 |
|---|---|---|
| Output SUMS (56 entries) | D:/travelhub-production-gates/t1-st1/evidence-41591feb/OUTPUT-SHA256SUMS | 1ff7cb378c1e2f78f1c9b165c376ef9e150a56210e88d92e57862712d04bd783 |
| Freeze record | D:/travelhub-production-gates/t1-st1/00-T1-ST1-FROZEN.md | c8437491a8d2c15e8332218701424cd388aca05ed98c1eb8453983d9be0c19da |
| Price-neutrality supplement | D:/travelhub-production-gates/t1-st1/supplement-price-neutrality.txt | 9732d21f210841eceab3d23123aec9367ce48e77c786e93a796b7780e1a3e620 |
| Packet addendum (spec + plan) | D:/travelhub-production-gates/entry-zero/boundary/packet/PACKET-SECTION-ENTRY-ZERO-PROVIDER-ADDENDUM.md | 8508a71818627b318f17b7e71da3e55414a44fd221c60e323db5528d3727c732 |

**Dashboard events** (status/current/events), each with full detail:
- t1-st1-frozen-20261009T131041Z
- t1-st1-price-neutrality-supplement-20261009T132747Z
- lane-c-sequencing-ack-20261009T132747Z
- packet-section-entry-zero-provider-addendum-20261009T125516Z

## Product change — `TransferIntakeValidation.php` only (blob 4ebd9f6d → bd2533ad)

- **:39-41:** a missing, empty, whitespace, boolean, non-scalar or malformed `infants` is now `null`, which gives INVALID_PASSENGER_COUNT for EVERY caller of validate(). Before, a missing or empty value became 0.
- **:105-107:** the seal condition goes from `> 0` to `>= 0`, so an explicit 0 is sealed.
- **Unchanged (byte-identical):**
  - the T1 handler `zz-travelhub-transfer-intake-t1.php` (c58606b1);
  - `T1Decision.php` (ab86d123);
  - classify, capacity, luggage and positions.

**Authority:**
- Owner A1 (~03:31Z).
- The owner's clarification (~13:00Z): S-T1 includes BOTH line 40 and lines 104–105. The earlier gate wording named only :104-105.

## Lane C results (to reproduce)

- Mutants 9/9 + 24/24.
- Backcompat 10/10 against OLD-TIV 4ebd9f6d, OLD-E2-PRE dd9bd403 and OLD-E2-EZ ff51f185.
- Regression 13967/13967.
- gitleaks clean.
- Allowlist: 3 rows (TIV CHANGED; handler and T1Decision UNCHANGED); PRE = live record 4def31b7.
- Price neutrality: the engine reads no `infants` key (RouteRequest::from_array).

## What to attack

1. **The line-40 change.** Can any legitimate validate() caller now fail because it omits `infants`? Check:
   - T1Decision::decide (the public preview);
   - the G4 / public-transfer lineage 775615df;
   - any channel or quote path.

   Lane V's OI-G4 says the UI sends the count. The declared impact is that three test fixtures now send '0'.
2. **Does any path still seal a trusted 0 from a missing value** (owner proof 2)? And does an explicit 0 now always seal (owner proof 1)?
3. **Test changes:** are they re-pins or loosening? Check t1-capacity :144/:145, t1-cap-inf section 5 (28 checks) and the tiv-st1-hunk identity pins.
4. **Booleans and edge strings** are now refused: "01", "+0", " 0", "1.5", "-1". Confirm none is a legitimate input elsewhere.
5. **Replay** keeps the first seal; final == preview for explicit 0, lap 2 and seated 1.
6. **Capacity:** lap infants 1–3 do not change capacity in any category; an Infant Seat takes 1 position.

## Open items (not part of this verdict)

- **ST1-3:** runtime proof that the engine total equals the sealed total. This is an e2e under a separate exclusive grant (45fda029 harness successor, not built).
- **ST1-4:** a C-17 cache purge is a deploy gate of the S-T1 window.
- **Local gap:** MariaDB 10.4.32 locally vs Production 11.4.13; no DB was used.

No Production write, deployment, activation, acceptance, pin promotion or Owner GO is authorized. Prepared for Travel OS execution.
