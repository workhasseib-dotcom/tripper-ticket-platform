/**
 * SENSITIVE_FIELD_DETECTION (UOI-1): sensitive values are removed before anything is persisted
 * (`docs/intake/PROVENANCE.md`). Detected values are never returned, logged, put in audit text or exceptions:
 * - passport numbers and MRZ lines → SENSITIVE_EXCLUDED_FIELD (only the fact of presence is kept);
 * - payment card candidates (13–19 digits passing Luhn, fail-closed): CONFIRMED with card evidence → excluded and the
 *   item quarantined (PII_POLICY_VIOLATION); otherwise withheld (AMBIGUOUS_NUMERIC_CHAIN), or the whole line withheld
 *   when the digits cannot be separated cleanly (MIXED_NUMERIC_LINE).
 * A detection records the field type, the action, the reason, the policy version and the span of the redaction
 * marker in the SANITIZED text (a safe location) — never the value.
 */
import { digitValue } from './text.js';
import type { SensitiveDetection, SensitiveReviewEntry } from './types.js';

export const SENSITIVE_POLICY_VERSION = 'uoi1-sensitive-1';

// Passport labels (English/Arabic, incl. "PP No", "Pass. no"). After a label, every passport-like token on the rest of
// the line is redacted (names in between are kept); a label line without a value, or a list header, extends to the
// following list lines ("1) …", "- …") or to the single next line.
const PASSPORT_LABEL =
  /(?<![\p{L}\p{N}])(?:passports?(?:\s*(?:no\.?|nos\.?|numbers?|num|#))?|pp\s*(?:no\.?|#|number)|pass\.\s*(?:no\.?|#)|رقم\s*الجواز|ارقام\s*الجوازات|أرقام\s*الجوازات|رقم\s*جواز\s*السفر|جواز\s*السفر|الجوازات|الجواز)(?![\p{L}])/giu;
// A token with 6–12 digits, optionally led by up to 3 letters, digits possibly split by single spaces or dashes.
// (6–14 digits under a passport label also covers combined "ID/Passport" fields such as 14-digit national IDs.)
const PASSPORT_TOKEN =
  /(?<![\p{L}\p{N}])(?:[A-Za-z]{1,3}[ -]?)?\d(?:[\d -]{3,16}\d)?[A-Za-z]?(?![\p{L}\p{N}])/gu;
const MIN_DIGITS = 6;
const MAX_DIGITS = 14;
/** A row of a passenger list/table: names and separators around passport-like tokens, nothing else. */
/** Dates are never passport numbers (2026-11-03, 03/11/2026, 3.11.26). */
const DATE_SHAPE = /^(?:\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4})$/;
const isPassportLike = (token: string) => {
  const d = token.replace(/\D/g, '').length;
  return d >= MIN_DIGITS && d <= MAX_DIGITS && !DATE_SHAPE.test(token.trim());
};
/** "Label: value" lines end a passport scope unless the label itself is a passport label. */
const isOtherField = (line: string) => {
  const m = /^\s*([^:|\t]{1,40}):\s*\S/u.exec(line);
  if (!m) return false;
  PASSPORT_LABEL.lastIndex = 0;
  return !PASSPORT_LABEL.test(m[1] ?? '');
};
const isPersonRow = (line: string) => {
  if (isOtherField(line)) return false;
  const tokens = [...line.matchAll(PASSPORT_TOKEN)].filter((t) => isPassportLike(t[0]));
  if (!tokens.length) return false;
  const restText = line.replace(PASSPORT_TOKEN, ' ');
  return /^[\p{L}\s.,'’()|\t:/-]*$/u.test(restText);
};
// Card numbers — FAIL-CLOSED (owner decision 2026-10-03, `DECISIONS.md` "Fail-closed card detection" FC-1 … FC-10,
// `docs/intake/PROVENANCE.md` §Numeric chains). Digit groups link into chains (link grammar FC-2); strong-grammar
// tokens only set boundaries (FC-3); every run of linked groups with 13–19 digits that passes Luhn is a card candidate
// and is never kept (FC-1, no exemption): CONFIRMED_SENSITIVE with explicit card evidence, otherwise
// AMBIGUOUS_NUMERIC_CHAIN (FC-4). A chain its candidates cover completely is removed as one unit; otherwise every line
// the chain touches is withheld whole (FC-5) — never a partial redaction, never a surviving prefix or suffix.
// Card evidence is tied to the exact candidate (owner decision on review #18): a card word counts only as the label of
// the number right after it ("Card: 4111…", "Visa no. 4111…", "Visa ending in …") or as a label-only line right
// above it — never because it appears somewhere on the line ("Visa requirements for Egypt" is not card evidence).
const CARD_WORDS =
  '(?<![\\p{L}])(?:cards?|visa|master ?card|amex|american express|credit card|debit card|cc)(?![\\p{L}])|بطاقة|كارت|فيزا|ماستر';
const LABEL_GLUE = '[^\\S\\n]*[:：#.\\-–—]?[^\\S\\n]*';
const CARD_LABEL_BEFORE = new RegExp(
  `(?:${CARD_WORDS})${LABEL_GLUE}(?:(?:no|nr|number|num|card|ending(?:[^\\S\\n]+in)?)\\.?${LABEL_GLUE}){0,3}$`,
  'iu',
);
const CARD_LABEL_LINE = new RegExp(
  `^[^\\S\\n]*(?:[-•*][^\\S\\n]*)?(?:${CARD_WORDS})(?:[^\\S\\n]+(?:no\\.?|number|num|card|details|ending(?:[^\\S\\n]+in)?))*[^\\S\\n]*[:：]?[^\\S\\n]*$`,
  'iu',
);
const SECURITY_LABEL =
  /(?<![\p{L}])(?:cvv2?|cvc2?|ccv|csc|cid|sec(?:urity|\.)? code|card verification|card identification|exp(?:iry|iration)?\.?|valid\s+(?:thru|through|until))(?![\p{L}])|رمز الأمان|رمز الامان|رمز التحقق|الرمز السري|تاريخ الانتهاء/iu;
const SPACE_CHAR = /^(?:[^\S\n]|\p{Cf})$/u;
const PUNCT_CHAR = /^[.,/\\\-‐-―−﹣－／·•*;|~#'"=،_]$/u;
const MAX_GAP_PUNCT = 3;
// outside the grammar, a gap of up to six non-letter characters still links a chain (AMBIGUOUS at most)
const MAX_LOOSE_PUNCT = 6;
const MAX_CARD_LINES = 4;
const MAX_BLANK_LINES = 2;
// (a candidate takes in or leaves out each list marker it spans: at most this many variants per start group)
const MAX_VARIANTS = 64;
const isGap = (gap: string) => {
  let punct = 0;
  for (const ch of gap) {
    if (SPACE_CHAR.test(ch)) continue;
    if (!PUNCT_CHAR.test(ch) || ++punct > MAX_GAP_PUNCT) return false;
  }
  return true;
};
/**
 * Outside the supported grammar but only non-letter, non-digit characters (≤ 6 visible): still linked. A '+' that
 * starts a number ("… +20 100 …") never links; a '+' glued to the digits before it ("4111+1111") does.
 */
const isLooseGap = (gap: string) => {
  let visible = 0;
  for (let i = 0; i < gap.length; i++) {
    const ch = gap[i] ?? '';
    if (SPACE_CHAR.test(ch)) continue;
    if ((ch === '+' && i > 0) || /[\p{L}\p{N}\n]/u.test(ch) || ++visible > MAX_LOOSE_PUNCT) return false;
  }
  return true;
};
const LIST_MARKER = /^([^\S\n]*)(\(\d{1,2}\)|\d{1,2}[).-]|\(?[a-zA-Z][).]|[-•*])(?=[^\S\n])/gm;
const asciiDigits = (text: string) =>
  text.replace(/(?![0-9])\p{Nd}/gu, (c) => (c.length === 1 ? String(digitValue(c)) : c));
/**
 * Scan view (same length as the text, positions unchanged): Unicode decimal digits read as ASCII, line-leading list
 * markers ("1) ", "2. ", "- ", "• ") and grouping parentheses around a digit group ("(4111)") read as spaces.
 * `asWritten`: digit markers are kept as written — the card scan reads each one both ways (`listMarkers`).
 */
function scanView(text: string, asWritten = false): string {
  return asciiDigits(text)
    .replace(LIST_MARKER, (m: string, lead: string, mark: string) =>
      asWritten && /\d/.test(mark) ? m : lead + ' '.repeat(mark.length),
    )
    .replace(/\((\d{1,6})\)/g, (_m, d: string) => ` ${d} `);
}
/** Line-leading digit list markers: where their digits start → where the marker (with its punctuation) ends. */
function listMarkers(text: string): Map<number, number> {
  const out = new Map<number, number>();
  for (const m of asciiDigits(text).matchAll(LIST_MARKER)) {
    const at = (m.index ?? 0) + (m[1] ?? '').length;
    const mark = m[2] ?? '';
    const d = /\d+/.exec(mark);
    if (d) out.set(at + d.index, at + mark.length);
  }
  return out;
}
const BLANK = /^[\s\p{Cf}]*$/u;
const CVV =
  /(?<![\p{L}])((?:cvv2?|cvc2?|ccv|csc|cid|sec(?:urity|\.)? code|card verification (?:code|value|number)|card identification (?:code|number)|رمز الأمان|رمز الامان|رمز التحقق|الرمز السري)(?:\s{0,3}(?:code|number|no\.?|num|#|\(\s{0,3}(?:cvv2?|cvc2?|csc|cid)\s{0,3}\)|\/\s{0,3}(?:cvv2?|cvc2?|cid)))?)((?:[\s"':#.=(\-–—]|(?:is|هو)(?![\p{L}])){0,16})(?:\d[^\S\n]?){2,3}\d(?![^\S\n]?\d)/giu;
const EXPIRY =
  /(?<![\p{L}])(exp(?:iry|iration)?\.?(?:\s{0,3}date)?|valid\s{1,3}(?:thru|through|until)|تاريخ الانتهاء)((?:[\s"':#.]|is(?![\p{L}])){0,16})\d{1,2}[^\S\n]{0,3}[/-][^\S\n]{0,3}\d{2,4}/giu;
const LIST_LINE = /^\s*(?:\d{1,2}[).]|[-•*])\s+/;
// MRZ: any run of ≥ 30 MRZ characters with filler '<' (TD1/TD2/TD3 lines, also joined on one line by PDF text).
const MRZ_RUN = /[A-Z0-9<]{30,}/g;
// An unlabelled expiry (MM/YY, MM/YYYY) and/or a 3–4 digit code directly after a card number.
const SEP_AFTER_CARD = /^(?:[^\S\n]|\p{Cf})*(?:[/|,;\-‐-―−](?:[^\S\n]|\p{Cf})*)?/u;
const EXPIRY_AFTER_CARD = /^(?:0?[1-9]|1[0-2])[^\S\n]*[/\-‐-―−][^\S\n]*(?:\d{4}|\d{2})(?![\d/])/;
// A plausible card expiry (month 01–12, year 2020–2049) — "-66-27" or "12-54" in a phone number is not one.
const PLAUSIBLE_EXPIRY = /^(?:0?[1-9]|1[0-2])[^\S\n]*[/\-‐-―−][^\S\n]*(?:20[2-4]\d|[2-4]\d)(?![\d/])/;
const CVV_AFTER_CARD = /^\d{3,4}(?=[^\S\n]*(?:$|[/|,;)]))/;

function luhn(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}
/** FC-1: 13–19 digits that pass Luhn — no issuer-prefix exemption. */
const isCardCandidate = (digits: string) => digits.length >= 13 && digits.length <= 19 && luhn(digits);

// FC-3 strong grammars — token boundaries only, never an exemption from FC-1.
type TokenKind = 'DATETIME' | 'ETICKET' | 'IBAN';
interface Token {
  readonly start: number;
  readonly end: number;
  readonly kind: TokenKind;
}
const DATE_DMY = /(?<!\d)(\d{1,2})([./-])(\d{1,2})\2(\d{4}|\d{2})(?!\d)/g;
// "13-03/2026": mixed separators, four-digit year only (review #17 B4: its pieces are never an expiry)
const DATE_DMY_MIXED = /(?<!\d)(\d{1,2})([./-])(\d{1,2})(?!\2)([./-])(\d{4})(?!\d)/g;
const DATE_YMD = /(?<!\d)(\d{4})-(\d{1,2})-(\d{1,2})(?!\d)/g;
const TIME = /(?<![\d:])(\d{1,2}):(\d{2})(?::(\d{2}))?(?![\d:])/g;
const ETICKET = /(?<!\d)\d{3}-\d{10}(?:-\d{1,2})?(?!\d)/g;
const IBAN_START = /(?<![A-Za-z0-9])[A-Z]{2}\d{2}(?=[^\S\n]?[A-Z0-9])/g;
/** IBAN lengths (ISO 13616 registry) for the countries Travel OS sees. */
const IBAN_LENGTH: Readonly<Record<string, number>> = {
  AE: 23,
  AT: 20,
  BE: 16,
  BH: 22,
  CH: 21,
  CY: 28,
  CZ: 24,
  DE: 22,
  DK: 18,
  EE: 20,
  EG: 29,
  ES: 24,
  FI: 18,
  FR: 27,
  GB: 22,
  GR: 27,
  HR: 21,
  HU: 28,
  IE: 22,
  IL: 23,
  IQ: 23,
  IT: 27,
  JO: 30,
  KW: 30,
  LB: 28,
  LT: 20,
  LU: 20,
  LV: 21,
  LY: 25,
  MT: 31,
  NL: 18,
  NO: 15,
  OM: 23,
  PL: 28,
  PS: 29,
  PT: 25,
  QA: 29,
  RO: 24,
  RS: 22,
  RU: 33,
  SA: 24,
  SE: 24,
  SI: 19,
  SK: 24,
  TN: 24,
  TR: 26,
  UA: 29,
};
const ibanValid = (iban: string) => {
  const r = iban.slice(4) + iban.slice(0, 4);
  let mod = 0;
  for (const ch of r) {
    const v = /\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55);
    for (const d of v) mod = (mod * 10 + Number(d)) % 97;
  }
  return mod === 1;
};
/** One linear pass per grammar over the scan view; each token is validated (calendar values, mod-97). */
function strongTokens(text: string): Token[] {
  const out: Token[] = [];
  // a date is standalone: not glued to more digits by its own separator ("4111.11.11.2026" is not a date)
  const standalone = (start: number, end: number, sep: string) =>
    !(text[start - 1] === sep && /\d/.test(text[start - 2] ?? '')) &&
    !(text[end] === sep && /\d/.test(text[end + 1] ?? ''));
  for (const m of text.matchAll(DATE_DMY)) {
    const [d, sep, mo] = [+(m[1] ?? 0), m[2] ?? '', +(m[3] ?? 0)];
    const start = m.index ?? 0;
    const end = start + m[0].length;
    if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12 && standalone(start, end, sep))
      out.push({ start, end, kind: 'DATETIME' });
  }
  for (const m of text.matchAll(DATE_DMY_MIXED)) {
    const [d, mo] = [+(m[1] ?? 0), +(m[3] ?? 0)];
    const start = m.index ?? 0;
    const end = start + m[0].length;
    if (
      d >= 1 &&
      d <= 31 &&
      mo >= 1 &&
      mo <= 12 &&
      standalone(start, end, m[2] ?? '') &&
      standalone(start, end, m[4] ?? '')
    )
      out.push({ start, end, kind: 'DATETIME' });
  }
  for (const m of text.matchAll(DATE_YMD)) {
    const [mo, d] = [+(m[2] ?? 0), +(m[3] ?? 0)];
    const start = m.index ?? 0;
    const end = start + m[0].length;
    if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12 && standalone(start, end, '-'))
      out.push({ start, end, kind: 'DATETIME' });
  }
  for (const m of text.matchAll(TIME)) {
    if (+(m[1] ?? 99) <= 23 && +(m[2] ?? 99) <= 59 && (m[3] === undefined || +m[3] <= 59))
      out.push({ start: m.index ?? 0, end: (m.index ?? 0) + m[0].length, kind: 'DATETIME' });
  }
  for (const m of text.matchAll(ETICKET)) {
    const start = m.index ?? 0;
    const end = start + m[0].length;
    if (
      !(text[start - 1] === '-' && /\d/.test(text[start - 2] ?? '')) &&
      !/^-\d/.test(text.slice(end, end + 2))
    )
      out.push({ start, end, kind: 'ETICKET' });
  }
  for (const m of text.matchAll(IBAN_START)) {
    const start = m.index ?? 0;
    const len = IBAN_LENGTH[m[0].slice(0, 2)];
    if (!len) continue;
    // the IBAN's characters, single spaces allowed between them
    let compact = '';
    let p = start;
    while (p < text.length && compact.length < len) {
      const ch = text[p] ?? '';
      if (/[A-Z0-9]/.test(ch)) compact += ch;
      else if (!(ch === ' ' && /[A-Z0-9]/.test(text[p + 1] ?? '') && compact.length >= 4)) break;
      p++;
    }
    if (compact.length === len && !/[A-Za-z0-9]/.test(text[p] ?? '') && ibanValid(compact))
      out.push({ start, end: p, kind: 'IBAN' });
  }
  return out.sort((x, y) => x.start - y.start);
}

interface DigitGroup {
  readonly line: number;
  readonly start: number;
  readonly end: number;
  readonly digits: string;
  /** linked to the previous group (only separators between them); cut at strong-token boundaries */
  linked: boolean;
  /** the link before this group uses characters outside the supported grammar */
  readonly outside: boolean;
  readonly newlineBefore: boolean;
  readonly firstInLine: boolean;
  lastInLine: boolean;
  /** a line-leading list marker's digits ("1)", "2.", "(3)"): part of a card number or not — both are read */
  readonly marker: boolean;
  /** end of the marker with its punctuation ("11." → after the '.') */
  readonly markerEnd: number;
  /** the strong token the group lies in (index into the token list), or -1 */
  token: number;
}

/** Digit groups of the text with their links (FC-2). */
function digitGroups(
  text: string,
  lines: readonly string[],
  markers: ReadonlyMap<number, number> = new Map(),
): DigitGroup[] {
  const groups: DigitGroup[] = [];
  const lineStart: number[] = [];
  for (let n = 0, off = 0; n < lines.length; n++) {
    lineStart.push(off);
    off += (lines[n] ?? '').length + 1;
  }
  let line = 0;
  for (const m of text.matchAll(/\d+/g)) {
    const start = m.index ?? 0;
    while (line + 1 < lines.length && (lineStart[line + 1] ?? Infinity) <= start) line++;
    const prev = groups[groups.length - 1];
    let linked = false;
    let outside = false;
    if (prev && prev.line === line) {
      // (a list marker's own punctuation reads as space: "1) 4111" links like "1 4111")
      const gap =
        ' '.repeat(Math.max(0, prev.markerEnd - prev.end)) +
        text.slice(Math.max(prev.end, prev.markerEnd), start);
      linked = isGap(gap);
      outside = !linked && isLooseGap(gap);
    } else if (prev) {
      const tail = text.slice(prev.end, (lineStart[prev.line] ?? 0) + (lines[prev.line] ?? '').length);
      const head = text.slice(lineStart[line] ?? 0, start);
      const between = line - prev.line - 1;
      const near = between <= MAX_BLANK_LINES && lines.slice(prev.line + 1, line).every((l) => BLANK.test(l));
      linked = near && isGap(tail) && isGap(head);
      outside = near && !linked && isLooseGap(tail) && isLooseGap(head);
    }
    if (prev && prev.line !== line) prev.lastInLine = true;
    groups.push({
      line,
      start,
      end: start + m[0].length,
      digits: m[0],
      linked: linked || outside,
      outside,
      newlineBefore: !!prev && prev.line !== line,
      firstInLine: !prev || prev.line !== line,
      lastInLine: false,
      marker: markers.has(start),
      markerEnd: markers.get(start) ?? start + m[0].length,
      token: -1,
    });
  }
  const last = groups[groups.length - 1];
  if (last) last.lastInLine = true;
  return groups;
}

export type NumericClass = 'CONFIRMED_SENSITIVE' | 'AMBIGUOUS_NUMERIC_CHAIN';
/** A character span to remove and its class. */
interface CardSpan {
  start: number;
  end: number;
  cls: NumericClass;
}
interface CardScan {
  /** clean chains and IBAN tokens to remove as one unit */
  readonly spans: readonly CardSpan[];
  /** lines (0-based) touched by a mixed chain: withheld whole */
  readonly mixedLines: ReadonlySet<number>;
}

/**
 * The fail-closed card scan. `text` keeps list-marker digits as written (the groups flag them); `lines` are the lines
 * with list markers masked, for the card-evidence facts.
 */
function cardScan(text: string, lines: readonly string[], gs: DigitGroup[]): CardScan {
  // FC-3: strong tokens set boundaries — complete tokens of one grammar next to each other are separate numbers, an
  // IBAN's components are never joined; a token never exempts its own digits from FC-1.
  const tokens = strongTokens(text);
  for (let i = 0, t = 0; i < gs.length; i++) {
    const g = gs[i] as DigitGroup;
    while (t < tokens.length && (tokens[t]?.end ?? 0) <= g.start) t++;
    const tok = tokens[t];
    if (tok && tok.start <= g.start && g.end <= tok.end) g.token = t;
  }
  const kindOf = (g: DigitGroup | undefined) => (g && g.token >= 0 ? tokens[g.token]?.kind : undefined);
  for (let i = 1; i < gs.length; i++) {
    const g = gs[i] as DigitGroup;
    const p = gs[i - 1] as DigitGroup;
    if (!g.linked) continue;
    const [k, pk] = [kindOf(g), kindOf(p)];
    // (an IBAN stays linked to digits around it: a valid IBAN never shields a card candidate that continues into or
    // out of it — owner IBAN policy; only two complete tokens of one grammar next to each other are cut apart)
    if (k && k === pk && g.token !== p.token) g.linked = false;
  }
  // card evidence (FC-4) — tied to the exact candidate, never to its line
  const security = lines.map((l) => SECURITY_LABEL.test(l));
  // an expiry / security-code line of its own (≤ 10 digits: MM/YY and a code) also covers the number on the line before
  const securityLine = lines.map((l, n) => !!security[n] && l.replace(/\D/g, '').length <= 10);
  const lineStart = (pos: number) => text.lastIndexOf('\n', pos - 1) + 1;
  const lineEndOf = (pos: number) => {
    const k = text.indexOf('\n', pos);
    return k < 0 ? text.length : k;
  };
  /** the text that may hold an expiry after group e: the rest of its line, or the next line when e ends its line */
  const expTextAfter = (e: number) => {
    const b = gs[e] as DigitGroup;
    const after = text.slice(b.end, b.end + 40);
    const sameLine = after.replace(SEP_AFTER_CARD, '');
    // an expiry is written apart from the number — "… 790-05-45" (a phone tail) glued by a dash, slash or dot is not
    // one (review #17 B4: such a reading stays AMBIGUOUS, withheld and routed — never CONFIRMED with data destroyed)
    if (PLAUSIBLE_EXPIRY.test(sameLine) && !/^[/.\-‐-―−]\d/u.test(after)) return sameLine;
    return b.lastInLine && /^[\s\p{Cf}]*$/u.test(after.split('\n')[0] ?? '')
      ? (lines[b.line + 1] ?? '').trim()
      : '';
  };
  // a written date's pieces are never an expiry: "… 17/08/2026" does not make "08/2026" the expiry of a number
  // ending in "17" (FC-3 — a strong token keeps its own data)
  const inDate = (g: DigitGroup | undefined) => kindOf(g) === 'DATETIME';
  const evidence = (s: number, e: number, t: number) => {
    const a = gs[s] as DigitGroup;
    const b = gs[e] as DigitGroup;
    const z = gs[t] as DigitGroup;
    // a card label right before the number (only label glue between: "Card: ", "Visa no. ", "CC # ")
    const before = text.slice(Math.max(lineStart(a.start), a.start - 80), a.start);
    if (CARD_LABEL_BEFORE.test(before)) return true;
    // a label-only line right above a number that starts its line ("Card number:" ⏎ 4111 …)
    if (a.firstInLine && CARD_LABEL_LINE.test(lines[a.line - 1] ?? '')) return true;
    // a security / expiry label right after the number and its tail, with no other digits between ("… exp 12/27",
    // "… CVV 123"), or a security line of its own right below a number that ends its line
    const after = text.slice(z.end, lineEndOf(z.end));
    const digitAt = after.search(/\d/);
    if (SECURITY_LABEL.test(digitAt < 0 ? after : after.slice(0, digitAt))) return true;
    if (z.lastInLine && securityLine[z.line + 1]) return true;
    // an unlabelled plausible expiry written apart right after the digits (OD-33)
    return !inDate(b) && !inDate(gs[e + 1]) && PLAUSIBLE_EXPIRY.test(expTextAfter(e));
  };
  // an unlabelled expiry (MM/YY, plausible) and optional 3–4-digit code right after group e, inside the chain:
  // the last group they take (e when none)
  const tailAfter = (e: number, chainEnd: number) => {
    let k = e;
    const m = gs[k + 1];
    const y = gs[k + 2];
    if (
      m &&
      y &&
      k + 2 <= chainEnd &&
      !inDate(m) &&
      !inDate(y) &&
      m.digits.length <= 2 &&
      PLAUSIBLE_EXPIRY.test(text.slice(m.start, y.end + 1)) &&
      /^[^\S\n]*[/\-‐-―−][^\S\n]*$/.test(text.slice(m.end, y.start))
    )
      k += 2;
    // an unlabelled 3–4 digit code belongs to the card record only directly after its expiry (review #18: a price or
    // reference after a bare card number is never consumed as a "code" — the chain is mixed and its lines withheld)
    const c = gs[k + 1];
    if (k > e && c && k + 1 === chainEnd && c.digits.length >= 3 && c.digits.length <= 4) k += 1;
    return k;
  };
  // a candidate over several lines whose first (last) line holds only one of its groups, next to words on that line
  // ("Adults: 2⏎4111 …", "… 1111 111⏎2 adults"), cannot be separated cleanly from that line's other content
  const pokesIntoText = (s: number, t: number, skip: readonly number[]) => {
    const a = gs[s] as DigitGroup;
    const b = gs[t] as DigitGroup;
    if (a.line === b.line) return false;
    let onFirst = 0;
    let onLast = 0;
    for (let i = s; i <= t; i++) {
      if (skip.includes(i)) continue;
      if (gs[i]?.line === a.line) onFirst++;
      if (gs[i]?.line === b.line) onLast++;
    }
    const lineText = lines[a.line] ?? '';
    const lineStartA = a.start - (text.lastIndexOf('\n', a.start - 1) + 1);
    const lastText = lines[b.line] ?? '';
    const lineStartB = b.end - (text.lastIndexOf('\n', b.end - 1) + 1);
    return (
      (onFirst === 1 && /\p{L}/u.test(lineText.slice(0, lineStartA))) ||
      (onLast === 1 && /\p{L}/u.test(lastText.slice(lineStartB)))
    );
  };
  const spans: CardSpan[] = [];
  const mixedLines = new Set<number>();
  // IBAN tokens (owner decision 2026-10-03): a valid IBAN never overrides FC-1. The token's digits are read as groups
  // split at letters, spaces and the check-digit / BBAN boundary; when a run of groups linked by spaces (or glued at
  // that boundary) has 13–19 digits and passes Luhn, the whole token is withheld — never partly. Bounded per token
  // (≤ 34 characters), one pass over the tokens.
  for (const tok of tokens) {
    if (tok.kind !== 'IBAN') continue;
    const groups: { d: string; spaceBefore: boolean }[] = [];
    let alnum = 0;
    let sep = '';
    for (let p = tok.start; p < tok.end; p++) {
      const ch = text[p] ?? '';
      if (/\d/.test(ch)) {
        const last = groups[groups.length - 1];
        if (last && sep === '' && alnum !== 4) last.d += ch;
        else groups.push({ d: ch, spaceBefore: sep === ' ' || (sep === '' && alnum === 4) });
        sep = '';
        alnum++;
      } else {
        sep = /[A-Za-z]/.test(ch) ? 'letter' : sep === 'letter' ? 'letter' : ' ';
        if (/[A-Za-z]/.test(ch)) alnum++;
      }
    }
    let hit = false;
    for (let s = 0; s < groups.length && !hit; s++) {
      let d = '';
      for (let e = s; e < groups.length; e++) {
        if (e > s && !groups[e]?.spaceBefore) break;
        d += groups[e]?.d ?? '';
        if (d.length > 19) break;
        if (isCardCandidate(d)) {
          hit = true;
          break;
        }
      }
    }
    if (hit) spans.push({ start: tok.start, end: tok.end, cls: 'AMBIGUOUS_NUMERIC_CHAIN' });
  }
  for (let cs = 0; cs < gs.length;) {
    let ce = cs;
    while (ce + 1 < gs.length && gs[ce + 1]?.linked) ce++;
    const chainStart = cs;
    cs = ce + 1;
    let ibanGroups = 0;
    for (let i = chainStart; i <= ce; i++) if (kindOf(gs[i]) === 'IBAN') ibanGroups++;
    // an IBAN on its own is decided by the token rule above
    if (ibanGroups === ce - chainStart + 1) continue;
    // candidates of the chain (FC-1): every run of groups with 13–19 digits passing Luhn, each list marker taken in
    // or left out — bounded: ≤ 19 digits, ≤ 4 lines, ≤ MAX_VARIANTS variants per start group
    // the chain's own digits (list-marker digits may or may not be card digits — they never decide clean or mixed)
    let firstOwn = -1;
    let lastOwn = -1;
    for (let i = chainStart; i <= ce; i++)
      if (!gs[i]?.marker) {
        if (firstOwn < 0) firstOwn = i;
        lastOwn = i;
      }
    let any = false;
    let agree = true;
    let confirmed = false;
    let from = Infinity;
    let to = -1;
    // a confirmed redaction covers one exact, proven card span: every reading must have the same extent
    let exact = true;
    let firstS = -1;
    let firstT = -1;
    // (once the chain is known to be MIXED, no further reading changes the outcome: every line it touches is withheld)
    for (let s = chainStart; s <= ce && agree; s++) {
      let vars: { d: string; skip: number[]; last: number; lines: number; line: number }[] = [
        { d: '', skip: [], last: -1, lines: 0, line: -1 },
      ];
      for (let e = s; e <= ce && agree; e++) {
        const g = gs[e] as DigitGroup;
        if (g.line - (gs[s]?.line ?? 0) >= MAX_CARD_LINES + MAX_BLANK_LINES * 3) break;
        const next: typeof vars = [];
        for (const v of vars) {
          const nLines = v.lines + (g.line === v.line ? 0 : 1);
          if (v.d.length + g.digits.length <= 19 && nLines <= MAX_CARD_LINES)
            next.push({ d: v.d + g.digits, skip: v.skip, last: e, lines: nLines, line: g.line });
          if (g.marker && e > s) next.push({ ...v, skip: [...v.skip, e] });
        }
        vars = next.slice(0, MAX_VARIANTS);
        if (!vars.length) break;
        for (const v of vars) {
          if (v.last !== e || !isCardCandidate(v.d)) continue;
          any = true;
          let inGrammar = true;
          for (let i = s + 1; i <= e; i++) if (gs[i]?.outside) inGrammar = false;
          // the candidate's extent: its groups and an unlabelled expiry / code right after it
          const t = tailAfter(e, ce);
          if (inGrammar && evidence(s, e, t)) confirmed = true;
          if (firstS < 0) [firstS, firstT] = [s, t];
          else if (s !== firstS || t !== firstT) exact = false;
          if (s > firstOwn || t < lastOwn || pokesIntoText(s, t, v.skip)) agree = false;
          from = Math.min(from, s);
          to = Math.max(to, t);
        }
      }
    }
    if (!any) continue;
    // FC-5: clean only when every card reading covers all of the chain's own digits — otherwise card digits cannot be
    // separated cleanly from the rest, and every line the chain touches is withheld whole. A confirmed card is redacted
    // only on one exact proven span (review #18: a redaction never swallows neighbouring legitimate digits); a chain
    // that joins an IBAN with outside digits is withheld whole, never cut through the IBAN.
    // An unconfirmed chain is withheld inline only on one line; over several lines every line it touches is withheld
    // whole and named for review (review #18: no line is emptied without its own marker).
    const oneLine = gs[from]?.line === gs[to]?.line;
    if (agree && ibanGroups === 0 && (confirmed ? exact : oneLine)) {
      const a = gs[from] as DigitGroup;
      const b = gs[to] as DigitGroup;
      spans.push({
        start: a.start,
        // (a list marker read as card digits goes with its punctuation)
        end: b.marker ? b.markerEnd : b.end,
        cls: confirmed ? 'CONFIRMED_SENSITIVE' : 'AMBIGUOUS_NUMERIC_CHAIN',
      });
    } else for (let n = gs[chainStart]?.line ?? 0; n <= (gs[ce]?.line ?? 0); n++) mixedLines.add(n);
  }
  return { spans: unionSpans(spans), mixedLines };
}

/** Union of character spans (left to right); a confirmed member makes the span confirmed. */
function unionSpans(spans: readonly CardSpan[]): CardSpan[] {
  const out: CardSpan[] = [];
  for (const w of [...spans].sort((x, y) => x.start - y.start || x.end - y.end)) {
    const last = out[out.length - 1];
    if (last && w.start < last.end) {
      last.end = Math.max(last.end, w.end);
      if (w.cls === 'CONFIRMED_SENSITIVE') last.cls = w.cls;
    } else out.push({ ...w });
  }
  return out;
}

export interface Sanitized {
  readonly text: string;
  readonly detections: readonly SensitiveDetection[];
  readonly passportPresent: boolean;
  readonly cardPresent: boolean;
  /** AMBIGUOUS_NUMERIC_CHAIN or MIXED_NUMERIC_LINE withheld: never persisted as such, never silently dropped. */
  readonly ambiguousPresent: boolean;
}

export function sanitize(text: string): Sanitized {
  type Hit = { kind: SensitiveDetection['fieldType']; marker: string };
  const hits: Hit[] = [];
  /** Removes an unlabelled expiry (and a security code right after it) that directly follows a card number on its line. */
  // (after a withheld possible card, an expiry / code shaped value is withheld with it)
  const afterCard = (rest: string, withheld = false): string => {
    const take = (marker: string) => {
      const m = withheld ? '[NUMBER WITHHELD]' : marker;
      hits.push({ kind: withheld ? 'AMBIGUOUS_NUMERIC_CHAIN' : 'PAYMENT_CARD', marker: m });
      return m;
    };
    let r = rest;
    let head = '';
    let sep = SEP_AFTER_CARD.exec(r)?.[0] ?? '';
    const exp = EXPIRY_AFTER_CARD.exec(r.slice(sep.length));
    if (exp) {
      head += sep + take('[EXPIRY REDACTED]');
      r = r.slice(sep.length + exp[0].length);
      sep = SEP_AFTER_CARD.exec(r)?.[0] ?? '';
    }
    // after an expiry, a 3–4 digit code is the security code even when words follow ("12/26 123 thanks"); without an
    // expiry an unlabelled number after a card is not a code (review #18 — never consumed)
    const code = exp ? /^\d{3,4}(?![\d/.,:])/.exec(r.slice(sep.length)) : null;
    if (code) {
      head += sep + take('[CVV REDACTED]');
      r = r.slice(sep.length + code[0].length);
    }
    return head + r;
  };
  /** A card that ends line `n`: an unlabelled expiry (and code) at the start of the next line is removed too. */
  const expiryOnNextLine = (ls: string[], n: number, withheld = false) => {
    const next = ls[n + 1] ?? '';
    if (EXPIRY_AFTER_CARD.test(next.replace(/^(?:[^\S\n]|\p{Cf})*/u, '')))
      ls[n + 1] = afterCard(next, withheld);
  };
  let out = text.replace(MRZ_RUN, (m) => {
    if ((m.match(/</g)?.length ?? 0) < 2) return m;
    hits.push({ kind: 'MRZ', marker: '[MRZ REDACTED]' });
    return '[MRZ REDACTED]';
  });
  // Card numbers first (a card next to a passport label is a card, not a passport number). A card over several lines
  // leaves its first line's prefix, blank continuation lines (page breaks kept) and the marker on its last line; a
  // line touched by a mixed chain is withheld whole, keeping only a "Label:" without digits.
  {
    const written = scanView(out, true);
    const scan = cardScan(
      written,
      scanView(out).split('\n'),
      digitGroups(written, written.split('\n'), listMarkers(out)),
    );
    const spans = scan.spans;
    const mixedLines = new Set(scan.mixedLines);
    const lineOf: number[] = [];
    for (let n = 0, off = 0, ls = out.split('\n'); n < ls.length; n++) {
      lineOf.push(off);
      off += (ls[n] ?? '').length + 1;
    }
    // (binary search: many spans on long input stay linear-logarithmic)
    const lineAt = (pos: number) => {
      let lo = 0;
      let hi = lineOf.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if ((lineOf[mid] ?? 0) <= pos) lo = mid;
        else hi = mid - 1;
      }
      return lo;
    };
    // Spans that share a line form one group. When any line of a group is withheld (a mixed chain touches it), every
    // line of every span in the group is withheld too — a span is never skipped with its other lines left raw
    // (review #17). Groups share no line, so one pass settles it.
    const lines = spans.map((sp) => [lineAt(sp.start), lineAt(sp.end)] as const);
    const held = new Set<number>();
    for (let a = 0; a < spans.length;) {
      let b = a;
      let last = lines[a]?.[1] ?? 0;
      while (b + 1 < spans.length && (lines[b + 1]?.[0] ?? 0) <= last)
        last = Math.max(last, lines[++b]?.[1] ?? 0);
      let mixed = false;
      for (let k = a; k <= b && !mixed; k++)
        for (let n = lines[k]?.[0] ?? 0; n <= (lines[k]?.[1] ?? -1); n++) if (mixedLines.has(n)) mixed = true;
      if (mixed)
        for (let k = a; k <= b; k++) {
          held.add(k);
          for (let n = lines[k]?.[0] ?? 0; n <= (lines[k]?.[1] ?? -1); n++) mixedLines.add(n);
        }
      a = b + 1;
    }
    let res = '';
    let pos = 0;
    for (const [k, sp] of spans.entries()) {
      if (held.has(k)) continue;
      const confirmed = sp.cls === 'CONFIRMED_SENSITIVE';
      const marker = confirmed ? '[CARD REDACTED]' : '[NUMBER WITHHELD]';
      const parts = out.slice(sp.start, sp.end).split('\n');
      res +=
        out.slice(pos, sp.start) +
        parts.map((part, k) => (k === parts.length - 1 ? marker : BLANK.test(part) ? part : '')).join('\n');
      pos = sp.end;
      hits.push({ kind: confirmed ? 'PAYMENT_CARD' : 'AMBIGUOUS_NUMERIC_CHAIN', marker });
    }
    out = res + out.slice(pos);
    if (mixedLines.size) {
      const ls = out.split('\n');
      for (const n of mixedLines) {
        const label = /^[^\S\n]*([^:：\d\n]{1,40})[:：]/u.exec(ls[n] ?? '')?.[0] ?? '';
        ls[n] = `${label}${label ? ' ' : ''}${LINE_WITHHELD}`;
        hits.push({ kind: 'MIXED_NUMERIC_LINE', marker: LINE_WITHHELD });
      }
      out = ls.join('\n');
    }
  }
  {
    const ls = out.split('\n');
    for (let n = 0; n < ls.length; n++) {
      const line = ls[n] ?? '';
      if (!line.includes('[CARD REDACTED]') && !line.includes('[NUMBER WITHHELD]')) continue;
      ls[n] = line.replace(
        /(\[CARD REDACTED\]|\[NUMBER WITHHELD\])((?:(?!\[CARD REDACTED\]|\[NUMBER WITHHELD\])[^\n])*)/g,
        (_m, marker: string, rest: string) => marker + afterCard(rest, marker === '[NUMBER WITHHELD]'),
      );
      // a card that ends its line: an unlabelled expiry (and code) at the start of the next line
      const end = /(\[CARD REDACTED\]|\[NUMBER WITHHELD\])[\s\p{Cf}]*$/u.exec(line);
      if (end) expiryOnNextLine(ls, n, end[1] === '[NUMBER WITHHELD]');
    }
    out = ls.join('\n');
  }
  const redactTokens = (segment: string) =>
    segment.replace(PASSPORT_TOKEN, (m) => {
      if (!isPassportLike(m)) return m;
      hits.push({ kind: 'PASSPORT_NUMBER', marker: '[PASSPORT REDACTED]' });
      return '[PASSPORT REDACTED]';
    });
  const lines = out.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    PASSPORT_LABEL.lastIndex = 0;
    const m = PASSPORT_LABEL.exec(line);
    if (!m) continue;
    const head = line.slice(0, m.index + m[0].length);
    const rest = line.slice(m.index + m[0].length);
    // The label's value ends at the next sentence ("Passport copies attached. Arrival 2026-11-03 …").
    const cut = /[.;!?]\s|\s{3,}/.exec(rest);
    const valuePart = cut ? rest.slice(0, cut.index) : rest;
    const before = hits.length;
    lines[i] = head + redactTokens(valuePart) + rest.slice(valuePart.length);
    // Continuation after the label: list lines ("1) …", "- …"), table rows when the label line is a table header
    // (| or tab separated), and passenger rows (names + passport-like tokens only); the single next line when the
    // label line carried no value. Scope ends at the first line that is none of these (e.g. "Arrival on …").
    const table = /[|\t]/.test(line);
    let j = i + 1;
    // A PDF page break between label and value is not an end of scope.
    while (j < lines.length && (lines[j] ?? '').trim() === '' && (lines[j] ?? '').includes('\f')) j++;
    // a label that carried no value may be followed by up to two blank lines before the value (forms, PDF copy)
    if (hits.length === before)
      for (let b = 0; b < 2 && j < lines.length && (lines[j] ?? '').trim() === ''; b++) j++;
    let extended = false;
    for (; j < lines.length; j++) {
      const next = lines[j] ?? '';
      const inScope =
        !isOtherField(next) && (LIST_LINE.test(next) || (table && /[|\t]/.test(next)) || isPersonRow(next));
      if (!inScope) break;
      lines[j] = redactTokens(next);
      extended = true;
    }
    if (
      !extended &&
      hits.length === before &&
      j < lines.length &&
      (lines[j] ?? '').trim() &&
      !isOtherField(lines[j] ?? '')
    ) {
      lines[j] = redactTokens(lines[j] ?? '');
      j++;
    }
    i = j - 1;
  }
  out = lines.join('\n');
  // Card security codes are never kept; expiry dates are removed on lines that carried a card number.
  out = out.replace(CVV, (_m, label: string, sep: string) => {
    hits.push({ kind: 'PAYMENT_CARD', marker: '[CVV REDACTED]' });
    return `${label}${sep}[CVV REDACTED]`;
  });
  // Expiry dates on a card line and on the two lines after it — also after a withheld possible card or line (a card
  // and its expiry are never kept together; there the expiry is withheld with it, not confirmed).
  const ls2 = out.split('\n');
  const near = (n: number, marker: string) => [0, 1, 2].some((d) => (ls2[n - d] ?? '').includes(marker));
  out = ls2
    .map((l, n) => {
      const confirmed = near(n, '[CARD REDACTED]');
      if (!confirmed && !near(n, WITHHELD) && !near(n, LINE_WITHHELD)) return l;
      return l.replace(EXPIRY, (_m, label: string, sep: string) => {
        hits.push({
          kind: confirmed ? 'PAYMENT_CARD' : 'AMBIGUOUS_NUMERIC_CHAIN',
          marker: '[EXPIRY REDACTED]',
        });
        return `${label}${sep}[EXPIRY REDACTED]`;
      });
    })
    .join('\n');
  // An unlabelled security code directly after a removed expiry ("exp [EXPIRY REDACTED] 123").
  out = out.replace(/\[EXPIRY REDACTED\]([^\n]*)/g, (_m, rest: string) => {
    const sep = SEP_AFTER_CARD.exec(rest)?.[0] ?? '';
    const code = CVV_AFTER_CARD.exec(rest.slice(sep.length));
    if (!code) return `[EXPIRY REDACTED]${rest}`;
    hits.push({ kind: 'PAYMENT_CARD', marker: '[CVV REDACTED]' });
    return `[EXPIRY REDACTED]${sep}[CVV REDACTED]${rest.slice(sep.length + code[0].length)}`;
  });
  // Locate each marker in the sanitized text (safe span; the value itself is gone).
  const detections: SensitiveDetection[] = [];
  // Markers of one kind are interchangeable: the n-th hit of a marker gets the n-th occurrence in the text.
  const cursor: Record<string, number> = {};
  for (const h of [...hits].sort((x, y) => (x.marker < y.marker ? -1 : x.marker > y.marker ? 1 : 0))) {
    const at = out.indexOf(h.marker, cursor[h.marker] ?? 0);
    cursor[h.marker] = at + h.marker.length;
    const ambiguous = h.kind === 'AMBIGUOUS_NUMERIC_CHAIN' || h.kind === 'MIXED_NUMERIC_LINE';
    detections.push({
      fieldType: h.kind,
      action: ambiguous ? 'WITHHELD' : 'EXCLUDED',
      reason: ambiguous
        ? 'SENSITIVE_NUMERIC_AMBIGUITY'
        : h.kind === 'PAYMENT_CARD'
          ? 'PII_POLICY_VIOLATION'
          : 'SENSITIVE_EXCLUDED_FIELD',
      policyVersion: SENSITIVE_POLICY_VERSION,
      ...(at >= 0 ? { start: at, end: at + h.marker.length } : {}),
    });
  }
  return {
    text: out,
    detections,
    passportPresent: hits.some((h) => h.kind === 'PASSPORT_NUMBER' || h.kind === 'MRZ'),
    cardPresent: hits.some((h) => h.kind === 'PAYMENT_CARD'),
    ambiguousPresent: hits.some(
      (h) => h.kind === 'AMBIGUOUS_NUMERIC_CHAIN' || h.kind === 'MIXED_NUMERIC_LINE',
    ),
  };
}

const WITHHELD = '[NUMBER WITHHELD]';
const LINE_WITHHELD = '[LINE WITHHELD]';
/**
 * Where possible card numbers were withheld (a number, or a whole line that could not be separated cleanly): 1-based
 * line and the line's "Label:" (no digits) — never the value.
 */
export function sensitiveReview(sanitizedText: string): SensitiveReviewEntry[] {
  const out: SensitiveReviewEntry[] = [];
  sanitizedText.split('\n').forEach((line, i) => {
    const label = /^\s*([^:\d]{1,40}):/u.exec(line)?.[1]?.trim();
    const entry = (fieldType: SensitiveReviewEntry['fieldType']) =>
      out.push({
        fieldType,
        reason: 'SENSITIVE_NUMERIC_AMBIGUITY',
        line: i + 1,
        ...(label ? { label } : {}),
      });
    for (let k = line.indexOf(WITHHELD); k >= 0; k = line.indexOf(WITHHELD, k + WITHHELD.length))
      entry('AMBIGUOUS_NUMERIC_CHAIN');
    if (line.includes(LINE_WITHHELD)) entry('MIXED_NUMERIC_LINE');
  });
  return out;
}
