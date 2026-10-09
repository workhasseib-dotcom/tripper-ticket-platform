# OWNER DECISION BRIEF — DREG-RB-1, BC3-C1, A6 / LC-4, A5 (v1)

Prepared by the controller, 2026-10-09T13:19Z, at the owner's request. Each item gives the decision, the options, a recommendation, the consequence and whether it blocks local work or only deployment. Every option is open: none is chosen or assumed. Facts come from the lane evidence cited; anything not verified is marked.

---

## 1. DREG-RB-1 — what happens if D-REG has to be rolled back on Production

**The situation.** D-REG adds the new registers: 6 new tables and 3 migration records. Rolling back means restoring the old code and keeping those tables and records. Then fleet, field-personnel and suppliers report "storage not current". Lane F's fixtures (67ef0d90) showed this and Lane E confirmed it from the code.

**While in that state, the system cannot record:**
- supplier requests, supplier costs and the supplier request reader;
- the three supplier contract links other modules use, and the supplier event handlers;
- **finance supplier settlements.**

Nothing is lost; these records are blocked until D-REG returns.

**What the evidence does and does not cover.**
- Customer booking is not in the blocked list (Lane E).
- Fleet and field-personnel show "not ready" in health but keep their write paths.
- **Not verified:** whether any dispatch screen reacts to that health flag.

**The rollback tool stops and hands over in this state.** The site stays in maintenance for at most about 2 h 09 min at defaults, possibly about 6 min less. It is shorter if the operator's session ends. After that the site serves again in the blocked state, with no decision taken.

**Options**
- **(a) Accept the blocked state** for the rollback window. Fix forward by re-deploying D-REG or a corrected successor. Nothing is written to the database.
- **(b) Correct the migration records directly on Production.** This is the only way to unblock supplier recording while staying rolled back. It cannot go through the normal migration code (Lane E). It changes migration history and needs reviewed SQL, a backup, a reverse step, a rehearsal and its own GO at the time.
- **(c) Roll D-REG back only as part of the full reverse order, after U3.** This narrows when it can happen. It does not remove the choice between (a) and (b) if D-REG's own code is the fault.

**Recommendation: (a) combined with (c), and do not pre-authorize (b).**
- Roll back D-REG only in the full reverse order.
- Accept that supplier and settlement recording pauses during the window; Ops note supplier costs outside the system and enter them after D-REG returns.
- Let the site come back in the blocked state after the bounded maintenance hold, instead of holding the public site down.
- (b) stays a separate, last-resort decision if a long rollback ever happens.

**Consequence.** If a D-REG rollback ever happens, there is a pause in supplier and settlement recording: no data loss, no public outage beyond about 2 h. The price is manual catch-up of supplier entries afterwards.

**Blocks local work?** **No.** Lane B's local rehearsal can run without it, and the rehearsal does not decide it. **Blocks deployment?** **Yes.** It must be decided before any D-REG Production window is scheduled (Lane E RT-5).

---

## 2. BC3-C1 — an upper limit on lap infants per booking

**The situation.** Lap infants take 0 seats (owner rule). After the M13 consumer successor (1653bc7f), no dispatch or capacity check limits how many lap infants a booking has. The only intake limits are:
- T1 total passengers ≤ 60;
- the transfer vehicle passenger check.

So a channel import, quote conversion or operator booking with, for example, 2 adults and 75 lap infants would be trusted and dispatched. Before, 61–99 were held, but only by accident (Lane E, booking-e-review-m13-consumer-bc3-20261009T045516Z). This touches INFANT-RESTRAINT-1, which stays OPEN.

**Options**
- **(a) No limit** (current behaviour).
- **(b) Lap infants ≤ adults**: one lap per adult. A booking over the limit is **held for Ops correction**, not rejected and not silently changed. The guest can still book Infant Seats, which take 1 seat each.
- **(c) A fixed cap** (a number you choose) instead of, or as well as, (b).

**Recommendation: (b).** It matches the physical reality of a lap infant and uses the existing hold-for-correction path. It invents no new number.

**Consequence of (b).**
- A small successor change to the consumer or intake check, with tests and review.
- Bookings with more lap infants than adults go to Ops instead of dispatch.
- Choosing (a) leaves implausible bookings dispatchable.

**Blocks local work?** **No.** S-T1 and the other local work do not depend on it. **Blocks deployment?** It should be decided before U3 / Public Booking ON. If (b) or (c) is chosen, the change has to be in the U3 package.

---

## 3. A6 / LC-4 — who may record a corrected infant count on a held old booking

**The situation.**
- Old bookings without a trustworthy infant count stay held until someone records the correct count. This is the audited, append-only `recordInfantCount`.
- **Today** that is allowed for administrator, system_admin, owner_management and operations (via job.supplement).
- **LC-4** proposes operations only. Then administrator, system_admin and owner_management lose it and nobody gains it.
- LC-4 also needs a new, separate permission action; it cannot reuse job.supplement without breaking other supplements.
- **Nobody on Production holds the operations role today** (OQ-12; SEC-1 saw administrator, owner_view and system_admin only).
- The COD rule "only Operations records collections" (OQ-9) does **not** extend to this. It is not assumed.

**Options**
- **(a) Keep today's set.** No code change. Admin-level users and operations can correct. Every correction is audited and append-only.
- **(b) LC-4, operations only.** Needs a new permission action (reviewed change) **and** operations users provisioned on Production, which is an authentication change you must approve separately. Until both exist, **nobody can release held bookings**.

**Recommendation: (a) for Wave 1, revisit LC-4 together with OQ-12 provisioning.** Lanes F and E earlier preferred operations-only for separation of duties. That is a valid aim, but today it would leave held bookings with no one able to release them.

**Consequence of (a).** Admin-level staff can correct counts, and the audit trail records who did it. Under (b), until operations users exist, held old bookings cannot be dispatched.

**Blocks local work?** **No.** **Blocks deployment?** Yes, in practice. It must be settled before U3 holds real bookings on Production. If (b), provisioning has to come first.

---

## 4. A5 — re-processing existing open jobs after the fix goes live

**The situation.**
- Jobs that already exist were projected before the new infant-evidence rules.
- Open jobs with a booking infant count of 0 and no evidence would keep their old readiness until something re-projects them. *(This is inferred from Lane F's A5 scope; the exact count on Production is unknown and has not been read.)*
- Lane F prepared the procedure (m13-a5-a6-20261009T033859Z):
  - a read-only pre-count with a list hash;
  - a maximum number fixed in your GO;
  - batches of at most 50, and abort on any mismatch;
  - it uses the existing LineJobProjector, which writes job facts only and **never bookings**;
  - booking, snapshot, status and Woo tables are checksummed before and after and must be equal.
- **No runner exists yet**; a reviewed WP-CLI runner with a dry-run mode is needed.
- Your 03:31Z direction authorized the procedure only.

**Options**
- **(a) Authorize building the runner locally now:** tests, a dry-run on the local copy, then Lane E review. Production re-processing remains a separate later GO.
- **(b) Do not re-process.** Ops handle such jobs by hand at dispatch.
- **(c) Decide later**, after U2p and U3 are frozen.

**Recommendation: (a).** It is local-only, write-free on Production, and means the tool is reviewed and ready when U2p and U3 go live. The Production run needs its own GO, a backup and a lock.

**Consequence of (a).** One more Lane F build and Lane E review, local only. Choosing (b) leaves open pre-change jobs on their old readiness, so Ops must check them by hand.

**Blocks local work?** **No.** Other local work proceeds either way. **Blocks deployment?** The Production re-run happens only after U2p and U3 are live, under a separate GO. Deciding before U3 deployment avoids a gap.

---

None of these answers is assumed. No Production write, deployment, activation, acceptance, pin promotion or Owner GO is authorized. Prepared for Travel OS execution.
