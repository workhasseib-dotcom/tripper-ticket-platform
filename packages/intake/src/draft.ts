/**
 * Canonical booking draft (`docs/contracts/adapters/canonical-booking-draft.schema.json`, approved v1 draft) built
 * from the validated item. The draft is a PROPOSAL; Booking Core creates the booking only after confirmation.
 * Passport numbers never appear; `source.authenticated` is set only for verified partner API events.
 */
import type {
  CanonicalBookingDraft,
  ExtractedBooking,
  Field,
  InputChannel,
  IntakeProvenance,
  NormalizedBooking,
  ServiceType,
} from './types.js';

const SOURCE_KIND: Readonly<Record<InputChannel, string>> = {
  PASTE: 'paste',
  WHATSAPP: 'whatsapp',
  EMAIL_BODY: 'email',
  EMAIL_FORWARD: 'email',
  EMAIL_ATTACHMENT: 'email',
  PDF_TEXT: 'upload',
  PDF_SCANNED: 'upload',
  IMAGE: 'upload',
  XLSX: 'upload',
  CSV: 'upload',
  MANUAL: 'manual',
  PARTNER_API: 'provider',
};

const SERVICE: Readonly<Record<ServiceType, string>> = {
  TRANSFER: 'transfer',
  TOUR: 'tour',
  ACTIVITY: 'activity',
  HOTEL: 'stay',
  PACKAGE: 'package',
  GUIDE: 'guide',
  AIRPORT_ASSISTANCE: 'extra',
  OTHER: 'extra',
};

function fs<T>(f: Field<T> | undefined, value: string | number | null = null) {
  if (!f) return undefined;
  return {
    value: value ?? (f.value as unknown as string),
    confidence: Number(f.confidence.toFixed(2)),
    ...(f.evidence
      ? { evidence: { source_ref: f.evidence.artifactRef, span: `${f.evidence.start}-${f.evidence.end}` } }
      : {}),
  };
}

const compact = (o: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(o).filter(
      // empty objects are dropped; arrays are kept (`items` is required even when empty)
      ([, v]) =>
        v !== undefined &&
        !(typeof v === 'object' && v !== null && !Array.isArray(v) && Object.keys(v).length === 0),
    ),
  );

export function buildDraft(
  x: ExtractedBooking,
  n: NormalizedBooking,
  prov: IntakeProvenance,
  idempotencyKey: string,
  missing: readonly string[],
  warnings: readonly string[],
  authenticated: boolean,
): CanonicalBookingDraft {
  const segments = x.legs.map((l, i) => {
    const nl = n.legs[i];
    const kind =
      n.serviceType === 'TRANSFER'
        ? nl?.direction === 'ARRIVAL'
          ? 'arrival'
          : nl?.direction === 'DEPARTURE'
            ? 'departure'
            : 'inter_hotel'
        : n.serviceType === 'HOTEL'
          ? 'stay'
          : n.serviceType === 'TOUR'
            ? 'tour_day'
            : 'activity';
    return compact({
      kind,
      local_date: fs(l.date),
      local_time: fs(l.time),
      timezone: nl?.timezone && l.date ? { value: nl.timezone, confidence: 1 } : undefined,
      origin: fs(l.pickup, l.pickup?.value.text ?? null),
      destination: fs(l.dropoff, l.dropoff?.value.text ?? null),
      hotel: n.hotel ? fs(x.hotel, n.hotel.text) : undefined,
      flight_number: fs(l.flight),
      flight_date: l.flight && l.date ? fs(l.date) : undefined,
    });
  });
  if (n.serviceType === 'HOTEL' && segments.length === 0 && x.stay?.checkIn)
    segments.push(
      compact({ kind: 'stay', local_date: fs(x.stay.checkIn), hotel: fs(x.hotel, n.hotel?.text ?? null) }),
    );
  const items =
    n.serviceType && segments.length
      ? [
          compact({
            service_type: SERVICE[n.serviceType],
            product_hint: fs(x.productHint),
            price: x.price
              ? {
                  amount_minor: x.price.value.amountMinor,
                  currency: x.price.value.currency,
                  confidence: Number(x.price.confidence.toFixed(2)),
                  ...(x.price.evidence
                    ? {
                        evidence: {
                          source_ref: x.price.evidence.artifactRef,
                          span: `${x.price.evidence.start}-${x.price.evidence.end}`,
                        },
                      }
                    : {}),
                }
              : undefined,
            segments,
          }),
        ]
      : [];
  const source = compact({
    kind: SOURCE_KIND[prov.channel],
    provider: n.provider === 'UNKNOWN' ? undefined : n.provider,
    external_booking_id: n.externalBookingId ?? undefined,
    received_at: prov.receivedAt,
    provider_status: x.statusRaw?.value,
    authenticated,
    idempotency_key: idempotencyKey,
  });
  return compact({
    source,
    intent: n.intent,
    customer: compact({ name: fs(x.leadName), phone: fs(x.phone), email: fs(x.email) }),
    party: compact({
      adults: fs(x.adults, n.adults),
      children: fs(x.children, n.children),
      infants: fs(x.infants, n.infants),
      lead_traveller: fs(x.leadName),
    }),
    items,
    missing_information: [...missing],
    warnings: [
      ...warnings,
      ...(n.passportRequirement ? ['passport_number_present_not_kept'] : []),
      ...(n.roomNumberProvided ? ['room_number_present'] : []),
    ],
    target:
      n.intent === 'AMEND' || n.intent === 'CANCEL'
        ? compact({ external_booking_id: n.externalBookingId ?? undefined })
        : undefined,
  }) as CanonicalBookingDraft;
}
