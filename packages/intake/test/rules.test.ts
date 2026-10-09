// UOI-1 test matrix (rules) on synthetic fixtures. REAL DATA USED: NO.
import { readFileSync } from 'node:fs';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { describe, expect, it } from 'vitest';
import { followUpQuestions, IntakeError, recognizeService, type IntakeEnvelope } from '../src/index.js';
import { NOW, TH, TR, TRAVEL_HUB, fixture, paste, service } from './setup.js';

const reasons = (e: IntakeEnvelope) => e.quarantineReasons.map((q) => q.reason);
const ALL_TEXT_FIXTURES = [
  '01-intui-arrival.txt',
  '02-intui-departure.txt',
  '03-intui-round-trip.txt',
  '04-onway-arrival.txt',
  '05-onway-departure.txt',
  '06-generic-b2b.txt',
  '07-whatsapp.txt',
  '08-email-body.txt',
  '09-email-pdf.txt',
  '10-text-pdf.txt',
  '14-unknown-provider.txt',
  '15-tour.txt',
  '16-hotel.txt',
  '17-package.txt',
  '18-ambiguous.txt',
  '19-duplicate.txt',
  '20-changed-reimport.txt',
  '21-missing-currency.txt',
  '22-unknown-timezone.txt',
  '23-passport.txt',
];

describe('provider and service recognition are independent', () => {
  it('one provider, different services; one service, different providers', async () => {
    const svc = service();
    const tour = await paste(svc, '15-tour.txt');
    expect([tour.provider.value, tour.service.value]).toEqual(['INTUI', 'TOUR']);
    const transfer = await paste(svc, '01-intui-arrival.txt');
    expect([transfer.provider.value, transfer.service.value]).toEqual(['INTUI', 'TRANSFER']);
    const onway = await paste(svc, '04-onway-arrival.txt');
    expect([onway.provider.value, onway.service.value]).toEqual(['ONWAYTRANSFERS', 'TRANSFER']);
  });
  it('tour, hotel and package are recognized and reach review with their own required fields', async () => {
    const svc = service();
    const tour = await paste(svc, '15-tour.txt');
    expect(tour.reviewState).toBe('READY_FOR_REVIEW');
    expect((tour.draft?.['items'] as { service_type: string }[])[0]?.service_type).toBe('tour');
    const hotel = await paste(svc, '16-hotel.txt');
    expect([hotel.provider.value, hotel.service.value, hotel.reviewState]).toEqual([
      'B2B_PARTNER',
      'HOTEL',
      'READY_FOR_REVIEW',
    ]);
    const pkg = await paste(svc, '17-package.txt');
    expect(pkg.service.value).toBe('PACKAGE');
    expect(pkg.reviewState).toBe('READY_FOR_REVIEW');
  });
  it('a tie between services is never resolved by guessing', () => {
    const r = recognizeService('Desert safari tour', {
      intent: { value: 'NEW', confidence: 1, method: 'PATTERN' },
      legs: [],
      passportPresent: false,
      roomNumberPresent: false,
      unparsed: [],
    });
    expect(r.value).toBeNull();
  });
  it('unknown provider and unknown service are quarantined', async () => {
    const svc = service();
    expect(reasons(await paste(svc, '14-unknown-provider.txt'))).toEqual([
      'UNKNOWN_PROVIDER',
      'EXTRACTION_LOW_CONFIDENCE',
    ]);
    const e = await svc.submitText(TH, {
      channel: 'PASTE',
      text: 'Booked via: Intui\nOrder ID: SYN-INT-0000\nPlease call me tomorrow about something.',
    });
    expect(reasons(e)).toContain('UNKNOWN_SERVICE');
  });
});

describe('transfer direction is never inferred without evidence', () => {
  it('no keyword and no route → missing direction (quarantined), pax total without split flagged', async () => {
    const e = await paste(service(), '18-ambiguous.txt');
    expect(e.reviewState).toBe('QUARANTINED');
    expect(e.layers.normalized?.legs[0]?.direction).toBeNull();
    expect(e.validation.missing.join(';')).toMatch(/direction/);
    expect(e.validation.warnings).toContain('pax_split_unknown');
  });
  it('route evidence (airport → hotel) is enough', async () => {
    const e = await service().submitText(TH, {
      channel: 'PASTE',
      text: 'Booked via: Intui\nOrder ID: SYN-INT-0001\nTransfer on 2026-11-03 at 10:20 flight XX123 from Hurghada Airport to Hotel Alpha Hurghada\nLead name: TEST GUEST 000\nAdults: 2',
    });
    expect(e.layers.extracted.legs[0]?.direction).toMatchObject({ value: 'ARRIVAL', method: 'ROUTE' });
  });
  it('a round trip that is mentioned but not described → POTENTIAL_ROUND_TRIP', async () => {
    const e = await service().submitText(TH, {
      channel: 'PASTE',
      text: 'Booked via: Intui\nOrder ID: SYN-INT-0002\nRound trip transfer\nArrival on 2026-11-03 at 10:20 flight XX123 from Hurghada Airport to Hotel Alpha Hurghada\nLead name: TEST GUEST 000\nAdults: 2',
    });
    expect(reasons(e)).toContain('POTENTIAL_ROUND_TRIP');
  });
});

describe('duplicate / conflict: identity is (tenant, source, external id); otherwise signals only', () => {
  it('same order again with other wording → DUPLICATE; changed content → CHANGED_REIMPORT (CONFLICT)', async () => {
    const svc = service();
    const first = await paste(svc, '01-intui-arrival.txt');
    const again = await paste(svc, '19-duplicate.txt');
    expect(again.status).toBe('DUPLICATE');
    expect(again.reviewState).toBeNull();
    expect(again.duplicateSignals[0]).toMatchObject({
      kind: 'EXACT_DUPLICATE',
      otherIntakeId: first.intakeId,
    });
    const changed = await paste(svc, '20-changed-reimport.txt');
    expect(changed.reviewState).toBe('CONFLICT');
    expect(reasons(changed)).toEqual(['CHANGED_REIMPORT']);
  });
  it('the exact same input twice is an idempotent replay (no second item)', async () => {
    const svc = service();
    const a = await paste(svc, '01-intui-arrival.txt');
    const b = await paste(svc, '01-intui-arrival.txt');
    expect(b.intakeId).toBe(a.intakeId);
    expect(svc.list(TH)).toHaveLength(1);
  });
  it('without an external id: two signals → POTENTIAL_DUPLICATE; mirrored route + same person → POTENTIAL_ROUND_TRIP', async () => {
    const svc = service();
    const wa = (id: string, text: string) =>
      svc.submitText(TH, {
        channel: 'WHATSAPP',
        text,
        whatsapp: { businessNumber: 'wa:travel-hub-synthetic', messageIds: [id], chatRef: 'c', sentAt: NOW },
      });
    await wa(
      'm1',
      'Arrival on 2026-11-03 at 10:20 flight XX123 from Hurghada Airport to Hotel Alpha Hurghada\nName: TEST GUEST 050\n2 adults',
    );
    const dup = await wa(
      'm2',
      'Hi, arrival 2026-11-03 10:20 flight XX123 from Hurghada Airport to Hotel Alpha Hurghada\nName: TEST GUEST 050\n2 adults',
    );
    expect(dup.reviewState).toBe('CONFLICT');
    expect(reasons(dup)).toContain('POTENTIAL_DUPLICATE');
    const back = await wa(
      'm3',
      'Departure on 2026-11-10 at 06:00 flight XX124 from Hotel Alpha Hurghada to Hurghada Airport\nName: TEST GUEST 050\n2 adults',
    );
    expect(reasons(back)).toContain('POTENTIAL_ROUND_TRIP');
  });
});

describe('deterministic validation and quarantine reasons', () => {
  it('missing currency, unknown timezone, invalid pax, invalid / ambiguous / implausible dates', async () => {
    const svc = service();
    expect(reasons(await paste(svc, '21-missing-currency.txt'))).toEqual(['MISSING_CURRENCY']);
    expect(reasons(await paste(svc, '22-unknown-timezone.txt'))).toEqual(['UNKNOWN_TIMEZONE']);
    const pax = await svc.submitText(TH, {
      channel: 'PASTE',
      text: fixture('01-intui-arrival.txt')
        .replace('Order ID: SYN-INT-1001', 'Order ID: SYN-INT-0003')
        .replace('Adults: 2', 'Adults: 75'),
    });
    expect(reasons(pax)).toContain('INVALID_PASSENGER_COUNT');
    const far = await svc.submitText(TH, {
      channel: 'PASTE',
      text: fixture('01-intui-arrival.txt')
        .replace('SYN-INT-1001', 'SYN-INT-0004')
        .replace('2026-11-03', '2031-11-03'),
    });
    expect(reasons(far)).toContain('INVALID_DATE');
    // Tripper has no owner-confirmed day/month order: 03/11/2026 is ambiguous there, never guessed.
    const tr = await service().submitText(TR, { channel: 'PASTE', text: fixture('04-onway-arrival.txt') });
    expect(reasons(tr)).toContain('INVALID_DATE');
    expect(tr.layers.normalized?.legs[0]?.localDate).toBeNull();
  });
  it('a $ amount is never assumed to be USD', async () => {
    const e = await service().submitText(TH, {
      channel: 'PASTE',
      text: fixture('01-intui-arrival.txt')
        .replace('SYN-INT-1001', 'SYN-INT-0005')
        .replace('45.00 EUR', '$45'),
    });
    expect(reasons(e)).toEqual(['MISSING_CURRENCY']);
    expect(e.quarantineReasons[0]?.detail).toMatch(/ambiguous_currency/);
  });
  it('unknown status word → UNKNOWN_STATUS; an owner-mapped status word sets the intent', async () => {
    const svc = service();
    const unknown = await svc.submitText(TH, {
      channel: 'PASTE',
      text: `${fixture('02-intui-departure.txt').replace('SYN-INT-1002', 'SYN-INT-0006')}\nStatus: pending allocation`,
    });
    expect(reasons(unknown)).toContain('UNKNOWN_STATUS');
    const cancel = await svc.submitText(TH, {
      channel: 'PASTE',
      text: 'Booked via: Intui\nOrder ID: SYN-INT-1002\nStatus: cancelled\nTransfer cancellation',
    });
    expect(cancel.layers.normalized?.intent).toBe('CANCEL');
    expect(cancel.draft?.['target']).toEqual({ external_booking_id: 'SYN-INT-1002' });
  });
});

describe('passport and payment data', () => {
  it('passport number: SENSITIVE_EXCLUDED_FIELD — metadata only, value never stored or in the draft', async () => {
    const e = await paste(service(), '23-passport.txt');
    const all = JSON.stringify(e);
    expect(all).not.toContain('X1234567');
    expect(e.layers.source.sensitiveDetections).toEqual([
      expect.objectContaining({
        fieldType: 'PASSPORT_NUMBER',
        action: 'EXCLUDED',
        reason: 'SENSITIVE_EXCLUDED_FIELD',
        policyVersion: 'uoi1-sensitive-1',
      }),
    ]);
    expect(e.layers.normalized?.passportRequirement).toBe('RECEIVED');
    expect(e.provenance.originalRetention).toBe('NOT_RETAINED');
    expect(e.reviewState).toBe('READY_FOR_REVIEW');
    expect(e.draft?.['warnings']).toContain('passport_number_present_not_kept');
  });
  it('payment card number: redacted and PII_POLICY_VIOLATION', async () => {
    const e = await service().submitText(TH, {
      channel: 'PASTE',
      text: `${fixture('02-intui-departure.txt')}\nCard: 4111 1111 1111 1111`,
    });
    expect(JSON.stringify(e)).not.toContain('4111 1111');
    expect(reasons(e)).toContain('PII_POLICY_VIOLATION');
  });
});

describe('tenant isolation (Travel Hub and Tripper share code only)', () => {
  it('no duplicate detection, lookup or listing across tenants; each tenant only its own sources', async () => {
    const svc = service();
    const th = await paste(svc, '01-intui-arrival.txt', TH);
    const tr = await paste(svc, '01-intui-arrival.txt', TR);
    expect(tr.intakeId).not.toBe(th.intakeId);
    expect(tr.status).not.toBe('DUPLICATE');
    expect(svc.list(TR).map((e) => e.intakeId)).toEqual([tr.intakeId]);
    expect(() => svc.get(TR, th.intakeId)).toThrow(IntakeError);
    expect(() => svc.confirm(TR, th.intakeId)).toThrow(/not found/);
    const [mail] = await svc.submitEmail(TR, {
      mailbox: 'bookings@travelhub-synthetic.test',
      folder: 'INBOX/Partner orders',
      messageId: '<x@intui.test>',
      threadId: 't',
      from: 'orders@intui.test',
      receivedAt: NOW,
      subject: 'order',
      text: fixture('01-intui-arrival.txt'),
      attachments: [],
    });
    expect(mail?.rejection).toBe('SOURCE_NOT_APPROVED'); // Travel Hub's mailbox is not Tripper's
  });
});

describe('AI port: only for missing fields, evidence-checked, never auto-ready', () => {
  it('a candidate whose value is not in its span is dropped; a supported one is kept at ≤ 0.7', async () => {
    const svc = service({
      configs: [{ ...TRAVEL_HUB, aiExtraction: true }],
      ai: {
        name: 'fake-ai (test)',
        version: '0',
        extract: async (text) => {
          const i = text.indexOf('TEST GUEST 060');
          return [
            { field: 'leadName', value: 'TEST GUEST 060', confidence: 0.99, start: i, end: i + 14 },
            { field: 'flight', legIndex: 0, value: 'XX999', confidence: 0.99, start: 0, end: 10 }, // fabricated
          ];
        },
      },
    });
    const e = await svc.submitText(TH, {
      channel: 'PASTE',
      text: 'Booked via: Intui\nOrder ID: SYN-INT-0007\nArrival on 2026-11-03 at 10:20 from Hurghada Airport to Hotel Alpha Hurghada for TEST GUEST 060\n2 adults',
    });
    expect(e.usedAi).toBe(true);
    expect(e.layers.extracted.leadName).toMatchObject({
      value: 'TEST GUEST 060',
      method: 'AI',
      confidence: 0.7,
    });
    expect(e.layers.extracted.legs[0]?.flight).toBeUndefined();
    expect(e.validation.warnings).toContain('ai_candidate_rejected:flight');
    expect(e.reviewState).not.toBe('AUTO_READY');
  });
  it('AI is not called when the tenant has not enabled it', async () => {
    let called = false;
    const svc = service({ ai: { name: 'x', version: '0', extract: async () => ((called = true), []) } });
    await paste(svc, '18-ambiguous.txt');
    expect(called).toBe(false);
  });
});

describe('operator UX: CONFIRM / EDIT / REJECT / SAVE DRAFT, audit layers and feedback', () => {
  it('a quarantined item cannot be confirmed; an edit re-validates; confirm hands over the accepted draft', async () => {
    const svc = service();
    const e = await paste(svc, '18-ambiguous.txt');
    expect(() => svc.confirm(TH, e.intakeId)).toThrow(/QUARANTINED/);
    svc.saveDraft(TH, e.intakeId);
    expect(svc.get(TH, e.intakeId).savedAsDraft).toBe(true);
    svc.edit(TH, e.intakeId, 'legs[0].direction', 'DEPARTURE', 'guest confirmed by phone');
    svc.edit(TH, e.intakeId, 'legs[0].dropoff', 'Hurghada Airport');
    svc.edit(TH, e.intakeId, 'legs[0].pickup', 'Hotel Gamma, Makadi');
    svc.edit(TH, e.intakeId, 'adults', 3);
    expect(svc.get(TH, e.intakeId).validation.missing).toEqual(['lead traveller name']);
    svc.edit(TH, e.intakeId, 'leadName', 'TEST GUEST 018');
    expect(svc.get(TH, e.intakeId).reviewState).toBe('READY_FOR_REVIEW');
    const handoff = svc.confirm(TH, e.intakeId);
    expect(handoff).toMatchObject({ event: 'intake.item.accepted', tenantId: 'travel-hub' });
    const done = svc.get(TH, e.intakeId);
    expect(done.proposal).toBe('EDITED_AND_ACCEPTED');
    // audit separation: raw text untouched, extracted keeps operator fields marked, corrections listed, final kept
    expect(done.layers.source.sanitizedText).toBe(fixture('18-ambiguous.txt'));
    expect(done.layers.extracted.legs[0]?.direction).toMatchObject({
      value: 'DEPARTURE',
      method: 'OPERATOR',
    });
    expect(done.layers.corrections.map((c) => c.field)).toEqual([
      'legs[0].direction',
      'legs[0].dropoff',
      'legs[0].pickup',
      'adults',
      'leadName',
    ]);
    expect(done.layers.finalAccepted?.by).toBe('op-th-1');
    // feedback is collected per profile version; profiles are never changed automatically
    expect(svc.feedback(TH)).toHaveLength(5);
    expect(svc.feedback(TH)[0]).toMatchObject({
      profile: { id: 'INTUI', version: 'uoi1-v1' },
      field: 'legs[0].direction',
      extracted: null,
      corrected: 'DEPARTURE',
    });
    svc.markCommitted(TH, e.intakeId);
    expect(svc.get(TH, e.intakeId).status).toBe('COMMITTED');
  });
  it('a conflict needs an explicit acknowledgement; reject is final', async () => {
    const svc = service();
    await paste(svc, '01-intui-arrival.txt');
    const changed = await paste(svc, '20-changed-reimport.txt');
    expect(() => svc.confirm(TH, changed.intakeId)).toThrow(/CONFLICT/);
    expect(svc.confirm(TH, changed.intakeId, { acknowledgeConflict: true }).acknowledgedConflict).toBe(true);
    const other = await paste(svc, '02-intui-departure.txt');
    svc.reject(TH, other.intakeId, 'test');
    expect(svc.get(TH, other.intakeId)).toMatchObject({
      status: 'REJECTED',
      reviewState: 'REJECTED',
      proposal: 'REJECTED',
    });
    expect(() => svc.edit(TH, other.intakeId, 'adults', 1)).toThrow(/REJECTED/);
  });
  it('invalid edits are refused, never coerced', async () => {
    const svc = service();
    const e = await paste(svc, '21-missing-currency.txt');
    expect(() => svc.edit(TH, e.intakeId, 'price', '45.00')).toThrow(/missing_currency/);
    expect(() => svc.edit(TH, e.intakeId, 'legs[0].time', '25:99')).toThrow(/HH:MM/);
    svc.edit(TH, e.intakeId, 'price', '45.00 EUR');
    expect(svc.get(TH, e.intakeId).reviewState).toBe('READY_FOR_REVIEW');
  });
});

describe('WhatsApp follow-up questions: questions only, never proposed values', () => {
  it('asks for exactly what is missing, in English or Egyptian Arabic', async () => {
    const svc = service();
    const e = await svc.submitText(TH, {
      channel: 'WHATSAPP',
      text: 'عايز ترانسفير استقبال يوم 3/11',
      whatsapp: { businessNumber: 'wa:travel-hub-synthetic', messageIds: ['m9'], chatRef: 'c', sentAt: NOW },
    });
    const en = followUpQuestions(e, 'en');
    expect(en).toEqual(
      expect.arrayContaining([
        'What is the full name of the lead traveller?',
        'How many adults, children and infants are travelling?',
        'Which year is the service date?',
        'What is the arrival flight number?',
      ]),
    );
    expect(en.join(' ')).not.toMatch(/\d{2}:\d{2}|EUR|XX\d/);
    expect(followUpQuestions(e, 'ar')).toContain('رقم رحلة الوصول إيه؟');
  });
});

describe('every draft conforms to the approved canonical-booking-draft schema', () => {
  it('all text fixtures through paste; plus provenance completeness', async () => {
    const schema = JSON.parse(
      readFileSync(
        new URL('../../../docs/contracts/adapters/canonical-booking-draft.schema.json', import.meta.url),
        'utf8',
      ),
    ) as object;
    const check = new Ajv2020({ strict: false, allErrors: true }).compile(schema);
    const svc = service();
    const extra = [
      'Booked via: Intui\nHello, we need a transfer next week, details to follow.',
      'Booked via: Intui\nOrder ID: SYN-SC-1\nPlease call me tomorrow.',
      'Booked via: Intui\nOrder ID: SYN-SC-2\nPlease cancel booking SYN-SC-2.',
      'Booked via: Sunrise Synthetic Travel\nReference: SYN-SC-3\nExcursion: Luxor day tour\nDate: 2026-11-10\nAdults: 2',
    ];
    const items = [
      ...(await Promise.all(ALL_TEXT_FIXTURES.map((f) => paste(svc, f)))).map(
        (e, i) => [ALL_TEXT_FIXTURES[i], e] as const,
      ),
      ...(await Promise.all(extra.map((t) => svc.submitText(TH, { channel: 'PASTE', text: t })))).map(
        (e, i) => [`extra-${i}`, e] as const,
      ),
    ];
    let checked = 0;
    for (const [f, e] of items) {
      if (!e.draft) continue;
      checked++;
      expect(check(e.draft), `${f}: ${JSON.stringify(check.errors)}`).toBe(true);
      expect(JSON.stringify(e.draft)).not.toMatch(/passport_number"|X1234567/);
      expect(e.provenance).toMatchObject({
        channel: 'PASTE',
        submittedBy: 'op-th-1',
        extractorVersion: 'uoi1-deterministic-1',
        normalizationVersion: 'uoi1-norm-1',
      });
      expect(e.provenance.rawHash).toMatch(/^[0-9a-f]{64}$/);
    }
    expect(checked).toBe(items.length);
  });
});
