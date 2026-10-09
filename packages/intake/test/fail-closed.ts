// Fail-closed contract (owner decision 2026-10-03, DECISIONS.md "Fail-closed card detection" FC-1 … FC-10) as test
// predicates. Synthetic only.
import type { IntakeEnvelope } from '../src/index.js';
import { normalizeText, sanitize } from '../src/index.js';

const WITHHELD_MARKERS = ['[NUMBER WITHHELD]', '[LINE WITHHELD]'];

/**
 * A card in pasted input is handled fail-closed: redacted with the item quarantined (`PII_POLICY_VIOLATION`, a clean
 * card), or the input is not persisted for review (`SENSITIVE_NUMERIC_AMBIGUITY`, a possible card or a card that
 * cannot be separated cleanly from the rest of its lines).
 */
export const cardHandled = (e: IntakeEnvelope) =>
  e.quarantineReasons.some(
    (q) => q.reason === 'PII_POLICY_VIOLATION' || q.reason === 'SENSITIVE_REVIEW_REQUIRED',
  ) || e.rejection === 'SENSITIVE_NUMERIC_AMBIGUITY';

/**
 * Operational data is never silently lost (FC-5, FC-6): the text is kept unchanged, or every changed line is
 * explicitly withheld (`[NUMBER WITHHELD]` / `[LINE WITHHELD]`, flagged ambiguous — routed for review), or a card
 * redaction is flagged. Returns the outcome; `silent` is a violation.
 */
export function outcomeOf(text: string): 'KEPT' | 'WITHHELD' | 'REDACTED' | 'SILENT' {
  const input = normalizeText(text);
  const r = sanitize(input);
  if (r.text === input && !r.cardPresent && !r.ambiguousPresent) return 'KEPT';
  if (r.cardPresent) return 'REDACTED';
  if (!r.ambiguousPresent) return 'SILENT';
  // every line that changed carries a withheld marker or was emptied as part of a withheld multi-line number
  const before = input.split('\n');
  const after = r.text.split('\n');
  if (before.length !== after.length) return 'SILENT';
  for (let i = 0; i < after.length; i++) {
    const line = after[i] ?? '';
    if (line === before[i] || WITHHELD_MARKERS.some((m) => line.includes(m))) continue;
    // a line cut back to its prefix by a withheld multi-line number: a later line of the block carries the marker
    const rest = after.slice(i + 1).join('\n');
    if ((before[i] ?? '').startsWith(line.trimEnd()) && WITHHELD_MARKERS.some((m) => rest.includes(m)))
      continue;
    return 'SILENT';
  }
  return 'WITHHELD';
}
