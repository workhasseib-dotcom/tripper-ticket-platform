import type { IntakeEnvelope } from './types.js';

/**
 * Targeted follow-up questions for missing or unclear fields (WhatsApp / e-mail replies are DRAFTS for staff;
 * `15-COMMUNICATIONS.md`). Questions only — never a proposed value for price, currency, flight, hotel, pax or time.
 */
const Q: readonly { readonly match: RegExp; readonly en: string; readonly ar: string }[] = [
  {
    match: /lead traveller name/,
    en: 'What is the full name of the lead traveller?',
    ar: 'من فضلك ابعت الاسم بالكامل للمسافر الرئيسي.',
  },
  {
    match: /number of passengers/,
    en: 'How many adults, children and infants are travelling?',
    ar: 'عدد الأفراد كام؟ (بالغين / أطفال / رضع)',
  },
  {
    match: /pax_split_unknown|pax_ambiguous/,
    en: 'Of the passengers, how many are adults, children and infants?',
    ar: 'من إجمالي الأفراد، كام بالغ وكام طفل وكام رضيع؟',
  },
  {
    match: /direction/,
    en: 'Is this an arrival (airport → hotel), a departure (hotel → airport) or a transfer between two places?',
    ar: 'الترانسفير ده استقبال (من المطار للفندق) ولا مغادرة (من الفندق للمطار) ولا توصيل بين مكانين؟',
  },
  {
    match: /service date/,
    en: 'What is the service date (day, month and year)?',
    ar: 'تاريخ الخدمة إيه؟ (اليوم والشهر والسنة)',
  },
  { match: /year of/, en: 'Which year is the service date?', ar: 'التاريخ ده في أنهي سنة؟' },
  {
    match: /arrival \/ pickup time|pickup time/,
    en: 'What is the pickup time (or the flight arrival time)?',
    ar: 'ميعاد الاستلام كام؟ (أو ميعاد وصول الطيارة)',
  },
  { match: /arrival flight number/, en: 'What is the arrival flight number?', ar: 'رقم رحلة الوصول إيه؟' },
  { match: /pickup place/, en: 'Where should we pick you up?', ar: 'مكان الاستلام فين؟' },
  { match: /drop-off place/, en: 'Where should we drop you off?', ar: 'مكان التوصيل فين؟' },
  { match: /hotel$/, en: 'Which hotel?', ar: 'اسم الفندق إيه؟' },
  { match: /booking reference/, en: 'What is the booking reference?', ar: 'رقم الحجز إيه؟' },
  { match: /MISSING_CURRENCY/, en: 'In which currency is the price?', ar: 'السعر ده بأنهي عملة؟' },
  {
    match: /day\/month order/,
    en: 'Please confirm the date as day + month name + year (e.g. 3 November 2026).',
    ar: 'من فضلك اكتب التاريخ باسم الشهر (مثلاً ٣ نوفمبر ٢٠٢٦).',
  },
  {
    match: /UNKNOWN_TIMEZONE/,
    en: 'In which city / area does the service take place?',
    ar: 'الخدمة في أنهي مدينة / منطقة؟',
  },
];

export function followUpQuestions(e: IntakeEnvelope, language: 'en' | 'ar'): string[] {
  const topics = [
    ...e.validation.missing,
    ...e.validation.warnings,
    ...e.quarantineReasons.map((q) => `${q.reason} ${q.detail}`),
  ];
  const out: string[] = [];
  for (const q of Q) if (topics.some((t) => q.match.test(t))) out.push(language === 'ar' ? q.ar : q.en);
  return [...new Set(out)];
}
