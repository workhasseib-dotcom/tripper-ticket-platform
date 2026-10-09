// Passenger counts — FC-7 (DECISIONS.md "Fail-closed card detection"): a count is extracted only when the line's
// grammar fixes its role; otherwise no count for that role and the warning `pax_ambiguous`. Never a guess.

export type PaxRole = 'adults' | 'children' | 'infants' | 'paxTotal';
export interface PaxCount {
  readonly role: PaxRole;
  readonly value: number;
  readonly start: number;
  readonly end: number;
  /** "2+1 pax": the total is the sum; the split is not known (`pax_split_unknown`). */
  readonly sum?: true;
}
export interface PaxRead {
  readonly counts: readonly PaxCount[];
  /** Roles a pax number on this line refers to without a deterministic reading. */
  readonly ambiguous: readonly PaxRole[];
}

const UNIT =
  /^(?:adults?|adlts?|adts?|adl|child(?:ren)?|kids?|chd|infants?|inf|bab(?:y|ies)|بالغين|بالغ|كبار|أطفال|اطفال|طفل|رضع|رضيع)$/iu;
// a total ("4 pax", "Passengers: 3", "3 أفراد") — all pax totals go through this parser (review #17)
const TOTAL_UNIT =
  /^(?:pax|persons?|people|passengers?|guests?|travell?ers?|أفراد|افراد|فرد|أشخاص|اشخاص|شخص|ركاب|نفر|أنفار|انفار)$/iu;
// "1 child seat", "1 baby cot", "كرسي اطفال": an equipment request, not a passenger
const EQUIPMENT = /^(?:seats?|chairs?|cots?|boosters?|strollers?|buggy|pram|car|كرسي|كراسي|سرير)$/iu;
// "Child 5 years", "aged 5": an age, not a count
const AGE_AFTER = /^(?:y|yo|yrs?|years?|months?|mos?|سنة|سنوات|شهر|شهور)$/iu;
const AGE_BEFORE = /^(?:aged?|ages)$/iu;
// a segment ends at a list separator or bracket ("2 adults, 1 child (age 5)")
const SEGMENT_END = new Set([',', ';', '|', '(', ')', '[', ']', '،', '؛']);
// unit-before-count separators ("Adults: 2", "ADT-2", "Adults = 2")
const VALUE_SEP = new Set([':', '：', '=', '-', '–', '—']);
// "1-2", "10:20", "2.5", "2+1", "2/11": the digits belong to a range, time, date, decimal or sum
const NUMBER_JOIN = new Set(['.', ':', '/', ',', '-', '–', '+']);
// next to a unit, a range, decimal, fraction or sum is never a count of that role ("1-3 persons", "2.5 persons")
const COUNT_JOIN = new Set(['.', '/', ',', '-', '–', '+']);
/**
 * A breakdown by room / cabin / apartment ("Room 1: 2 adults", "2 rooms", "2 adults each"): the counts on that line
 * are per group, never the booking's.
 */
const GROUP =
  /(?<![\p{L}])(?:rooms?|cabins?|apartments?|villas?|غرفة|غرف)[^\S\n]*(?:no\.?[^\S\n]*|#[^\S\n]*)?\d{1,2}(?!\d)|(?<![\d\p{L}])(?:[2-9]|\d{2})[^\S\n]*(?:rooms|cabins|apartments|villas|cars|vehicles|vans|minivans|buses|غرف|سيارات|عربيات)(?![\p{L}])|(?<![\p{L}])(?:each|per[^\S\n]+(?:room|cabin|apartment|villa|car|vehicle|van|minivan|bus|transfer|trip|way)|in[^\S\n]+each)(?![\p{L}])|كل[^\S\n]+غرفة/iu;
/** Capacity or a limit ("max 4 persons", "up to 6 pax", "capacity 50 passengers", "2 x 2 persons"): not a count. */
const CAPACITY =
  /(?<![\p{L}])(?:max(?:imum)?|up[^\S\n]+to|at[^\S\n]+most|capacity|limit|حتى|حد[^\S\n]+أقصى|بحد[^\S\n]+أقصى)(?![\p{L}])|\d[^\S\n]*[x×][^\S\n]*\d/iu;

interface Tok {
  readonly kind: 'N' | 'W' | 'P';
  readonly text: string;
  readonly start: number;
  readonly end: number;
}

const roleOf = (unit: string): PaxRole =>
  TOTAL_UNIT.test(unit)
    ? 'paxTotal'
    : /^(?:adult|adlt|adt|adl|بالغ|كبار)/iu.test(unit)
      ? 'adults'
      : /^(?:child|kid|chd|أطفال|اطفال|طفل)/iu.test(unit)
        ? 'children'
        : 'infants';

/**
 * Reads the passenger counts of one line. The line is split into segments at `,` `;` `|`, brackets and before each
 * `Label:`; a segment is read in one notation — count before unit ("2 adults 1 child", "2 ADT 1 CHD") or unit before
 * count ("Adults: 3 children 1", "ADT 2 CHD 1", "Adults-2"). A pax number is a stand-alone number of at most 3 digits
 * next to a pax unit, not followed by an age ("5 years") and not part of a range, time, date or sum. A segment is
 * extracted only if exactly one notation assigns every pax number in it; otherwise its roles are ambiguous. A role
 * read twice on one line, or any role on a line that breaks the party down by room, is ambiguous too. One pass over
 * the line.
 */
export function readPax(line: string): PaxRead {
  const toks: Tok[] = [];
  for (const m of line.matchAll(/(\d+)|([\p{L}\p{M}]+)|(\S)/gu)) {
    const start = m.index;
    toks.push({ kind: m[1] ? 'N' : m[2] ? 'W' : 'P', text: m[0], start, end: start + m[0].length });
  }
  const glued = (a: Tok | undefined, b: Tok | undefined) => !!a && !!b && a.end === b.start;
  const isUnit = (i: number): boolean => {
    const t = toks[i];
    if (t?.kind === 'W' && TOTAL_UNIT.test(t.text)) return true;
    if (t?.kind !== 'W' || !UNIT.test(t.text)) return false;
    const next = toks[i + 1];
    const prev = toks[i - 1];
    return (
      !(next?.kind === 'W' && EQUIPMENT.test(next.text)) && !(prev?.kind === 'W' && EQUIPMENT.test(prev.text))
    );
  };
  const unit = toks.map((_, i) => isUnit(i));
  /** A stand-alone count: ≤ 3 digits, not glued to a word or joined to other digits, not an age. */
  const free = (i: number): boolean => {
    const t = toks[i];
    // ("018", "007": a leading zero makes an identifier, not a count)
    if (t?.kind !== 'N' || t.text.length > 3 || /^0\d/.test(t.text)) return false;
    const p = toks[i - 1];
    const q = toks[i + 1];
    if (glued(p, t) && p?.kind === 'W' && !unit[i - 1]) return false;
    if (glued(t, q) && q?.kind === 'W' && !unit[i + 1]) return false;
    if (glued(p, t) && p?.kind === 'P' && (p.text === '+' || p.text === '#')) return false;
    if (
      glued(p, t) &&
      p?.kind === 'P' &&
      NUMBER_JOIN.has(p.text) &&
      toks[i - 2]?.kind === 'N' &&
      glued(toks[i - 2], p)
    )
      return false;
    if (
      glued(t, q) &&
      q?.kind === 'P' &&
      NUMBER_JOIN.has(q.text) &&
      toks[i + 2]?.kind === 'N' &&
      glued(q, toks[i + 2])
    )
      return false;
    if (q?.kind === 'W' && AGE_AFTER.test(q.text)) return false;
    return !(p?.kind === 'W' && AGE_BEFORE.test(p.text));
  };
  /** Count before unit: the unit right after the number, not a label (no ':' after it). */
  const cuUnit = (i: number): number => {
    const q = toks[i + 1];
    if (!q || !unit[i + 1]) return -1;
    const sep = toks[i + 2];
    return sep?.kind === 'P' && (sep.text === ':' || sep.text === '：') ? -1 : i + 1;
  };
  /** Unit before count: the unit right before the number, optionally with one separator between. */
  const lvUnit = (i: number): number => {
    // a total word binds a following count only through a separator ("Guests: 4", "Pax-3"), never bare ("Guest 018")
    if (unit[i - 1]) return TOTAL_UNIT.test(toks[i - 1]?.text ?? '') ? -1 : i - 1;
    const sep = toks[i - 1];
    if (!(sep?.kind === 'P' && VALUE_SEP.has(sep.text) && unit[i - 2])) return -1;
    // "Pax: 2 adults 1 child": a total used as a label in front of role counts is a header, not a count
    if ((sep.text === ':' || sep.text === '：') && TOTAL_UNIT.test(toks[i - 2]?.text ?? '') && cuUnit(i) >= 0)
      return -1;
    return i - 2;
  };
  /** A number joined to another by `-` `.` `/` `,` `+` (a range, decimal, fraction or sum). */
  const joined = (i: number): boolean => {
    const t = toks[i];
    if (t?.kind !== 'N') return false;
    const p = toks[i - 1];
    const q = toks[i + 1];
    return (
      (glued(p, t) &&
        p?.kind === 'P' &&
        COUNT_JOIN.has(p.text) &&
        glued(toks[i - 2], p) &&
        toks[i - 2]?.kind === 'N') ||
      (glued(t, q) &&
        q?.kind === 'P' &&
        COUNT_JOIN.has(q.text) &&
        glued(q, toks[i + 2]) &&
        toks[i + 2]?.kind === 'N')
    );
  };

  const counts: PaxCount[] = [];
  const ambiguous = new Set<PaxRole>();
  // "2+1 pax", "2 + 1 + 1 persons": a sum right before a total unit is that total (split unknown); before a role unit
  // ("2+1 adults") it is ambiguous
  const inSum = new Set<number>();
  for (let i = 0; i < toks.length; i++) {
    const parts = [i];
    let k = i;
    while (
      toks[k]?.kind === 'N' &&
      toks[k + 1]?.text === '+' &&
      toks[k + 2]?.kind === 'N' &&
      parts.length < 3
    ) {
      k += 2;
      parts.push(k);
    }
    if (parts.length < 2 || !unit[k + 1] || (toks[i - 1]?.text === '+' && toks[i - 2]?.kind === 'N'))
      continue;
    const u = toks[k + 1] as Tok;
    for (const p of parts) inSum.add(p);
    if (roleOf(u.text) !== 'paxTotal') ambiguous.add(roleOf(u.text));
    else
      counts.push({
        role: 'paxTotal',
        value: parts.reduce((a, p) => a + Number(toks[p]?.text ?? 0), 0),
        start: toks[i]?.start ?? 0,
        end: u.end,
        sum: true,
      });
    i = k;
  }
  const flush = (from: number, to: number) => {
    const pax: { n: number; cu: number; lv: number }[] = [];
    for (let i = from; i < to; i++) {
      if (inSum.has(i)) continue;
      // a range / decimal / fraction next to a unit: that role has no deterministic count ("1-3 persons")
      if (joined(i)) {
        for (const u of [i + 1, i - 1, i - 2])
          if (u >= from && u < to && unit[u] && (u !== i - 2 || VALUE_SEP.has(toks[i - 1]?.text ?? '')))
            ambiguous.add(roleOf(toks[u]?.text ?? ''));
        continue;
      }
      if (!free(i)) continue;
      const cu = cuUnit(i);
      const lv = lvUnit(i);
      // a unit outside the segment (beyond a separator or label boundary) is not this number's
      const inSeg = (u: number) => (u >= from && u < to ? u : -1);
      if (inSeg(cu) >= 0 || inSeg(lv) >= 0) pax.push({ n: i, cu: inSeg(cu), lv: inSeg(lv) });
    }
    if (!pax.length) return;
    const cuAll = pax.every((x) => x.cu >= 0);
    const lvAll = pax.every((x) => x.lv >= 0);
    if (cuAll === lvAll) {
      for (const x of pax)
        for (const u of [x.cu, x.lv]) if (u >= 0) ambiguous.add(roleOf(toks[u]?.text ?? ''));
      return;
    }
    for (const x of pax) {
      const n = toks[x.n];
      const u = toks[cuAll ? x.cu : x.lv];
      if (!n || !u) continue;
      counts.push({
        role: roleOf(u.text),
        value: Number(n.text),
        start: Math.min(n.start, u.start),
        end: Math.max(n.end, u.end),
      });
    }
  };
  let from = 0;
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t?.kind !== 'P') continue;
    if (SEGMENT_END.has(t.text)) {
      flush(from, i);
      from = i + 1;
    } else if (
      (t.text === ':' || t.text === '：') &&
      i > from &&
      !(toks[i - 1]?.kind === 'N' && toks[i + 1]?.kind === 'N' && glued(t, toks[i + 1]))
    ) {
      // "… Adults: 2": the label starts a new segment; "Room 1:" — the label is the word and its number
      const label = toks[i - 1]?.kind === 'N' && toks[i - 2]?.kind === 'W' && i - 2 >= from ? i - 2 : i - 1;
      flush(from, label);
      from = label;
    }
  }
  flush(from, toks.length);

  // a role read twice on one line ("2 adults; 2 adults") or a per-room breakdown: the counts are per group
  const seen = new Map<PaxRole, number>();
  for (const c of counts) seen.set(c.role, (seen.get(c.role) ?? 0) + 1);
  const group = counts.length > 0 && (GROUP.test(line) || CAPACITY.test(line));
  for (const [role, k] of seen) if (k > 1 || group) ambiguous.add(role);
  return { counts: counts.filter((c) => !ambiguous.has(c.role)), ambiguous: [...ambiguous] };
}
