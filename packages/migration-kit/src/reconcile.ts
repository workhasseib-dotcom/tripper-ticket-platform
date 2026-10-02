import type { BatchResult, MappingConfig, SourceRecord } from './types.js';

export interface CurrencyLine {
  readonly currency: string; // as written in the source (or UNSPECIFIED)
  readonly sourceMinor: number;
  readonly importedMinor: number;
  readonly explainedMinor: number; // quarantined / rejected / conflict / unchanged records, each with a reason
  readonly unexplainedMinor: number;
}

export interface ReconciliationReport {
  readonly r1: { readonly read: number; readonly accountedFor: number; readonly pass: boolean };
  readonly perCurrency: readonly CurrencyLine[];
  readonly pass: boolean;
}

/**
 * Independent source-side totals (reconciliation-spec.md R1, R4): parsed from the raw records with a simple parser
 * that does not share code with the pipeline, grouped by the currency written in the source. Different currencies
 * are never added together.
 */
const ZERO_DECIMAL = new Set(['JPY']);

function sourceMinor(raw: string, currency: string, config: MappingConfig): number | null {
  let t = raw.trim();
  if (!t) return null;
  if (config.thousandsSeparator) t = t.split(config.thousandsSeparator).join('');
  if (config.decimalSeparator === ',') t = t.replace(',', '.');
  if (!/^-?\d+(\.\d+)?$/.test(t)) return null;
  return Math.round(Number(t) * (ZERO_DECIMAL.has(currency) ? 1 : 100));
}

export function reconcile(
  records: readonly SourceRecord[],
  result: BatchResult,
  config: MappingConfig,
): ReconciliationReport {
  const outcomes = result.outcomes;
  const accountedFor = records.filter((r) => outcomes[r.recordId] !== undefined).length;
  const r1 = {
    read: records.length,
    accountedFor,
    pass: accountedFor === records.length && records.length === result.read,
  };

  const importedByRecord = new Map<string, number>();
  for (const b of result.imported) {
    for (const leg of b.legs) {
      if (leg.price && leg.provenance.importBatchId === result.importBatchId) {
        importedByRecord.set(leg.provenance.sourceRecordId, leg.price.amountMinor);
      }
    }
  }
  const lines = new Map<string, { source: number; imported: number; explained: number }>();
  for (const r of records) {
    const cur =
      ((config.columns.currency ? r.fields[config.columns.currency] : '') ?? '').trim().toUpperCase() ||
      (config.fixedCurrency?.code ?? 'UNSPECIFIED');
    const amount = config.columns.amount
      ? sourceMinor(r.fields[config.columns.amount] ?? '', cur, config)
      : null;
    if (amount === null) continue;
    const line = lines.get(cur) ?? { source: 0, imported: 0, explained: 0 };
    line.source += amount;
    const outcome = outcomes[r.recordId];
    if (outcome === 'imported') line.imported += importedByRecord.get(r.recordId) ?? 0;
    else if (outcome !== undefined) line.explained += amount;
    lines.set(cur, line);
  }
  const perCurrency = [...lines.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, l]) => ({
      currency,
      sourceMinor: l.source,
      importedMinor: l.imported,
      explainedMinor: l.explained,
      unexplainedMinor: l.source - l.imported - l.explained,
    }));
  return { r1, perCurrency, pass: r1.pass && perCurrency.every((l) => l.unexplainedMinor === 0) };
}
