// Passenger counts — closed grammar (owner decision on review #18, DECISIONS.md "Review #18 decision — Text Intake
// baseline"; FC-7). A count is extracted only when the WHOLE line is one of the documented forms below; any other line
// that puts a number next to a passenger word gives no count for that role and the warning `pax_ambiguous`. Never a
// guess, never a sum, never a range end, never a limit or a per-vehicle figure.
//
// Accepted lines (after an optional bullet `-` `*` `•`, an optional final `.`):
//   Adults: 3              Children: 1             Infants: 1             Pax: 4 / Passengers: 4 / عدد الأفراد: 4
//   3 adults               1 child                 1 infant               4 pax / 4 passengers / 4 persons
//   2 adults, 1 child      2 ADT 1 CHD             2 adults + 1 infant    2 بالغين و 1 طفل
//   Adults: 2, Children: 1 Pax: 2 adults, 1 child (a total label in front of role counts is a header)
//   1 child (age 5)        2 children (ages 4 and 7)
// A count is 0–99 written without a leading zero. Each role at most once per line; a total and role counts are never
// mixed on one line ("3 pax, 2 adults" → ambiguous). Everything else — "2 to 3 passengers", "minimum 6 guests",
// "max 4 persons", "Car 1: 3 pax", "Pax: 4; Pax: 5", "4 أشخاص كحد أقصى", "2+1 pax", "2.5 adults", a count inside a
// sentence — is ambiguous for the roles it names.

export type PaxRole = 'adults' | 'children' | 'infants' | 'paxTotal';
export interface PaxCount {
  readonly role: PaxRole;
  readonly value: number;
  readonly start: number;
  readonly end: number;
}
export interface PaxRead {
  readonly counts: readonly PaxCount[];
  /** Roles a number on this line refers to without a reading in the closed grammar. */
  readonly ambiguous: readonly PaxRole[];
}

const ADULT = 'adults?|adlts?|adts?|adl|البالغين|بالغين|بالغ|كبار';
const CHILD = 'children|child|kids?|chd|الأطفال|أطفال|اطفال|طفل';
const INFANT = 'infants?|inf|bab(?:y|ies)|الرضع|رضع|رضيع';
const TOTAL =
  'pax|passengers?|persons?|people|guests?|travell?ers?|الأفراد|الافراد|أفراد|افراد|فرد|أشخاص|اشخاص|شخص|الركاب|ركاب';
/** Labels of a total (unit words plus the documented multi-word labels). */
const TOTAL_LABEL = `no\\.?[^\\S\\n]*of[^\\S\\n]*(?:pax|passengers|persons)|number[^\\S\\n]*of[^\\S\\n]*(?:pax|passengers|persons)|عدد[^\\S\\n]+(?:الأفراد|الافراد|الركاب|الأشخاص)|${TOTAL}`;
const UNIT = `${ADULT}|${CHILD}|${INFANT}|${TOTAL}`;
const WS = '[^\\S\\n]*';
const END = '(?![\\p{L}\\p{N}])';
/** 0–99, no leading zero. */
const COUNT = '(0|[1-9]\\d?)(?!\\d|[.,/:\\-–+]\\d|[+\\-–])';
const AGE_UNIT = '(?:y|yo|yrs?|years?|سنة|سنوات)';
const AGES = `(?:${WS}\\(${WS}(?:(?:ages?|aged)${WS}:?${WS})?\\d{1,2}${WS}${AGE_UNIT}?(?:${WS}(?:,|&|and|و)${WS}\\d{1,2}${WS}${AGE_UNIT}?)*${WS}\\))?`;

/** One item: "3 adults" (count before unit) or "Adults: 3" (label, colon, count). */
const ITEM = new RegExp(
  `(?:${COUNT}${WS}(${UNIT})${END}(${AGES}))|(?:(${ADULT}|${CHILD}|${INFANT}|${TOTAL_LABEL})${WS}[:：]${WS}${COUNT}(?![\\p{L}\\p{N}]))`,
  'iuy',
);
/** Between items: a list separator or plain space. */
const SEP = new RegExp(`${WS}(?:[,;&+،]|and(?![\\p{L}])|و)${WS}|[^\\S\\n]+`, 'iuy');
/** "Pax: 2 adults, 1 child": a total label used as a header in front of role counts. */
const HEADER = new RegExp(`(?:${TOTAL_LABEL})${WS}[:：]${WS}(?=\\d)`, 'iuy');
const LEAD = /^[^\S\n]*(?:[-*•][^\S\n]*)?/u;
/** A line in the closed grammar is short; longer lines are only scanned for mentions (keeps every regex linear). */
const MAX_EXACT = 120;

/** A number next to a passenger word anywhere on a line ("2 to 3 passengers", "max 4 persons", "Pax: 4; Pax: 5"). */
const EQUIPMENT = '(?:seats?|chairs?|cots?|boosters?|strollers?|كرسي|كراسي|سرير)';
// (an age is not a count: "aged 5 child", "Child 5 years"; equipment is not a passenger: "1 child seat", "كرسي اطفال 1")
const MENTION_AFTER = new RegExp(
  `(?<![\\p{L}\\p{N}])(?<!(?:aged?|ages)${WS})\\d+${WS}(?:[.,/\\-–+]\\d+${WS})?(${UNIT})(?![\\p{L}])(?!${WS}${EQUIPMENT})`,
  'giu',
);
// (bare "Guest 018": a zero-led number straight after the word is an identifier, not a count)
const MENTION_BEFORE = new RegExp(
  `(?<![\\p{L}])(?<!${EQUIPMENT}${WS})(${UNIT})(?![\\p{L}])(?!${WS}${EQUIPMENT})${WS}(?:[:：=\\-–]${WS}\\d|(?!0\\d)\\d)(?!\\d*${WS}${AGE_UNIT}(?![\\p{L}]))`,
  'giu',
);

const roleOf = (unit: string): PaxRole => {
  const u = unit.toLowerCase();
  if (new RegExp(`^(?:${ADULT})$`, 'iu').test(u)) return 'adults';
  if (new RegExp(`^(?:${CHILD})$`, 'iu').test(u)) return 'children';
  if (new RegExp(`^(?:${INFANT})$`, 'iu').test(u)) return 'infants';
  return 'paxTotal';
};

/** The whole line in the closed grammar, or null. */
function exact(line: string): PaxCount[] | null {
  const lead = LEAD.exec(line)?.[0].length ?? 0;
  let end = line.length;
  const blank = (i: number) => i > lead && /[^\S\n]/u.test(line[i - 1] ?? '');
  while (blank(end)) end--;
  if (end > lead && line[end - 1] === '.') end--;
  while (blank(end)) end--;
  if (end <= lead || end - lead > MAX_EXACT) return null;
  // (the regexes see only the bounded body: nothing past `end` can make them backtrack)
  const body = line.slice(0, end);
  HEADER.lastIndex = lead;
  const h = HEADER.exec(body);
  return (
    (h && h.index === lead ? items(body, lead + h[0].length, end, true) : null) ??
    items(body, lead, end, false)
  );
}

function items(line: string, from: number, end: number, header: boolean): PaxCount[] | null {
  let pos = from;
  const counts: PaxCount[] = [];
  for (;;) {
    ITEM.lastIndex = pos;
    const m = ITEM.exec(line);
    if (!m || m.index !== pos) return null;
    const role = roleOf(m[2] ?? m[4] ?? '');
    const value = Number(m[1] ?? m[5]);
    // after a header only role counts in "N unit" form
    if (header && (role === 'paxTotal' || m[4] !== undefined)) return null;
    counts.push({ role, value, start: pos, end: pos + m[0].length });
    pos += m[0].length;
    if (pos === end) break;
    if (pos > end) return null;
    SEP.lastIndex = pos;
    const s = SEP.exec(line);
    if (!s || s.index !== pos || pos + s[0].length >= end) return null;
    // ("Adults: 2 1 infant": two numbers side by side are never split by a bare space)
    if (m[4] !== undefined && !/\S/u.test(s[0]) && /\d/.test(line[pos + s[0].length] ?? '')) return null;
    pos += s[0].length;
    if (counts.length >= 4) return null;
  }
  return counts;
}

/**
 * Reads the passenger counts of one line in the closed grammar. A role named twice, or a total next to role counts,
 * is ambiguous; a line outside the grammar that puts a number next to a passenger word is ambiguous for every role it
 * names. Linear in the line.
 */
export function readPax(line: string): PaxRead {
  const ex = exact(line);
  const ambiguous = new Set<PaxRole>();
  if (ex) {
    const seen = new Map<PaxRole, number>();
    for (const c of ex) seen.set(c.role, (seen.get(c.role) ?? 0) + 1);
    const mixed = seen.has('paxTotal') && seen.size > 1;
    for (const [role, k] of seen) if (k > 1 || mixed) ambiguous.add(role);
    return { counts: ex.filter((c) => !ambiguous.has(c.role)), ambiguous: [...ambiguous] };
  }
  for (const m of line.matchAll(MENTION_AFTER)) ambiguous.add(roleOf(m[1] ?? ''));
  for (const m of line.matchAll(MENTION_BEFORE)) ambiguous.add(roleOf(m[1] ?? ''));
  return { counts: [], ambiguous: [...ambiguous] };
}
