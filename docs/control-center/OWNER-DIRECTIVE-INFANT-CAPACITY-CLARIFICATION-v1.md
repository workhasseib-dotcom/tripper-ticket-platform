# OWNER DIRECTIVE — INFANT CAPACITY CLARIFICATION (verbatim)

- Received in THIS controller chat at 2026-10-08T~19:03Z.
- Authorizes NO Production write, deployment or Owner GO.

```
OWNER DIRECTIVE — INFANT CAPACITY CLARIFICATION
A lap infant consumes zero seating positions in every vehicle category, including Sedan, Comfort, Minivan, Minibus and Coach.
Remove the quarter-passenger infant calculation from Sedan and Comfort. Do not apply any fractional passenger weight or other capacity surcharge for lap infants.
Adults and children continue to consume seating positions under the approved capacity model. A dedicated infant seat consumes one seating position. Preserve the existing vehicle-category limits and Red Sea zone rules.
Continue the authorized T1-CAP-INF, G4 and M13 successor work using this clarified rule:

* Require an explicit valid infant count. Start the field empty; never silently convert missing input to zero.
* Invalid or missing input requires correction and cannot create an automatically confirmed booking.
* Prove this across T1, LineComposer, QuoteLineBookingAdapter, public preview, checkout and Ops projection.
* A valid infant count alone must not trigger the superseded blanket infant hold. Preserve separately applicable safety requirements.
* Unknown counts cannot enable readiness, dispatch or completion through issue resolution or other bypasses.

The driver collects payment. Prepare the audited workflow for Ops to record that collection; review the required permissions separately.
Preserve historical candidates. Implement corrections in new successors: WRITE → TEST → FREEZE → INDEPENDENT REVIEW. Run the required integrated M13 checks on MariaDB 11.4.13, under an explicit single-server slot grant.
Return the exact candidate identities, review verdicts, remaining launch blockers, next executable gate and an evidence-based launch estimate.
No Production write, deployment or Owner GO is authorized by this directive.
Prepared for Travel OS execution.
```

## Controller dispatch (run_once 19:07:00Z; tool evidence = trigger ids)

- **Lane C — trig_01Krnxc8N8pCBKdwTAiWUqzf:**
  - remove the 0.25 weighted guard (TIV row 28 change AUTHORIZED);
  - fix the casts at LineComposer.php:101, QuoteLineBookingAdapter.php:72 and the T1 Inquiry party write;
  - end-to-end proof through the Ops projection;
  - freeze once.
- **Lane F — trig_018TK8AMWSQFrTCut4FewQfG:**
  - M13-M1 = option B: trust the booking count; casts fixed at source; option C is a follow-up;
  - the directive relayed verbatim;
  - BLOCKER 1 (the lane's local safety check wants owner confirmation in the Lane F chat) is put to the owner. The controller does not type it.
- **Lane V — trig_012hUoikqduiz8Evt1oz9Vp9:** remove G4's own infant interim (NO_AUTO_PRICE); no fractional weight; freeze after T1-CAP-INF.
- **Lane E — trig_01RhkyzWLhSFtyb7JLe4kgFb:** review the COD proposal 051c6c30 with two SEPARATE verdicts, workflow and permission.
- **Lane B — trig_01QLfbrzVkmqBZS3mws4MDTQ:** probe cases for 0 seats per lap infant in all categories.
