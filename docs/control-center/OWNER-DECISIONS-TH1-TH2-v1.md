# OWNER-DECISIONS-TH1-TH2-v1 — Theme owner decisions (immutable)

| | |
|---|---|
| Authority | OWNER DIRECT — "OWNER THEME DECISIONS" (chat, received 2026-10-06, before 2026-10-06T00:01:40Z) |
| Closes | Register TH-1 and TH-2 (raised 2026-10-05T23:57Z, THEME-REVIEW-STATE-v1) — both **OWNER_DECIDED** |
| Production | No Production change. No Theme Production window granted. |

## TH-1 = APPROVED WITH PLATE PRIVACY (recorded as given)
Publication of the real Travel Hub Egypt Hiace fleet photograph and its authentic vehicle decal is approved. Before Production:
- obscure / anonymize the visible vehicle **number plates only**;
- do **not** alter the real vehicle decal;
- do **not** regenerate or redraw the logo;
- keep all other image content unchanged.

If this creates a new asset-only Theme candidate: Lane D builds the minimal asset-only successor; narrow EN/AR 1440/390 QA only;
Lane E short delta review; no full Theme regression unless code / layout changes.

## TH-2 = APPROVED HAJJ EXTERNAL-ONLY (recorded as given)
- Remove Hajj & Umrah from the main Travel Hub home search tabs.
- Retain the legacy Hajj page **only** as a **302** redirect to **https://hajj.umrah.travelhubegypt.com/**.
- Do **not** recreate Hajj / Umrah booking inside the main Travel Hub site.

## Controller notes (not owner text)
- Lane E's final review recorded the Hiace photo (c917d080…) as showing "legible plates", so TH-1 **requires an asset-only
  successor** to 768ee365. 768ee365 stays frozen as the reviewed record; it is **not the deploy candidate**.
- Successor acceptance (controller check, in addition to Lane E): changed pixels confined to the plate regions (pixel-diff mask);
  decal and logo regions byte/pixel-identical; same dimensions / format; no other file changed.
- TH-2 matches the 768ee365 tab removal as reviewed; the 302 and any menu-based link are outside the theme files and are verified
  read-only (THEME-G1) before the gate names them.
