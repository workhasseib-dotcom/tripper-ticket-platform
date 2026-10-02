# Intui carrier agreement → operational requirements (configuration, not code)

Source: Intui's public carrier agreement (EV-04). **Its text has not been captured in this environment**; every value
below is TO CAPTURE and is filled only from the agreement text with a citation (section/clause). Commercial policy is
kept out of connector code: it becomes operational configuration (`../partner-policy.schema.json`) read by
operations (acceptance queues, alerts, assignment deadlines) and finance (settlement).

| Area | Requirement (from the agreement) | Clause | Becomes |
|---|---|---|---|
| Acceptance obligations | TO CAPTURE | | `acceptance.deadline_minutes`, auto/manual acceptance policy |
| Decline conditions | TO CAPTURE | | `decline.allowed_reasons`, `decline.deadline_minutes` |
| Cancellation liability | TO CAPTURE | | `cancellation.liability_rules` → finance charge rules |
| Service failure liability | TO CAPTURE | | `service_failure.penalties` → incident handling |
| Driver assignment deadlines | TO CAPTURE | | `assignment.driver_details_deadline_hours` → operations alert |
| Service quality | TO CAPTURE | | `quality.requirements` (vehicle age, signage, waiting time) |
| Settlement / payment scheme | TO CAPTURE | | `settlement.model`, `settlement.payment_terms_days`, currency |
| Support | TO CAPTURE | | `support.contact_channels`, escalation |
| NPU / performance rules | TO CAPTURE | | `performance.rules` → operations dashboard thresholds |
