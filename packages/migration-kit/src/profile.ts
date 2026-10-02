import { parse } from 'csv-parse/sync';

/**
 * PII-free stage-1 profiler for one CSV export (stage1-request-S01.md). Prints structure only: headers, row
 * counts, empty ratios and date ranges. Distinct values are printed **only** for code-like columns (status,
 * currency, channel, type, method …) with few short values, and never for columns whose header suggests personal
 * data. The owner reads the output before sending it.
 */
export interface ColumnProfile {
  readonly header: string;
  readonly nonEmpty: number;
  readonly emptyRatio: number;
  readonly dateRange: { readonly min: string; readonly max: string } | null;
  readonly distinctCount: number;
  readonly values: Readonly<Record<string, number>> | null; // null = withheld
  readonly withheldReason: string | null;
}

export interface FileProfile {
  readonly rows: number;
  readonly columns: readonly ColumnProfile[];
}

const PERSONAL =
  /name|guest|client|customer|passenger|pax[\s_-]*name|phone|mobile|whats|tel|e-?mail|address|hotel|room|passport|id[\s_-]*(no|number)|national|birth|note|comment|remark|message|card|iban|account|transaction|reference|ref\b/i;
const CODE_LIKE =
  /status|state|currency|curr\b|channel|source|type|method|vehicle|car[\s_-]*type|service|category|paid|payment[\s_-]*status|leg|direction/i;
const LOOKS_PERSONAL_VALUE = /@|\d{6,}|\+\d/;
const MAX_DISTINCT = 30;
const MAX_VALUE_LENGTH = 32;

const DATE_PATTERNS: readonly [RegExp, (m: RegExpExecArray) => string][] = [
  [/^(\d{4})-(\d{2})-(\d{2})/, (m) => `${m[1]}-${m[2]}-${m[3]}`],
  [
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})/,
    (m) => `${m[3]}-${(m[2] ?? '').padStart(2, '0')}-${(m[1] ?? '').padStart(2, '0')}`,
  ],
];

function asIsoDate(v: string): string | null {
  for (const [re, f] of DATE_PATTERNS) {
    const m = re.exec(v);
    if (m) return f(m);
  }
  return null;
}

export function profileCsv(text: string): FileProfile {
  const rows = parse(text, {
    columns: false,
    skip_empty_lines: true,
    relax_column_count: true,
    bom: true,
  }) as string[][];
  const [header = [], ...data] = rows;
  const columns = header.map((h, i): ColumnProfile => {
    const cells = data.map((r) => (r[i] ?? '').trim());
    const filled = cells.filter((x) => x !== '');
    const dates = filled
      .map(asIsoDate)
      .filter((d): d is string => d !== null)
      .sort();
    const distinct = new Map<string, number>();
    for (const v of filled) distinct.set(v, (distinct.get(v) ?? 0) + 1);
    let withheldReason: string | null = null;
    if (PERSONAL.test(h)) withheldReason = 'header suggests personal data';
    else if (!CODE_LIKE.test(h)) withheldReason = 'not a code-like column';
    else if (distinct.size > MAX_DISTINCT) withheldReason = `more than ${MAX_DISTINCT} distinct values`;
    else if ([...distinct.keys()].some((v) => v.length > MAX_VALUE_LENGTH || LOOKS_PERSONAL_VALUE.test(v)))
      withheldReason = 'values look free-text or personal';
    return {
      header: h,
      nonEmpty: filled.length,
      emptyRatio: data.length ? Number(((data.length - filled.length) / data.length).toFixed(3)) : 0,
      dateRange:
        dates.length >= filled.length * 0.8 && dates.length
          ? { min: dates[0] ?? '', max: dates[dates.length - 1] ?? '' }
          : null,
      distinctCount: distinct.size,
      values: withheldReason ? null : Object.fromEntries([...distinct.entries()].sort((a, b) => b[1] - a[1])),
      withheldReason,
    };
  });
  return { rows: data.length, columns };
}
