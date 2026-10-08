# OWNER DIRECTIVE — W-RUNTIME POST-CHECK CONTROL (verbatim)

Recorded by the controller (Travel OS) from the controller chat, 2026-10-08 (~17:45Z).

---

W-RUNTIME POST-CHECK CONTROL

Proceed with the planned read-only infant-behavior verification helper.

Requirements:

- it must be read-only;
- it must create no booking/order/cart/session record;
- it must not mutate WordPress, WooCommerce or database state;
- it must evaluate the exact reviewed T1/Phase D behavior;
- it must prove:
  infant >= 1 → REQUEST_ONLY
  unknown infant count → REQUEST_ONLY
  zero infants → prior accepted behavior unchanged;
- it must be included in the same reviewed Phase D successor lineage;
- Codex must independently review the helper before W-RUNTIME.

Do not use a real Production test booking unless separately authorized by Owner.

No Production GO is granted.
