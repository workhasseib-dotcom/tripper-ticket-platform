/** Text normalization applied before anything is stored; evidence offsets always refer to the stored text. */

const DIGITS: Readonly<Record<string, string>> = Object.fromEntries([
  ...'٠١٢٣٤٥٦٧٨٩'.split('').map((d, i) => [d, String(i)]),
  ...'۰۱۲۳۴۵۶۷۸۹'.split('').map((d, i) => [d, String(i)]),
  ['٫', '.'],
  ['٬', ','],
]);

const LINE_END_TRIM = /^[\p{Zs}\t\v\f\p{Cf}]$/u;

/** Unicode decimal digits (Arabic-Indic, full-width, …) → ASCII, CRLF → LF, NBSP → space, trailing whitespace. */
export function normalizeText(input: string): string {
  return (
    input
      .replace(/\r\n?/g, '\n')
      .replace(/[\u00a0\u202f]/g, ' ')
      .replace(/[٠-٩۰-۹٫٬]/g, (c) => DIGITS[c] ?? c)
      // every other Unicode decimal digit (full-width, Devanagari, mathematical …) → ASCII
      .replace(/(?![0-9])\p{Nd}/gu, (c) => String(digitValue(c)))
      // trailing whitespace per line — Unicode spaces, tabs, form feeds and invisible format characters (FC-8) — in
      // linear time (a /\s+$/gm regex is quadratic on long blank runs). A blank line that carried a form feed keeps
      // it: a PDF page break.
      .split('\n')
      .map((l) => {
        let end = l.length;
        while (end > 0 && LINE_END_TRIM.test(l[end - 1] ?? '')) end--;
        return end === 0 && l.includes('\f') ? '\f' : l.slice(0, end);
      })
      .join('\n')
  );
}

/** Value of a Unicode decimal digit (decimal digits come in runs of ten starting at zero). */
export function digitValue(c: string): number {
  const cp = c.codePointAt(0) ?? 48;
  let start = cp;
  for (let k = 0; k < 60 && /\p{Nd}/u.test(String.fromCodePoint(start - 1)); k++) start--;
  return (cp - start) % 10;
}

export interface Line {
  readonly text: string;
  readonly start: number;
}

export function lines(text: string): Line[] {
  const out: Line[] = [];
  let start = 0;
  for (const t of text.split('\n')) {
    out.push({ text: t, start });
    start += t.length + 1;
  }
  return out;
}

/** Case-insensitive whole-word/phrase search that also works for Arabic (no \b for non-Latin letters). */
export function findPhrase(haystack: string, phrase: string): number {
  const h = haystack.toLowerCase();
  const p = phrase.toLowerCase();
  let from = 0;
  for (;;) {
    const i = h.indexOf(p, from);
    if (i < 0) return -1;
    const before = i === 0 ? '' : (h[i - 1] ?? '');
    const after = h[i + p.length] ?? '';
    const isWord = (c: string) => /[\p{L}\p{N}]/u.test(c);
    if (!isWord(before) && !isWord(after)) return i;
    from = i + 1;
  }
}
