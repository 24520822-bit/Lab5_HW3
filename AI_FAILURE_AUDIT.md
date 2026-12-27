# AI Failure Audit

## Verifiable entry format

Record each observed AI failure using all of these fields:

- **ID:** Stable identifier.
- **Date/time (UTC):** When the failure was observed.
- **Input:** The exact prompt or action that triggered it (redact secrets).
- **Expected:** Verifiable expected behavior.
- **Observed:** Verifiable actual behavior.
- **Evidence:** Test, log, screenshot, or reproducible steps; do not claim evidence that was not captured.
- **Impact:** User or system consequence.
- **Resolution:** Fix, mitigation, or explicitly open follow-up.
- **Status:** `open`, `mitigated`, or `resolved`.

## Entries

No AI failures have been observed or independently verified for this implementation.
