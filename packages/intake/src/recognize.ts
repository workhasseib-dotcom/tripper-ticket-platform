/**
 * Provider recognition and service recognition are independent (an Intui order can be a transfer or a tour; a
 * transfer can come from any provider). Deterministic signals only; results carry their signals and confidence.
 */
import { RECOGNITION_PROFILES, type TenantIntakeConfig } from './config.js';
import { findPhrase } from './text.js';
import type { ExtractedBooking, InputChannel, ProviderId, Recognition, ServiceType } from './types.js';

export interface ProviderInput {
  readonly text: string;
  readonly channel: InputChannel;
  readonly config: TenantIntakeConfig;
  readonly extracted: ExtractedBooking;
  /** E-mail sender (or the original sender of a forwarded e-mail) — only from an approved mailbox. */
  readonly sender?: string;
  /** Original sender named in a forwarded e-mail: unauthenticated text, so weaker than the approved sender. */
  readonly forwardedFrom?: string;
}

const senderMatch = (sender: string, match: string) =>
  match.startsWith('@')
    ? sender.toLowerCase().endsWith(match.toLowerCase())
    : sender.toLowerCase() === match.toLowerCase();

export function recognizeProvider(input: ProviderInput): Recognition<ProviderId> {
  const { text, channel, config, extracted, sender, forwardedFrom } = input;
  if (channel === 'MANUAL') return { value: 'MANUAL', confidence: 1, signals: ['channel:MANUAL'] };
  const votes = new Map<ProviderId, { score: number; signals: string[] }>();
  const vote = (p: ProviderId, score: number, signal: string) => {
    const v = votes.get(p) ?? { score: 0, signals: [] };
    v.score = Math.max(v.score, score) + (v.signals.length ? 0.05 : 0);
    v.signals.push(signal);
    votes.set(p, v);
  };
  if (sender) {
    const s = config.approvedSenders.find((a) => a.provider && senderMatch(sender, a.match));
    if (s?.provider) vote(s.provider, 0.9, `approved_sender:${s.match}`);
    for (const b of config.b2bPartners)
      if (b.domains.some((d) => senderMatch(sender, `@${d}`)))
        vote('B2B_PARTNER', 0.85, `b2b_sender:${b.name}`);
  }
  if (forwardedFrom) {
    const f = config.approvedSenders.find((a) => a.provider && senderMatch(forwardedFrom, a.match));
    if (f?.provider) vote(f.provider, 0.7, `forwarded_original_sender:${f.match}`);
  }
  const label = extracted.providerLabel?.value;
  for (const p of RECOGNITION_PROFILES) {
    if (label && p.names.some((n) => findPhrase(label, n) >= 0)) vote(p.id, 0.9, `provider_label:${label}`);
    const named = p.names.find((n) => findPhrase(text, n) >= 0);
    if (named) vote(p.id, 0.7, `name:${named}`);
  }
  for (const b of config.b2bPartners)
    if (findPhrase(text, b.name) >= 0 || (label && findPhrase(label, b.name) >= 0))
      vote('B2B_PARTNER', 0.75, `b2b_name:${b.name}`);

  const ranked = [...votes.entries()].sort((a, b) => b[1].score - a[1].score);
  const [top, second] = ranked;
  if (top && (!second || top[1].score - second[1].score >= 0.15))
    return { value: top[0], confidence: Math.min(top[1].score, 0.95), signals: top[1].signals };
  if (top && second)
    return {
      value: 'UNKNOWN',
      confidence: 0.3,
      signals: [`ambiguous:${top[0]}+${second[0]}`, ...top[1].signals, ...second[1].signals],
    };
  // A source that names itself ("Booked via: …") but matches no profile or configured partner is a business
  // partner we cannot identify: B2B_PARTNER_UNKNOWN (never mapped to a known provider by guessing).
  if (label)
    return { value: 'B2B_PARTNER_UNKNOWN', confidence: 0.5, signals: [`unlisted_provider_label:${label}`] };
  const fallback = config.channelDefaults[channel];
  if (fallback) return { value: fallback, confidence: 0.6, signals: [`tenant_channel_default:${channel}`] };
  return { value: 'UNKNOWN', confidence: 0, signals: [] };
}

const SERVICE_WORDS: Readonly<Record<Exclude<ServiceType, 'OTHER' | 'PACKAGE'>, readonly RegExp[]>> = {
  TRANSFER: [
    /\btransfers?\b/i,
    /\bpick ?-?ups?\b/i,
    /\bdrop ?-?off\b/i,
    /ترانسفير|توصيل|استقبال/u,
    /\b(arrival|departure)\b/i,
    /وصول|مغادرة/u,
  ],
  TOUR: [
    /\btours?\b/i,
    /\bexcursions?\b/i,
    /\bsightseeing\b/i,
    /\bday trip\b/i,
    /جولة|رحلة (?:سفاري|بحرية|إلى|الى)/u,
  ],
  ACTIVITY: [
    /\bsnorkel(?:l?ing)?\b/i,
    /\bdiving\b/i,
    /\bsafari\b/i,
    /\bquad\b/i,
    /\bparasailing\b/i,
    /\bdolphins?\b/i,
    /\bglass ?boat\b/i,
    /\bsubmarine\b/i,
    /سنوركل|غطس|غوص|سفاري/u,
  ],
  HOTEL: [
    /\bcheck[- ]?in\b/i,
    /\bcheck[- ]?out\b/i,
    /\bnights?\b/i,
    /\broom type\b/i,
    /\b(half|full) board\b/i,
    /\ball[- ]inclusive\b/i,
    /ليالي|نوع الغرفة/u,
  ],
  GUIDE: [/\b(private|personal|licensed) guide\b/i, /\bguide service\b/i, /مرشد/u],
  AIRPORT_ASSISTANCE: [
    /\bmeet (?:and|&) assist\b/i,
    /\bfast ?track\b/i,
    /\bvip (?:service|lounge)\b/i,
    /\bairport assistance\b/i,
    /\bvisa assistance\b/i,
  ],
};

export function recognizeService(text: string, extracted: ExtractedBooking): Recognition<ServiceType | null> {
  const scores = new Map<ServiceType, string[]>();
  for (const [type, words] of Object.entries(SERVICE_WORDS) as [ServiceType, readonly RegExp[]][]) {
    const hits = words.map((w) => w.exec(text)?.[0]).filter((h): h is string => !!h);
    if (hits.length)
      scores.set(
        type,
        hits.map((h) => `${type.toLowerCase()}:${h.toLowerCase()}`),
      );
  }
  if (extracted.legs.some((l) => l.direction && l.flight))
    scores.set('TRANSFER', [...(scores.get('TRANSFER') ?? []), 'leg_with_direction_and_flight']);
  if (extracted.stay?.checkIn || extracted.stay?.nights)
    scores.set('HOTEL', [...(scores.get('HOTEL') ?? []), 'stay_fields']);
  const explicitPackage = /\b(package|holiday package)\b|باقة|باكدج|بكج/iu.exec(text);
  const hotel = scores.get('HOTEL')?.length ?? 0;
  const transferOrTour = (scores.get('TRANSFER')?.length ?? 0) + (scores.get('TOUR')?.length ?? 0);
  if (explicitPackage || (hotel >= 2 && transferOrTour >= 1)) {
    const signals = [
      ...(explicitPackage ? [`package:${explicitPackage[0].toLowerCase()}`] : []),
      ...[...scores.values()].flat(),
    ];
    return { value: 'PACKAGE', confidence: explicitPackage ? 0.9 : 0.75, signals };
  }
  const ranked = [...scores.entries()].sort((a, b) => b[1].length - a[1].length);
  const [top, second] = ranked;
  if (!top) return { value: null, confidence: 0, signals: [] };
  if (second && second[1].length === top[1].length)
    return { value: null, confidence: 0.3, signals: [`tie:${top[0]}+${second[0]}`, ...top[1], ...second[1]] };
  const margin = top[1].length - (second?.[1].length ?? 0);
  return { value: top[0], confidence: margin >= 2 ? 0.9 : 0.75, signals: top[1] };
}
