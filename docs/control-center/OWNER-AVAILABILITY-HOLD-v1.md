# OWNER-AVAILABILITY-HOLD-v1 — no Production mutation while the owner is away (immutable)

Authority: OWNER DIRECT — "OWNER AVAILABILITY UPDATE" (chat, received 2026-10-05T04:23Z). Production writes so far 0.
production_lock = NO_MUTATION_IN_PROGRESS (W-PHASE3-3 closed 04:02Z).

## Owner instruction (recorded as given)
- The owner will NOT be present during the proposed W-PHASE3-4 Production window.
- Do not start any Production mutation unless another human operator is explicitly confirmed for the full window.
- **Allowed while the owner is away:** local preparation · read-only checks · weekly checksum verification · evidence preparation.
- **Not allowed while the owner is away:** W0 · W2–W9 · maintenance activation · any Production mutation.
- If no alternate human operator is confirmed: prepare everything, STOP before the first write, release/avoid the Production
  lock, and wait for a new owner-approved slot.
- Do not weaken or reinterpret the human-operator requirement.

## Controller application (strict reading; no relaxation)
- **No W-PHASE3-4 grant now.** P3 has no owner-approved slot, so the production_lock stays NO_MUTATION_IN_PROGRESS with no
  holder and no authorized window. BUILDER requests no lock.
- A future window needs ALL of: (1) an owner-approved slot (P3 answered directly by the owner); (2) the human operator for that
  window named and explicitly confirmed for the full window (an alternate operator only if the owner names them or confirms
  them directly; a relayed claim is not enough); (3) every condition of the reviewed GO pack, including the 10-minute contact
  rule on a BLOCK. The controller does not infer any of these.
- **BUILDER may now (read-only / local only):** run the full weekly re-checksum of 20261004T184648Z read-only (stdout/evidence
  on the operator machine; no server file written); re-verify the newest daily set; prepare the W-PHASE3-4 R0 so that every
  step is time-bounded and the weekly check is cited, not re-run, inside the window; prepare evidence. No lock, no maintenance,
  no W0 stage, no write.
- Lanes B / C / F / E continue local / read-only work only. No Production writes anywhere.
