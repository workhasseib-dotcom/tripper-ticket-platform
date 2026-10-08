# OWNER QUESTIONS — BATCH LIVE-2 (2026-10-08 ~00:41Z)

These are batched under the owner question policy: business, commercial, legal-compliance, Production, irreversible data or architecture
only. Each question includes a recommendation. Authority: TRAVEL-HUB-COMPLETION-BOARD-v3.md (authoritative). Answering does not
authorize any Production write. Every window still needs its own GO plus the controller lock.

1. **INFANT-RESTRAINT-1** (M23, Wave-1 gate). This question is already open. Read the packet INFANT-RESTRAINT-DECISION-PACKET-v1.md;
   no legal claim in it is VERIFIED.
   - A: lap + disclosure.
   - B (recommended): Infant Seat mandatory for infants in Sedan / Comfort / Minivan; Minibus / Coach infant bookings stay
     REQUEST_ONLY until a fleet belt audit.
   - C: every infant booking is REQUEST_ONLY.
   - D: seats mandatory everywhere.
   - All options include a front-seat guard (no infant and no child aged ≤ 7 in the front).
2. **FORM-W1** (M08). Which public booking form is used for Wave 1?
   - A: the T1 shortcode form. It is already in the reviewed lineage, so it adds no G4 work to the Wave-1 path. Its UX is basic.
   - B: G4. This adds a 10-item successor, a review and SHADOW to the critical path.
   - C (recommended): launch Wave 1 on the T1 form, and keep the G4 successor running in parallel. G4 replaces the T1 form only after
     it passes review and SHADOW. Condition: the owner visually accepts the T1 form before it is used publicly.
3. **PAY-W1** (M11). Is Wave 1 COD-only, with no online gateway and no refunds flow?
   - A (recommended): yes. The gateway and refunds move to P1.
   - B: a gateway is required. This adds a new module to the Wave-1 path.
4. **SEATS-W1** (M03 / M04). Are typed child seats sold online in Wave 1?
   - A (recommended): yes, subject to the Lane E review of e5deb884, the typed driver projection (M04) and INFANT-RESTRAINT-1.
     Fallback: if M04 is not ready at preflight, seats are taken as REQUEST_ONLY.
   - B: no. Seat requests are REQUEST_ONLY in Wave 1.
5. **ROUTES-W1** (M07). Which routes are auto-bookable in Wave 1?
   - A (recommended): only routes where both ends are mapped and no permit is required, under the reviewed fail-closed rule.
     Everything else is REQUEST_ONLY. Current coverage is regions 75–78 plus Cairo.
   - B: the owner names a narrower list.
6. **DRIVER-W1** (M16). How are drivers dispatched in Wave 1?
   - A (recommended): Ops dispatches by manual WhatsApp, recorded on the Ops action surface (M13). The driver projection screen and
     driver accounts move to P1.
   - B: a printable driver sheet is required at launch, which brings the DriverSheetProjection into the lineage.
7. **EMAIL-W1** (M18, D-03). How are customer confirmation and Ops notice emails sent?
   - A (recommended): accept the WooCommerce default emails for Wave 1, only if a TEST-DO-NOT-CONTACT order proves inbox delivery to two
     controlled test mailboxes and SPF / DKIM pass. If not, B.
   - B: a transactional SMTP provider. The owner chooses the provider and stores the credentials in Production only, never in Git.
8. **B2-INPUTS** (M06). The owner must supply these data values; there is no verified evidence for them in the workspace.
   - (a) The Comfort vehicle title and slug.
   - (b) The Comfort physical seat headcount, used for _thte_pax_capacity. The weighted 3.50 / 2.50 limit is enforced separately.
   - (c) Confirmation that the physical Minibus and Coach fleet carries 16 and 40 bags.
   - Recommendation: answer (a)–(c) so that B2 is built as a G3 successor and lands inside the W-RATES window.
9. **REGISTERS-W1** (M14). The owner must supply the driver, vehicle and supplier records for Wave 1, and say who gets an Ops account.
   - The data is entered directly in the admin. It is never committed to Git or written to the dashboard.
   - Recommendation: Ops-only accounts for Wave 1; driver accounts move to P1, following DRIVER-W1 A.
10. **WHATSAPP-W1** (M19). The owner must supply the Ops WhatsApp number to show on every public surface.
    - The number is a business contact, not customer PII. It is placed by a writer lane in the configuration, not hard-coded.
11. **F03-2FA** (M25). Which admin 2FA method is used?
    - B + D (recommended): the "Two Factor" plugin with a reviewed role-enforcement mu-plugin, plus cPanel account 2FA. This follows a
      local compatibility rehearsal with the /team/ login route.
    - The window is W-SEC1-2FA-1 (~30–45 min). The owner must be present for TOTP enrollment and the offline backup codes.
    - The alternative is C ("WP 2FA").

These are not owner questions; the controller handles them.
- The F14 desk-only vulnerability lookup is read-only research and is dispatched to a lane.
- F04 / F11 are bundled into W-SEC1-CONFIG-1. That bundling is decided with the window GO.
- The Production state refresh (T2 ON) is read-only evidence.
