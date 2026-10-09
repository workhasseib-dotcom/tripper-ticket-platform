/**
 * Reconciliation strategies (P14-J J.6). The gateway selects a strategy from the partner's capabilities (and from
 * reports the agreement provides). A strategy is SAFE only if it can enumerate the partner's complete set of
 * bookings for a window — it then finds bookings missing on either side. A connector cannot pass production
 * readiness without a SAFE strategy.
 */
import type { Capability, CapabilityMap } from './capabilities.js';

export type ReconciliationStrategy =
  | 'ORDER_LIST'
  | 'EVENT_LEDGER'
  | 'WEBHOOK_LEDGER'
  | 'POLLING'
  | 'PARTNER_REPORT'
  | 'SETTLEMENT_EXPORT'
  | 'HISTORICAL_EXPORT';

/** Reports the partner delivers outside the API (declared per connection from the agreement, with evidence). */
export type OfflineReconciliationSource = 'PARTNER_REPORT' | 'SETTLEMENT_EXPORT';

interface StrategyRule {
  readonly strategy: ReconciliationStrategy;
  readonly requires: readonly Capability[];
  /** COMPLETE: enumerates every booking in a window. Others are supplementary checks only. */
  readonly coverage: 'COMPLETE' | 'SETTLED_ONLY' | 'DELIVERED_ONLY';
}

/** In order of preference. */
export const STRATEGY_RULES: readonly StrategyRule[] = [
  { strategy: 'ORDER_LIST', requires: ['ORDER_LIST'], coverage: 'COMPLETE' },
  { strategy: 'EVENT_LEDGER', requires: ['BOOKING_PULL'], coverage: 'COMPLETE' },
  { strategy: 'POLLING', requires: ['POLLING'], coverage: 'COMPLETE' },
  { strategy: 'HISTORICAL_EXPORT', requires: ['HISTORICAL_EXPORT'], coverage: 'COMPLETE' },
  { strategy: 'PARTNER_REPORT', requires: ['RECONCILIATION_EXPORT'], coverage: 'COMPLETE' },
  { strategy: 'SETTLEMENT_EXPORT', requires: [], coverage: 'SETTLED_ONLY' },
  // Our own ledger of received webhooks proves only what was delivered; it cannot reveal a missed delivery.
  { strategy: 'WEBHOOK_LEDGER', requires: ['WEBHOOKS'], coverage: 'DELIVERED_ONLY' },
];

export interface StrategySelection {
  readonly available: readonly ReconciliationStrategy[];
  readonly safe: ReconciliationStrategy | null;
}

export function selectReconciliation(
  caps: CapabilityMap,
  offline: readonly OfflineReconciliationSource[],
): StrategySelection {
  const available = STRATEGY_RULES.filter((r) => {
    if (r.strategy === 'PARTNER_REPORT' && offline.includes('PARTNER_REPORT')) return true;
    if (r.strategy === 'SETTLEMENT_EXPORT') return offline.includes('SETTLEMENT_EXPORT');
    return r.requires.every((c) => caps[c] === 'SUPPORTED');
  });
  return {
    available: available.map((r) => r.strategy),
    safe: available.find((r) => r.coverage === 'COMPLETE')?.strategy ?? null,
  };
}
