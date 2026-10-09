/**
 * Deterministic extraction (UOI-1): labelled fields first ("Label: value", English and Arabic labels), then keyword-
 * anchored patterns in free text. Every value carries an evidence span in the stored text. Nothing is inferred
 * without evidence: no direction without a keyword or a route, no year that is not written, no currency that is
 * not written or owner-mapped.
 */
import type { TenantIntakeConfig } from './config.js';
import { readPax } from './pax.js';
import { findPhrase, lines } from './text.js';
import type {
  Evidence,
  ExtractedBooking,
  Field,
  FieldMethod,
  Intent,
  LegCandidate,
  Place,
  TransferDirection,
} from './types.js';
import { classifyPlace, DATE_TOKEN, parseDate, parseFlight, parseMoney, parseTime } from './values.js';

export const EXTRACTOR_VERSION = 'uoi1-deterministic-1';

type Key =
  | 'ref'
  | 'lead'
  | 'phone'
  | 'email'
  | 'adults'
  | 'children'
  | 'infants'
  | 'pax'
  | 'date'
  | 'time'
  | 'flight'
  | 'pickup'
  | 'dropoff'
  | 'hotel'
  | 'airport'
  | 'room'
  | 'type'
  | 'price'
  | 'currency'
  | 'status'
  | 'vehicle'
  | 'passport'
  | 'notes'
  | 'tour'
  | 'check_in'
  | 'check_out'
  | 'nights'
  | 'provider'
  | 'arr_date'
  | 'arr_time'
  | 'arr_flight'
  | 'dep_date'
  | 'dep_flight'
  | 'flight_time'
  | 'pickup_time'
  | 'record_date'
  | 'policy'
  | 'subject'
  | 'mail_header';

const LABELS: Readonly<Record<Key, readonly string[]>> = {
  ref: [
    'booking ref',
    'booking reference',
    'booking id',
    'booking no',
    'booking number',
    'reference',
    'ref',
    'order id',
    'order',
    'order number',
    'order no',
    'confirmation number',
    'confirmation no',
    'voucher',
    'voucher no',
    'رقم الحجز',
    'كود الحجز',
    'رقم الطلب',
  ],
  lead: [
    'lead name',
    'lead guest',
    'lead passenger',
    'lead traveller',
    'lead traveler',
    'guest name',
    'passenger name',
    'client name',
    'customer name',
    'customer',
    'guest',
    'name',
    'الاسم',
    'اسم العميل',
    'اسم الضيف',
    'العميل',
  ],
  phone: [
    'phone',
    'mobile',
    'tel',
    'telephone',
    'whatsapp',
    'contact number',
    'رقم الهاتف',
    'الموبايل',
    'التليفون',
    'رقم التليفون',
  ],
  email: ['email', 'e-mail', 'mail', 'البريد', 'الإيميل', 'الايميل'],
  adults: ['adults', 'adult', 'بالغين', 'كبار', 'البالغين'],
  children: ['children', 'child', 'kids', 'أطفال', 'اطفال', 'الأطفال'],
  infants: ['infants', 'infant', 'babies', 'رضع', 'الرضع'],
  pax: [
    'pax',
    'passengers',
    'persons',
    'people',
    'no of pax',
    'number of passengers',
    'guests',
    'عدد الأفراد',
    'عدد الافراد',
    'عدد الركاب',
    'الأفراد',
    'الافراد',
    'عدد الأشخاص',
  ],
  date: [
    'date',
    'service date',
    'pickup date',
    'pick up date',
    'transfer date',
    'tour date',
    'التاريخ',
    'تاريخ الخدمة',
    'اليوم',
  ],
  // A bare "Time" may be pickup or flight time (resolved only when deterministic); pickup labels are explicit.
  time: ['time', 'service time', 'الوقت', 'الساعة', 'الميعاد', 'ميعاد'],
  pickup_time: [
    'pickup time',
    'pick up time',
    'pick-up time',
    'collection time',
    'collection',
    'meeting time',
    'ميعاد الاستلام',
    'وقت الاستلام',
    'موعد الاستلام',
  ],
  flight: ['flight', 'flight no', 'flight number', 'رقم الرحلة', 'الطيران', 'رقم الطيران'],
  pickup: [
    'pickup',
    'pick up',
    'pick-up',
    'from',
    'pickup point',
    'pickup location',
    'pick up point',
    'من',
    'مكان الاستلام',
    'نقطة الاستلام',
  ],
  dropoff: [
    'dropoff',
    'drop off',
    'drop-off',
    'to',
    'destination',
    'drop off point',
    'إلى',
    'الى',
    'الوجهة',
    'مكان التوصيل',
  ],
  hotel: ['hotel', 'accommodation', 'hotel name', 'الفندق', 'فندق', 'اسم الفندق'],
  airport: ['airport', 'المطار', 'مطار'],
  room: ['room', 'room number', 'room no', 'رقم الغرفة', 'الغرفة'],
  type: ['type', 'service type', 'transfer type', 'direction', 'service', 'النوع', 'نوع الخدمة', 'الخدمة'],
  price: [
    'price',
    'total',
    'amount',
    'total price',
    'cost',
    'rate',
    'net',
    'net price',
    'net rate',
    'السعر',
    'المبلغ',
    'الإجمالي',
    'الاجمالي',
    'التكلفة',
  ],
  currency: ['currency', 'العملة'],
  status: ['status', 'booking status', 'order status', 'الحالة', 'حالة الحجز'],
  vehicle: ['vehicle', 'car', 'car type', 'vehicle type', 'car class', 'العربية', 'نوع السيارة', 'السيارة'],
  passport: ['passport', 'passport no', 'passport number', 'رقم الجواز', 'جواز السفر', 'الجواز'],
  notes: ['notes', 'remarks', 'special requests', 'comments', 'note', 'ملاحظات', 'ملاحظة'],
  tour: [
    'tour',
    'excursion',
    'tour name',
    'activity',
    'program',
    'programme',
    'product',
    'البرنامج',
    'الجولة',
  ],
  check_in: ['check-in', 'check in', 'checkin', 'تاريخ الدخول', 'الدخول'],
  check_out: ['check-out', 'check out', 'checkout', 'تاريخ الخروج', 'الخروج'],
  nights: ['nights', 'no of nights', 'ليالي', 'عدد الليالي'],
  provider: [
    'provider',
    'supplier',
    'source',
    'agency',
    'channel',
    'partner',
    'booked via',
    'المصدر',
    'الوكالة',
  ],
  arr_date: ['arrival date', 'arrival', 'date of arrival', 'تاريخ الوصول', 'الوصول'],
  arr_time: ['arrival time', 'landing time', 'eta', 'موعد الوصول', 'وقت الوصول', 'ميعاد الوصول'],
  arr_flight: ['arrival flight', 'inbound flight', 'رحلة الوصول', 'طيران الوصول'],
  dep_date: ['departure date', 'departure', 'date of departure', 'تاريخ المغادرة', 'المغادرة', 'تاريخ السفر'],
  // Flight times are never pickup times: a departure pickup time must be written as such ("Pickup time: …").
  flight_time: [
    'departure time',
    'flight time',
    'etd',
    'flight departure',
    'موعد المغادرة',
    'وقت المغادرة',
    'ميعاد الطيارة',
    'ميعاد الرحلة',
  ],
  // Dates of the record, not of the service.
  record_date: [
    'booking date',
    'order date',
    'created',
    'created at',
    'issued',
    'issue date',
    'date of issue',
    'date of booking',
    'sent',
    'received',
    'تاريخ الحجز',
    'تاريخ الإصدار',
  ],
  // Policy / terms text never sets intent or booking facts.
  policy: [
    'cancellation policy',
    'policy',
    'terms',
    'terms and conditions',
    'conditions',
    'سياسة الإلغاء',
    'الشروط',
  ],
  subject: ['subject', 'الموضوع'],
  mail_header: ['cc', 'bcc', 'reply-to'],
  dep_flight: [
    'departure flight',
    'outbound flight',
    'return flight',
    'رحلة المغادرة',
    'طيران المغادرة',
    'رحلة العودة',
  ],
};

const LABEL_INDEX = new Map<string, Key>(
  (Object.entries(LABELS) as [Key, readonly string[]][]).flatMap(([k, ls]) => ls.map((l) => [l, k] as const)),
);
const normLabel = (l: string) =>
  l
    .toLowerCase()
    .replace(/[.#*_]/g, ' ')
    .replace(/\(.*?\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const ARRIVAL_WORDS =
  /\b(arrival|arriving|arrive|arr|airport pick ?up|meet(?:ing)? at (?:the )?airport)\b|وصول|استقبال/iu;
const DEPARTURE_WORDS =
  /\b(departure|departing|depart|dep|to (?:the )?airport|drop(?:-| )?off at (?:the )?airport)\b|مغادرة|مغادره|توصيل (?:لل|ا)مطار/iu;
const ROUND_TRIP_WORDS =
  /\b(round ?trip|return transfer|both ways|two ways|arrival (?:and|&) departure)\b|ذهاب (?:و ?)?عودة|ذهاب و عوده|رايح جاي/iu;
/** Units that make a number a count, not an amount ("4 pax", "3 nights", "2 cars"). */
const COUNT_UNIT =
  /^\s*(?:x\s*)?(?:pax|adults?|adl|adlts?|adts?|children|child|kids?|chd|infants?|inf|bab(?:y|ies)|persons?|pers|people|ppl|passengers?|travell?ers?|guests?|nights?|days?|cars?|vehicles?|vans?|buses?|transfers?|legs?|rooms?|seats?|bags?|pieces?|hours?|hrs?|أفراد|افراد|فرد|بالغين|بالغ|كبار|أطفال|اطفال|طفل|رضع|رضيع|أشخاص|اشخاص|شخص|ركاب|نفر|أنفار|انفار|ليالي|ليلة|عربيات|عربية|غرف|взр(?:ослых|ослый|\.)?|реб(?:ёнок|енок|енка|\.)?|детей|дет\.?|чел(?:овек)?\.?|мест)(?![\p{L}\p{N}])/iu;
const PRICE_WORDS = /\b(price|total|amount|cost|rate|net)\b|السعر|المبلغ|الإجمالي|الاجمالي/iu;
/** Amounts that are not the booking price (deposits, commissions, tips, extras, fees …). */
const NON_PRICE =
  /\b(deposit|paid|prepaid|balance|commission|tips?|gratuity|extras?|supplements?|fees?|surcharges?|discount|refund|cash collected)\b|عربون|عمولة|بقشيش|خصم|مدفوع/iu;
// Intent only from imperative or status statements ("please cancel", "booking has been cancelled"); never from
// instructions or policy text ("To cancel this booking, contact …", "Amendment requests must be sent …").
const CANCEL_PHRASES =
  /\b(please cancel|kindly cancel|pls cancel|we (?:would like|want|need) to cancel|cancel(?:l)?ation request|request(?:ing)? (?:a |the )?cancel(?:l)?ation|(?:booking|reservation|order|transfer) (?:is|has been|was|got) cancel+ed)\b|(?:من فضلك|برجاء|رجاء|ياريت|ممكن) (?:إلغاء|الغاء)|تم (?:إلغاء|الغاء) (?:الحجز|الطلب|الترانسفير)/iu;
const AMEND_PHRASES =
  /\b(please (?:amend|change|modify|update)|kindly (?:amend|change|modify|update)|pls (?:amend|change)|amendment request|request(?:ing)? (?:an |the )?amendment|(?:booking|reservation|order|transfer) (?:is|has been|was) (?:changed|updated|amended|modified))\b|(?:من فضلك|برجاء|رجاء|ياريت|ممكن) (?:تعديل|تغيير)|تم (?:تعديل|تغيير) (?:الحجز|الميعاد|الموعد|الطلب)/iu;
const SUBJECT_CANCEL = /\b(cancel(?:l?ation|l?ed)?)\b|إلغاء|الغاء/iu;
const SUBJECT_AMEND = /\b(amend(?:ment|ed)?|modif(?:ied|ication)|changed?)\b|تعديل/iu;
const INTENT_EXCLUDE =
  /\b(to (?:cancel|amend|change|modify)|must|can be|may be|should be|could be|in order to|requests? (?:must|should|can|will))\b|للإلغاء|للالغاء|للتعديل/iu;

const CONDITIONAL =
  /\b(if|unless|in case|in the event|otherwise|policy|free of charge|no[- ]show)\b|لو |في حالة|إذا|اذا/iu;
const PICKUP_CTX = /(pick ?-?up(?:\s+time)?(?:\s+at)?|collect(?:ion)?(?:\s+at)?|استلام|الاستلام)\s*:?\s*$/iu;
const FLIGHT_CTX = /(flight|flt|رحلة|الرحلة|طيارة|الطيارة)[^,;،]*$/iu;
const FLIGHT_KEYWORD = /(?:flight|flt|رقم الرحلة|الرحلة|رحلة|الطيران|طيران|طيارة)/giu;
const FLIGHT_CODE =
  /(?<![A-Za-z0-9])([A-Za-z][A-Za-z0-9]|[0-9][A-Za-z])\s?-?(\d{1,4}[A-Za-z]?)(?![A-Za-z0-9])/g;

/**
 * Flight codes only within 30 characters after a flight keyword, with times removed first ("flight at 18:00" is not
 * a flight number), and never a common word as the airline code (`parseFlight` refuses at/on/is/no/…).
 */
function keyedFlights(rest: string): { code: string; index: number; length: number }[] {
  const noTimes = rest.replace(/\d{1,2}[:.]\d{2}(?:\s*[ap]m)?|\d{1,2}\s*[ap]m/gi, (m) =>
    ' '.repeat(m.length),
  );
  const out: { code: string; index: number; length: number }[] = [];
  for (const k of noTimes.matchAll(FLIGHT_KEYWORD)) {
    const from = (k.index ?? 0) + k[0].length;
    const window = noTimes.slice(from, from + 30);
    for (const c of window.matchAll(FLIGHT_CODE)) {
      const code = parseFlight(`${c[1] ?? ''}${c[2] ?? ''}`);
      if (!code) continue;
      // "flight MS 2 adults", "flight BA 3 pax", "flight MS 2/11": a count, date or other number never completes a
      // code; with a space between code and digits, the digits must not be followed by a unit or date separator.
      const after = noTimes.slice(from + (c.index ?? 0) + c[0].length);
      if (COUNT_UNIT.test(after) || /^[/.-]\d/.test(after)) continue;
      // Short digits written apart from the code and followed by "+ / & / , / and / another number" are a count or a
      // time ("MS 2+1 pax", "MS 2, 2 adults", "MS 2 and 1 child", "MS 18 45"), never a flight number.
      const spaced = /\s|-/.test(c[0].slice((c[1] ?? '').length));
      if (spaced && (c[2] ?? '').length <= 2 && /^\s*[+&,/(]|^\s+and\b|^\s+\d|^\s+و\s*\d/iu.test(after))
        continue;
      out.push({ code, index: from + (c.index ?? 0), length: c[0].length });
      break;
    }
  }
  return out;
}
/** ISO 4217 codes recognized next to an amount (supported ones convert; others are flagged, never guessed). */
const ISO_CURRENCIES =
  'EUR|USD|GBP|EGP|SAR|AED|QAR|KWD|BHD|OMR|JOD|CHF|JPY|RUB|PLN|CZK|HUF|SEK|NOK|DKK|TRY|CAD|AUD|CNY|INR|ILS|UAH|RON';
/** A price for one unit (per person, per car, each …) is not a booking total. */
const PER_UNIT =
  /^\s*(?:\/\s*)?(?:per\s+(?:person|pax|adult|child|car|vehicle|way|leg|night|day|transfer)|pp\b|p\.p\.|each|للفرد|للشخص|للعربية|للسيارة)/iu;
const SERVICE_ANCHOR =
  /\b(transfer|pick ?-?up|tour|excursion|trip|service|activity)\b|ترانسفير|توصيل|جولة|خدمة/iu;

export interface ExtractContext {
  readonly artifactRef: string;
  readonly config: TenantIntakeConfig;
  readonly statusWords: Readonly<Record<string, 'NEW' | 'CONFIRMED' | 'AMEND' | 'CANCEL'>>;
  /** Page/row of a stored-text offset (PDF pages, spreadsheet rows). */
  readonly locate?: (offset: number) => { readonly page?: number; readonly row?: number };
}

interface MutLeg {
  /** A time stated without saying pickup or flight ("Time: 18:45"): resolved after all lines, never guessed. */
  genericTime?: { raw: string; s: number; e: number; method: FieldMethod };
  direction?: Field<TransferDirection>;
  date?: Field<string>;
  time?: Field<string>;
  flightTime?: Field<string>;
  ambiguousTime?: Field<string>;
  pickup?: Field<Place>;
  dropoff?: Field<Place>;
  flight?: Field<string>;
}

const CONF: Readonly<Record<FieldMethod, number>> = {
  STRUCTURED: 1,
  OPERATOR: 1,
  LABELLED: 0.95,
  PATTERN: 0.8,
  ROUTE: 0.85,
  TENANT_RULE: 0.6,
  AI: 0.7,
};

export function extract(text: string, ctx: ExtractContext, passportPresent: boolean): ExtractedBooking {
  const ev = (start: number, end: number): Evidence => ({
    artifactRef: ctx.artifactRef,
    start,
    end,
    text: text.slice(start, end),
    ...(ctx.locate?.(start) ?? {}),
  });
  const field = <T>(
    value: T,
    method: FieldMethod,
    start: number,
    end: number,
    warnings?: string[],
  ): Field<T> => ({
    value,
    confidence: warnings?.length ? Math.min(CONF[method], 0.5) : CONF[method],
    method,
    evidence: ev(start, end),
    ...(warnings?.length ? { warnings } : {}),
  });

  const out: {
    -readonly [K in keyof ExtractedBooking]?: ExtractedBooking[K];
  } = {};
  const warnings: string[] = [];
  const unparsed: string[] = [];
  const legs: MutLeg[] = [];
  let current: MutLeg | undefined;
  let roomNumberPresent = false;
  let currencyHint: { code: string; start: number; end: number } | undefined;
  const pending: { raw: string; start: number; end: number; method: FieldMethod }[] = [];
  /** Lines that may carry the intent (no notes, policy text or conditional sentences). */
  const intentLines: string[] = [];
  let subjectLine = '';
  let labelledPriceIssue = false;

  const legFor = (
    d: TransferDirection | undefined,
    start: number,
    end: number,
    method: FieldMethod,
  ): MutLeg => {
    if (d) {
      const existing = legs.find((l) => l.direction?.value === d);
      if (existing) return (current = existing);
      const undirected = legs.find((l) => !l.direction);
      const leg = undirected ?? {};
      leg.direction = field(d, method, start, end);
      if (!undirected) legs.push(leg);
      return (current = leg);
    }
    if (!current) {
      current = {};
      legs.push(current);
    }
    return current;
  };
  const setLeg = <K extends Exclude<keyof MutLeg, 'genericTime' | 'ambiguousTime'>>(
    leg: MutLeg,
    k: K,
    f: MutLeg[K],
  ) => {
    const prev = leg[k];
    if (prev && f && JSON.stringify(prev.value) !== JSON.stringify(f.value)) {
      warnings.push(`conflicting_${String(k)}`);
      return;
    }
    if (!prev) leg[k] = f;
  };
  const setDate = (leg: MutLeg, raw: string, s: number, e: number, method: FieldMethod) => {
    const r = parseDate(raw, ctx.config.dateOrder);
    if (r.ok) setLeg(leg, 'date', field(r.date, method, s, e));
    else warnings.push(`date_${r.reason}:${raw.trim()}`);
  };
  const setTime = (leg: MutLeg, raw: string, s: number, e: number, method: FieldMethod) => {
    const t = parseTime(raw);
    if (t) setLeg(leg, 'time', field(t, method, s, e));
    else warnings.push(`time_invalid:${raw.trim()}`);
  };
  const setFlightTime = (leg: MutLeg, raw: string, s: number, e: number, method: FieldMethod) => {
    const t = parseTime(raw);
    if (t) setLeg(leg, 'flightTime', field(t, method, s, e));
    else warnings.push(`time_invalid:${raw.trim()}`);
  };
  const setFlight = (leg: MutLeg, raw: string, s: number, e: number, method: FieldMethod) => {
    const f = parseFlight(raw);
    if (f) setLeg(leg, 'flight', field(f, method, s, e));
    else warnings.push(`flight_invalid:${raw.trim()}`);
  };
  // Passenger counts (FC-7): deterministic or absent. A role stated with two different values in the item, or read
  // ambiguously anywhere, gets no count and the warning `pax_ambiguous:<role>` (operator correction) — never a guess.
  const paxAmbiguous = new Set<'adults' | 'children' | 'infants' | 'paxTotal'>();
  const setPax = (
    key: 'adults' | 'children' | 'infants' | 'paxTotal',
    n: number,
    s: number,
    e: number,
    method: FieldMethod,
    fieldWarnings?: string[],
  ) => {
    if (paxAmbiguous.has(key)) return;
    const prev = out[key];
    if (prev === undefined) out[key] = field(n, method, s, e, fieldWarnings);
    else if (prev.value !== n) markPaxAmbiguous(key);
  };
  const markPaxAmbiguous = (key: 'adults' | 'children' | 'infants' | 'paxTotal') => {
    if (paxAmbiguous.has(key)) return;
    paxAmbiguous.add(key);
    Reflect.deleteProperty(out, key);
    warnings.push(`pax_ambiguous:${key}`);
  };
  // every pax count — roles and totals, "2+1 pax" sums included — comes from the FC-7 parser (review #17: no other
  // pattern may extract a passenger count)
  const scanPax = (value: string, base: number, method: FieldMethod) => {
    const r = readPax(value);
    for (const c of r.counts)
      setPax(
        c.role,
        c.value,
        base + c.start,
        base + c.end,
        method,
        c.sum ? ['pax_split_unknown'] : undefined,
      );
    for (const role of r.ambiguous) markPaxAmbiguous(role);
  };

  for (const line of lines(text)) {
    const t = line.text;
    if (!t.trim()) continue;
    // "Label: value" — the line's leading whitespace / bullet is cut off first (no unbounded quantifiers next to each
    // other: a regex with leading \s* was cubic on long indents).
    const lead = (/^[-*•]?/.exec(t.trimStart())?.[0].length ?? 0) + (t.length - t.trimStart().length);
    const body = t.slice(lead).trimStart();
    const bodyAt = t.length - body.length;
    const lm = /[:：]/.test(body)
      ? /^([^:：\n]{1,40}?)[^\S\n]*[:：][^\S\n]*(\S(?:.*\S)?)\s*$/u.exec(body)
      : null;
    const key = lm ? LABEL_INDEX.get(normLabel(lm[1] ?? '')) : undefined;
    if (lm && key) {
      const value = lm[2] ?? '';
      const vs = line.start + t.indexOf(value, bodyAt + (lm[1] ?? '').length);
      const ve = vs + value.length;
      const L: FieldMethod = 'LABELLED';
      switch (key) {
        case 'ref':
          out.externalBookingId ??= field(value.trim(), L, vs, ve);
          break;
        case 'lead':
          out.leadName ??= field(value.trim(), L, vs, ve);
          break;
        case 'phone':
          out.phone ??= field(value.replace(/[^\d+]/g, ''), L, vs, ve);
          break;
        case 'email':
          out.email ??= field(value.trim().toLowerCase(), L, vs, ve);
          break;
        case 'adults':
        case 'children':
        case 'infants':
        case 'pax': {
          const n = /^\d{1,3}$/.exec(value.trim());
          if (n) setPax(key === 'pax' ? 'paxTotal' : key, Number(n[0]), vs, ve, L);
          // "Adults: 3 children 1": the label is read with the rest of its line
          else if (key === 'pax') scanPax(value, vs, L);
          else scanPax(t, line.start, L);
          break;
        }
        case 'date':
          setDate(legFor(undefined, vs, ve, L), value, vs, ve, L);
          break;
        case 'pickup_time':
          setTime(legFor(undefined, vs, ve, L), value, vs, ve, L);
          break;
        case 'time': {
          const leg = legFor(undefined, vs, ve, L);
          if (leg.genericTime && parseTime(leg.genericTime.raw) !== parseTime(value))
            warnings.push('conflicting_time');
          leg.genericTime ??= { raw: value, s: vs, e: ve, method: L };
          break;
        }
        case 'flight':
          setFlight(legFor(undefined, vs, ve, L), value, vs, ve, L);
          break;
        case 'arr_date':
        case 'dep_date':
        case 'arr_time':
        case 'arr_flight':
        case 'dep_flight': {
          const d: TransferDirection = key.startsWith('arr') ? 'ARRIVAL' : 'DEPARTURE';
          const ls = line.start + t.indexOf(lm[1] ?? '');
          const leg = legFor(d, ls, ls + (lm[1] ?? '').length, L);
          if (key.endsWith('date')) {
            // "Arrival: 03/11/2026 10:20" — a date and possibly a time in one value (no flight guessing here)
            const dm = new RegExp(DATE_TOKEN.source, 'iu').exec(value);
            if (dm) setDate(leg, dm[0], vs + dm.index, vs + dm.index + dm[0].length, L);
            const rest = dm
              ? value.slice(0, dm.index) + ' '.repeat(dm[0].length) + value.slice(dm.index + dm[0].length)
              : value;
            const tm = /(?<![\d.,])(\d{1,2}:\d{2}(?:\s*[ap]m)?)(?!\d)/i.exec(rest);
            // "Arrival: <date> <time>" is the arrival time; "Departure: <date> <time>" may be pickup or flight → generic
            if (tm && d === 'ARRIVAL')
              setTime(leg, tm[1] ?? '', vs + tm.index, vs + tm.index + tm[0].length, L);
            else if (tm)
              leg.genericTime ??= {
                raw: tm[1] ?? '',
                s: vs + tm.index,
                e: vs + tm.index + tm[0].length,
                method: L,
              };
          } else if (key === 'arr_time') setTime(leg, value, vs, ve, L);
          else setFlight(leg, value, vs, ve, L);
          break;
        }
        case 'flight_time':
          setFlightTime(legFor(current?.direction?.value, vs, ve, L), value, vs, ve, L);
          break;
        case 'record_date':
        case 'policy':
        case 'mail_header':
          break;
        case 'subject':
          subjectLine = value;
          break;
        case 'pickup':
          setLeg(legFor(undefined, vs, ve, L), 'pickup', field(classifyPlace(value, ctx.config), L, vs, ve));
          break;
        case 'dropoff':
          setLeg(legFor(undefined, vs, ve, L), 'dropoff', field(classifyPlace(value, ctx.config), L, vs, ve));
          break;
        case 'hotel':
          out.hotel ??= field(classifyPlace(value, ctx.config, 'HOTEL'), L, vs, ve);
          break;
        case 'airport':
          pending.push({ raw: value, start: vs, end: ve, method: L });
          break;
        case 'room':
          roomNumberPresent = value.trim().length > 0;
          break;
        case 'type': {
          if (ROUND_TRIP_WORDS.test(value)) out.roundTripMarker = field(true, L, vs, ve);
          else if (ARRIVAL_WORDS.test(value)) legFor('ARRIVAL', vs, ve, L);
          else if (DEPARTURE_WORDS.test(value)) legFor('DEPARTURE', vs, ve, L);
          else if (/\b(point[- ]to[- ]point|inter[- ]?hotel|city transfer)\b/i.test(value))
            legFor('POINT_TO_POINT', vs, ve, L);
          break;
        }
        case 'price': {
          const labelCurrency = /\(([A-Za-z]{3})\)/.exec(lm[1] ?? '')?.[1];
          const p = parseMoney(value, ctx.config, labelCurrency ?? currencyHint?.code);
          if (NON_PRICE.test(value) || NON_PRICE.test(lm[1] ?? '')) {
            warnings.push(`amount_not_price:${value.trim()}`);
            break;
          }
          if (
            p.ok &&
            /\b(per\s+(?:person|pax|adult|child|car|vehicle|way|leg|night|day)|pp|p\.p\.|each)\b|للفرد|للشخص/iu.test(
              value,
            )
          ) {
            out.priceIssue = { reason: 'per_unit_price', evidence: ev(vs, ve) };
            break;
          }
          if (p.ok)
            out.price = field(
              { amountMinor: p.amountMinor, currency: p.currency, original: p.original },
              L,
              vs,
              ve,
            );
          else {
            out.priceIssue = { reason: p.reason, evidence: ev(vs, ve) };
            labelledPriceIssue = true;
          }
          break;
        }
        case 'currency':
          currencyHint = { code: value.trim(), start: vs, end: ve };
          break;
        case 'status':
          out.statusRaw ??= field(value.trim(), L, vs, ve);
          break;
        case 'vehicle':
          out.vehicle ??= field(value.trim(), L, vs, ve);
          break;
        case 'passport':
          break; // value already redacted; presence is recorded from redaction
        case 'notes':
          out.notes ??= field(value.trim(), L, vs, ve);
          break;
        case 'tour':
          out.productHint ??= field(value.trim(), L, vs, ve);
          break;
        case 'check_in':
        case 'check_out': {
          const r = parseDate(value, ctx.config.dateOrder);
          if (r.ok) {
            const stay = { ...(out.stay ?? {}) };
            stay[key === 'check_in' ? 'checkIn' : 'checkOut'] = field(r.date, L, vs, ve);
            out.stay = stay;
          } else warnings.push(`date_${r.reason}:${value.trim()}`);
          break;
        }
        case 'nights': {
          const n = /^\d{1,3}$/.exec(value.trim());
          if (n) out.stay = { ...(out.stay ?? {}), nights: field(Number(n[0]), L, vs, ve) };
          break;
        }
        case 'provider':
          out.providerLabel ??= field(value.trim(), L, vs, ve);
          break;
      }
      continue;
    }

    // Free text: keyword-anchored patterns only.
    const P: FieldMethod = 'PATTERN';
    let used = false;
    const conditional = CONDITIONAL.test(t);
    if (!conditional && !INTENT_EXCLUDE.test(t)) intentLines.push(t);
    if (ROUND_TRIP_WORDS.test(t)) {
      const m = ROUND_TRIP_WORDS.exec(t);
      out.roundTripMarker ??= field(
        true,
        P,
        line.start + (m?.index ?? 0),
        line.start + (m?.index ?? 0) + (m?.[0].length ?? 0),
      );
      used = true;
    }
    const am = ARRIVAL_WORDS.exec(t);
    const dm = DEPARTURE_WORDS.exec(t);
    let direction: TransferDirection | undefined;
    let dirMatch: RegExpExecArray | null = null;
    if (am && !dm) [direction, dirMatch] = ['ARRIVAL', am];
    else if (dm && !am) [direction, dirMatch] = ['DEPARTURE', dm];
    else if (am && dm) warnings.push('both_directions_in_one_line');

    let rest = t;
    const dates: { raw: string; i: number }[] = [];
    for (const m of t.matchAll(DATE_TOKEN)) {
      if (/^\d{1,2}[.]\d{2}$/.test(m[0])) continue; // 45.00 is an amount, not a date
      dates.push({ raw: m[0], i: m.index ?? 0 });
      rest = rest.slice(0, m.index) + ' '.repeat(m[0].length) + rest.slice((m.index ?? 0) + m[0].length);
    }
    const times = [
      ...rest.matchAll(/(?<![\d.,])(\d{1,2}:\d{2}(?:\s*(?:am|pm))?|\d{1,2}\s*(?:am|pm))(?!\d)/gi),
    ];
    const flights = keyedFlights(rest);
    const route =
      /\bfrom\s+(.+?)\s+to\s+(.+?)(?=\s+(?:on|at|for|with|flight)\b|[,;]|\.(?:\s|$)|$)/i.exec(t) ??
      /من\s+(.+?)\s+(?:إلى|الى)\s+(.+?)(?=[,،;]|$)/u.exec(t);
    // Dates and times attach to a leg only when anchored: a direction word, a route, a service word, a flight
    // keyword, or the leg the previous lines opened. Never on policy/conditional sentences.
    const anchored =
      !conditional && (!!direction || !!route || SERVICE_ANCHOR.test(t) || flights.length > 0 || !!current);
    if (
      !conditional &&
      (direction || route || (anchored && (dates.length || times.length || flights.length)))
    ) {
      const ls = line.start + (dirMatch?.index ?? 0);
      const leg = legFor(direction, ls, ls + (dirMatch?.[0].length ?? 0), P);
      // Several dates on one line ("Booked on 1 Oct, arrival 12 Oct") → none is chosen.
      for (const d of dates.length === 1 ? dates : [])
        setDate(leg, d.raw, line.start + d.i, line.start + d.i + d.raw.length, P);
      if (dates.length > 1) warnings.push('several_dates_in_one_line');
      // Pickup time vs flight time: a time right after "pick up" is the pickup time; a time after a flight mention
      // is the flight time; several unanchored times are not chosen between.
      const ctxOf = (m: RegExpMatchArray) => t.slice(Math.max(0, (m.index ?? 0) - 30), m.index ?? 0);
      const pickupTimes = times.filter((m) => PICKUP_CTX.test(ctxOf(m)));
      const flightTimes = times.filter(
        (m) => !PICKUP_CTX.test(ctxOf(m)) && FLIGHT_CTX.test(ctxOf(m).split(/[,;،]/).pop() ?? ''),
      );
      const plain = times.filter((m) => !pickupTimes.includes(m) && !flightTimes.includes(m));
      const legDir = leg.direction?.value;
      const put = (m: RegExpMatchArray, as: 'time' | 'flightTime') => {
        const s0 = line.start + (m.index ?? 0);
        if (as === 'time') setTime(leg, m[1] ?? '', s0, s0 + m[0].length, P);
        else setFlightTime(leg, m[1] ?? '', s0, s0 + m[0].length, P);
      };
      if (pickupTimes[0]) put(pickupTimes[0], 'time');
      for (const m of flightTimes.slice(0, 1))
        put(m, legDir === 'ARRIVAL' && !pickupTimes.length ? 'time' : 'flightTime');
      if (!pickupTimes.length && !flightTimes.length && plain.length === 1 && plain[0]) {
        const s0 = line.start + (plain[0].index ?? 0);
        leg.genericTime ??= { raw: plain[0][1] ?? '', s: s0, e: s0 + plain[0][0].length, method: P };
      }
      if (plain.length > 1 || (plain.length && (pickupTimes.length || flightTimes.length)))
        warnings.push('several_times_in_one_line');
      for (const f of flights.slice(0, 1))
        setFlight(leg, f.code, line.start + f.index, line.start + f.index + f.length, P);
      if (route) {
        const fromText = route[1] ?? '';
        const toText = route[2] ?? '';
        const fs0 = line.start + t.indexOf(fromText, route.index);
        const ts0 = line.start + t.indexOf(toText, route.index + fromText.length);
        setLeg(leg, 'pickup', field(classifyPlace(fromText, ctx.config), P, fs0, fs0 + fromText.length));
        setLeg(leg, 'dropoff', field(classifyPlace(toText, ctx.config), P, ts0, ts0 + toText.length));
      }
      used = true;
    } else if (dates.length || times.length) warnings.push('unanchored_date_or_time');
    const before = { ...out };
    if (!conditional) scanPax(t, line.start, P);
    if (Object.keys(out).length !== Object.keys(before).length) used = true;
    // Prices: an amount next to a currency code/symbol/owner-confirmed word, or after a price word.
    if (!out.price && !out.priceIssue && !conditional) {
      const words = Object.keys(ctx.config.currencySymbols).map((w) =>
        w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      );
      const cur = [`(?:${ISO_CURRENCIES})(?![A-Za-z])`, '[€$£]', ...words].join('|');
      const adj = new RegExp(
        // (an amount before a currency starts at the beginning of a digit run: linear, not quadratic, on long runs)
        `(?:(?:${cur})\\s?\\d[\\d.,]*\\d|(?:${cur})\\s?\\d|(?<![\\d.,])\\d[\\d.,]*\\s?(?:${cur}))`,
        'u',
      );
      const masked = t.replace(DATE_TOKEN, (d) => ' '.repeat(d.length));
      let pm = adj.exec(masked);
      const priced = PRICE_WORDS.exec(masked);
      if (!pm && priced) {
        const after = /\d[\d.,]*/.exec(masked.slice(priced.index + priced[0].length));
        const unitFollows =
          after &&
          COUNT_UNIT.test(masked.slice(priced.index + priced[0].length + after.index + after[0].length));
        if (after && unitFollows) {
          // "Total 4 pax", "Net 2 cars": a count, never an amount
          used = true;
        } else if (after)
          pm = Object.assign([after[0]], {
            index: priced.index + priced[0].length + after.index,
            input: masked,
            groups: undefined,
          }) as unknown as RegExpExecArray;
      }
      if (pm && (NON_PRICE.test(t) || !PRICE_WORDS.test(masked))) {
        // An amount on a line without a price word, or a deposit/commission/tip/extra/fee, is never the booking
        // price: it is kept as a warning for the reviewer.
        warnings.push(
          `${NON_PRICE.test(t) ? 'amount_not_price' : 'amount_without_price_word'}:${pm[0].trim()}`,
        );
        used = true;
      } else if (pm) {
        const s0 = line.start + pm.index;
        const p = parseMoney(pm[0], ctx.config, currencyHint?.code);
        if (p.ok && PER_UNIT.test(t.slice(pm.index + pm[0].length, pm.index + pm[0].length + 25)))
          out.priceIssue = { reason: 'per_unit_price', evidence: ev(s0, s0 + pm[0].length) };
        else if (p.ok)
          out.price = field(
            { amountMinor: p.amountMinor, currency: p.currency, original: p.original },
            P,
            s0,
            s0 + pm[0].length,
          );
        else out.priceIssue = { reason: p.reason, evidence: ev(s0, s0 + pm[0].length) };
        used = true;
      }
    }
    if (!used) unparsed.push(t.trim());
  }

  // Price that was written before its currency label.
  // Only a labelled price is paired with a separate "Currency:" label — never a free-text number.
  if (!out.price && out.priceIssue?.reason === 'missing_currency' && currencyHint && labelledPriceIssue) {
    const raw = out.priceIssue.evidence.text;
    const p = parseMoney(`${raw} ${currencyHint.code}`, ctx.config);
    if (p.ok) {
      out.price = field(
        { amountMinor: p.amountMinor, currency: p.currency, original: `${raw} ${currencyHint.code}` },
        'LABELLED',
        out.priceIssue.evidence.start,
        out.priceIssue.evidence.end,
      );
      delete out.priceIssue;
    }
  }

  // Structural rules (documented in EXTRACTION-CONTRACT.md): an arrival ends at the hotel, a departure starts there.
  for (const leg of legs) {
    const d = leg.direction?.value;
    const hotel = out.hotel;
    if (hotel && d === 'ARRIVAL' && !leg.dropoff)
      leg.dropoff = { ...hotel, method: 'ROUTE', confidence: CONF.ROUTE };
    if (hotel && d === 'DEPARTURE' && !leg.pickup)
      leg.pickup = { ...hotel, method: 'ROUTE', confidence: CONF.ROUTE };
    for (const a of pending) {
      const place = field(classifyPlace(a.raw, ctx.config), a.method, a.start, a.end);
      if (d === 'ARRIVAL' && !leg.pickup)
        leg.pickup = { ...place, value: { ...place.value, kind: 'AIRPORT' } };
      if (d === 'DEPARTURE' && !leg.dropoff)
        leg.dropoff = { ...place, value: { ...place.value, kind: 'AIRPORT' } };
    }
    // Direction from route evidence only: airport → elsewhere = arrival; elsewhere → airport = departure.
    if (!leg.direction && leg.pickup && leg.dropoff) {
      const from = leg.pickup.value.kind;
      const to = leg.dropoff.value.kind;
      const s = Math.min(leg.pickup.evidence?.start ?? 0, leg.dropoff.evidence?.start ?? 0);
      const e = Math.max(leg.pickup.evidence?.end ?? 0, leg.dropoff.evidence?.end ?? 0);
      const dir: TransferDirection | undefined =
        from === 'AIRPORT' && to !== 'AIRPORT'
          ? 'ARRIVAL'
          : from !== 'AIRPORT' && to === 'AIRPORT'
            ? 'DEPARTURE'
            : from !== 'AIRPORT' && to !== 'AIRPORT'
              ? 'POINT_TO_POINT'
              : undefined;
      if (dir)
        leg.direction = {
          ...field(dir, 'ROUTE', s, e),
          confidence: dir === 'POINT_TO_POINT' ? 0.7 : CONF.ROUTE,
        };
    }
  }

  // Generic times: an arrival's stated time is its arrival/meeting time; a point-to-point or flightless leg's stated
  // time is its pickup time; on a departure (or a leg of unknown direction that has a flight) a bare time may be the
  // pickup or the flight time → AMBIGUOUS_TIME, assigned to neither (review required).
  for (const leg of legs) {
    const g = leg.genericTime;
    delete leg.genericTime;
    if (!g) continue;
    const d = leg.direction?.value;
    const deterministic = d === 'ARRIVAL' || d === 'POINT_TO_POINT' || (!d && !leg.flight && !leg.flightTime);
    // The ambiguity is recorded ON THE LEG (with its evidence): an operator who states the pickup or flight time for
    // that leg resolves it (validate.ts), so the item never ends in rejection only.
    const ambiguous = () => {
      leg.ambiguousTime = field(g.raw.trim(), g.method, g.s, g.e);
    };
    if (leg.time) {
      if (parseTime(g.raw) !== leg.time.value) ambiguous();
    } else if (deterministic) setTime(leg, g.raw, g.s, g.e, g.method);
    else ambiguous();
  }

  // Intent: explicit phrases or an owner-mapped status word only; otherwise NEW (default, flagged).
  const statusIntent = out.statusRaw ? ctx.statusWords[out.statusRaw.value.toLowerCase()] : undefined;
  const intentText = intentLines.join('\n');
  const subjectOk = subjectLine && !INTENT_EXCLUDE.test(subjectLine) && !CONDITIONAL.test(subjectLine);
  if (subjectOk && SUBJECT_CANCEL.test(subjectLine)) intentLines.push(subjectLine);
  else if (subjectOk && SUBJECT_AMEND.test(subjectLine)) intentLines.push(subjectLine);
  const cancelRe = (l: string) => CANCEL_PHRASES.test(l) || (l === subjectLine && SUBJECT_CANCEL.test(l));
  const amendRe = (l: string) => AMEND_PHRASES.test(l) || (l === subjectLine && SUBJECT_AMEND.test(l));
  const cancelLine = intentLines.find(cancelRe);
  const amendLine = intentLines.find(amendRe);
  const at = (l: string | undefined, re: RegExp) => {
    if (!l) return null;
    const m = re.exec(l);
    const i = text.indexOf(l);
    return m && i >= 0 ? { index: i + m.index, len: m[0].length } : null;
  };
  const cancelHit = at(cancelLine, cancelLine === subjectLine ? SUBJECT_CANCEL : CANCEL_PHRASES);
  const amendHit = at(amendLine, amendLine === subjectLine ? SUBJECT_AMEND : AMEND_PHRASES);
  const cancel = cancelHit
    ? Object.assign([text.slice(cancelHit.index, cancelHit.index + cancelHit.len)], {
        index: cancelHit.index,
      })
    : null;
  const amend = amendHit
    ? Object.assign([text.slice(amendHit.index, amendHit.index + amendHit.len)], { index: amendHit.index })
    : null;
  void intentText;
  let intent: Field<Intent>;
  if (statusIntent === 'CANCEL' || (!statusIntent && cancel))
    intent =
      out.statusRaw && statusIntent
        ? { ...out.statusRaw, value: 'CANCEL' }
        : field('CANCEL', 'PATTERN', cancel?.index ?? 0, (cancel?.index ?? 0) + (cancel?.[0]?.length ?? 0));
  else if (statusIntent === 'AMEND' || (!statusIntent && amend))
    intent =
      out.statusRaw && statusIntent
        ? { ...out.statusRaw, value: 'AMEND' }
        : field('AMEND', 'PATTERN', amend?.index ?? 0, (amend?.index ?? 0) + (amend?.[0]?.length ?? 0));
  else intent = { value: 'NEW', confidence: 0.7, method: 'PATTERN', warnings: ['intent_default_new'] };

  if (warnings.length) unparsed.push(...warnings.map((w) => `!${w}`));
  return {
    ...out,
    intent,
    legs: legs.filter((l) => Object.keys(l).length > 0) as LegCandidate[],
    passportPresent,
    roomNumberPresent,
    unparsed,
  };
}

/** Whether any of the phrases occurs (used by recognition). */
export const mentions = (text: string, phrases: readonly string[]) =>
  phrases.some((p) => findPhrase(text, p) >= 0);
