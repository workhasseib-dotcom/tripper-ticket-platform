// UOI-1 channel proofs on synthetic fixtures — Text Intake baseline (owner decision on review #18): copy/paste,
// WhatsApp, e-mail body and forward are ingested; e-mail attachments, PDF, CSV, XLSX and partner-API events are HOLD
// (UNSUPPORTED_INPUT_TYPE, metadata only). REAL DATA USED: NO.
import { describe, expect, it } from 'vitest';
import { bookingKey, type ConnectorEvent } from '@travel-os/connectors';
import { buildPdf } from './pdf-builder.js';
import { NOW, TH, fixture, paste, service } from './setup.js';

const pdfOf = (name: string) => buildPdf(fixture(name).trim().split('\n'));

describe('copy/paste (first proof)', () => {
  it('Intui arrival: provider, service, fields with evidence, confidence, nothing missing, ready for human review', async () => {
    const e = await paste(service(), '01-intui-arrival.txt');
    expect(e.provider.value).toBe('INTUI');
    expect(e.service.value).toBe('TRANSFER');
    expect(e.reviewState).toBe('READY_FOR_REVIEW'); // Travel Hub: human confirmation, never auto for paste
    expect(e.status).toBe('NEEDS_REVIEW');
    expect(e.quarantineReasons).toEqual([]);
    const n = e.layers.normalized;
    expect(n).toMatchObject({
      externalBookingId: 'SYN-INT-1001',
      intent: 'NEW',
      leadName: 'TEST GUEST 001',
      adults: 2,
      children: 1,
      price: { amountMinor: 4500, currency: 'EUR' },
    });
    expect(n?.legs).toEqual([
      expect.objectContaining({
        direction: 'ARRIVAL',
        localDate: '2026-11-03',
        localTime: '10:20',
        timezone: 'Africa/Cairo',
        instant: '2026-11-03T08:20:00.000Z',
        flight: 'XX123',
        pickup: expect.objectContaining({ kind: 'AIRPORT', code: 'HRG' }),
        dropoff: expect.objectContaining({ kind: 'HOTEL' }),
      }),
    ]);
    // every extracted value points at the stored text
    const stored = e.layers.source.sanitizedText;
    const lead = e.layers.extracted.leadName?.evidence;
    expect(lead && stored.slice(lead.start, lead.end)).toBe('TEST GUEST 001');
    expect(e.confidence.document).toBeGreaterThan(0.6);
    expect(e.confidence.calibrated).toBe(false);
  });

  it('Intui departure and round trip (one booking, two legs)', async () => {
    const svc = service();
    const dep = await paste(svc, '02-intui-departure.txt');
    expect(dep.layers.normalized?.legs[0]).toMatchObject({
      direction: 'DEPARTURE',
      localTime: '06:00',
      flight: 'XX124',
    });
    expect(dep.reviewState).toBe('READY_FOR_REVIEW');
    // same date and route as the departure above but another guest: an ordinary busy day, not a duplicate
    const other = await paste(svc, '03-intui-round-trip.txt');
    expect(other.duplicateSignals).toEqual([]);
    const svc2 = service();
    const rt = await paste(svc2, '03-intui-round-trip.txt');
    // "Departure time: 06:00" is the flight's time, never taken as the pickup time → pickup time asked for.
    expect(rt.reviewState).toBe('QUARANTINED');
    expect(rt.validation.missing).toEqual(['pickup time (leg 2)']);
    expect(rt.layers.normalized?.legs[1]).toMatchObject({ localTime: null, flightTime: '06:00' });
    svc2.edit(TH, rt.intakeId, 'legs[1].time', '02:30', 'pickup time agreed with the guest');
    expect(rt.reviewState).toBe('READY_FOR_REVIEW');
    expect(
      rt.layers.normalized?.legs.map((l) => [
        l.direction,
        l.localDate,
        l.localTime,
        l.flight,
        l.pickup?.kind,
        l.dropoff?.kind,
      ]),
    ).toEqual([
      ['ARRIVAL', '2026-11-03', '10:20', 'XX123', 'AIRPORT', 'HOTEL'],
      ['DEPARTURE', '2026-11-10', '02:30', 'XX124', 'HOTEL', 'AIRPORT'],
    ]);
    expect((rt.draft?.['items'] as { segments: unknown[] }[])[0]?.segments).toHaveLength(2);
  });

  it('OnWay arrival/departure from free text (keyword-anchored patterns, owner-confirmed date order)', async () => {
    const svc = service();
    const a = await paste(svc, '04-onway-arrival.txt');
    expect(a.provider.value).toBe('ONWAYTRANSFERS');
    expect(a.layers.normalized).toMatchObject({
      externalBookingId: 'SYN-OW-2001',
      adults: 2,
      price: { amountMinor: 3850, currency: 'EUR' },
    });
    expect(a.layers.normalized?.legs[0]).toMatchObject({
      direction: 'ARRIVAL',
      localDate: '2026-11-03',
      localTime: '14:30',
      flight: 'XX456',
    });
    expect(a.reviewState).toBe('READY_FOR_REVIEW');
    const d = await paste(svc, '05-onway-departure.txt');
    expect(d.layers.normalized?.legs[0]).toMatchObject({
      direction: 'DEPARTURE',
      localDate: '2026-11-12',
      localTime: '04:15',
      flight: 'XX457',
    });
    expect(d.reviewState).toBe('READY_FOR_REVIEW');
  });

  it('generic B2B request', async () => {
    const e = await paste(service(), '06-generic-b2b.txt');
    expect(e.provider.value).toBe('B2B_PARTNER');
    expect(e.layers.normalized).toMatchObject({ adults: 2, children: 2, price: { amountMinor: 6000 } });
    expect(e.layers.normalized?.legs[0]).toMatchObject({
      direction: 'ARRIVAL',
      localDate: '2026-11-05',
      localTime: '13:05',
    });
    expect(e.reviewState).toBe('READY_FOR_REVIEW');
  });
});

describe('WhatsApp (single approved message, Egyptian Arabic, Arabic-Indic digits)', () => {
  const wa = {
    businessNumber: 'wa:travel-hub-synthetic',
    messageIds: ['wamid-SYN-1'],
    chatRef: 'chat-hash-SYN',
    sentAt: NOW,
  };
  it('extracts the arrival and uses the owner-confirmed channel default provider', async () => {
    const e = await service().submitText(TH, {
      channel: 'WHATSAPP',
      text: fixture('07-whatsapp.txt'),
      whatsapp: wa,
    });
    expect(e.provider).toMatchObject({
      value: 'TRAVEL_HUB_DIRECT',
      signals: ['tenant_channel_default:WHATSAPP'],
    });
    expect(e.layers.normalized).toMatchObject({ leadName: 'TEST GUEST 007', adults: 2, children: 1 });
    expect(e.layers.normalized?.legs[0]).toMatchObject({
      direction: 'ARRIVAL',
      localDate: '2026-11-03',
      localTime: '10:20',
      flight: 'XX123',
    });
    expect(e.reviewState).toBe('READY_FOR_REVIEW');
    // message ids and the chat reference are kept only as digit-free derived references
    expect(e.provenance.whatsapp?.messageRefs).toEqual([expect.stringMatching(/^wam_[a-p]{24}$/)]);
    expect(e.provenance.whatsapp?.chatRef).toMatch(/^wac_[a-p]{24}$/);
    expect(JSON.stringify(e)).not.toContain('wamid-SYN-1');
    expect(JSON.stringify(e)).not.toContain('chat-hash-SYN');
  });
  it('a message to a number that is not the tenant’s is not ingested', async () => {
    const svc = service();
    const e = await svc.submitText(TH, {
      channel: 'WHATSAPP',
      text: fixture('07-whatsapp.txt'),
      whatsapp: { ...wa, businessNumber: 'wa:tripper-synthetic' },
    });
    expect(e).toMatchObject({ status: 'REJECTED', rejection: 'SOURCE_NOT_APPROVED' });
    expect(e.layers.source.sanitizedText).toBe('');
    expect(svc.list(TH)).toHaveLength(0);
    expect(svc.rejections(TH)).toHaveLength(1);
  });
});

describe('e-mail (approved mailbox, folder and sender only)', () => {
  const base = {
    mailbox: 'bookings@travelhub-synthetic.test',
    folder: 'INBOX/Partner orders',
    messageId: '<SYN-MSG-1@synthetic-agency.test>',
    threadId: 'thread-SYN-1',
    from: 'reservations@synthetic-agency.test',
    receivedAt: NOW,
    subject: 'New booking SYN-B2B-3008',
    text: fixture('08-email-body.txt'),
    attachments: [],
  };
  it('e-mail body: derived message / thread references, validated sender and time; provider from the approved sender', async () => {
    const [e] = await service().submitEmail(TH, base);
    expect(e?.inputChannel).toBe('EMAIL_BODY');
    expect(e?.provider.value).toBe('B2B_PARTNER');
    expect(e?.provenance.email).toEqual({
      mailbox: base.mailbox,
      folder: base.folder,
      messageRef: expect.stringMatching(/^msg_[a-p]{24}$/),
      threadRef: expect.stringMatching(/^thr_[a-p]{24}$/),
      sender: base.from,
      receivedAt: NOW,
    });
    expect(JSON.stringify(e)).not.toContain('SYN-MSG-1');
    expect(JSON.stringify(e)).not.toContain('thread-SYN-1');
    expect(e?.layers.normalized?.legs[0]).toMatchObject({
      direction: 'DEPARTURE',
      localDate: '2026-11-07',
      localTime: '09:30',
    });
    expect(e?.reviewState).toBe('READY_FOR_REVIEW');
  });
  it('unapproved sender, mailbox or folder → nothing ingested', async () => {
    const svc = service();
    for (const m of [
      { ...base, from: 'someone@unknown.test' },
      { ...base, folder: 'INBOX' },
      { ...base, mailbox: 'other@travelhub-synthetic.test' },
    ]) {
      const [e] = await svc.submitEmail(TH, m);
      expect(e).toMatchObject({ status: 'REJECTED', rejection: 'SOURCE_NOT_APPROVED' });
    }
    expect(svc.list(TH)).toHaveLength(0);
  });
  it('forward by staff: original sender used for recognition; an attachment is HOLD (not ingested, no name kept)', async () => {
    const svc = service();
    const fwd = await svc.submitEmail(TH, {
      ...base,
      messageId: '<SYN-MSG-2@travelhub-synthetic.test>',
      from: 'ops@travelhub-synthetic.test',
      subject: 'Fwd: order',
      text: `---------- Forwarded message ---------\nFrom: Orders <orders@intui.test>\n\n${fixture('02-intui-departure.txt')}`,
    });
    expect(fwd[0]).toMatchObject({ inputChannel: 'EMAIL_FORWARD', provider: { value: 'INTUI' } });
    expect(fwd[0]?.provenance.email?.originalSender).toBe('orders@intui.test');
    const withPdf = await svc.submitEmail(TH, {
      ...base,
      messageId: '<SYN-MSG-3@intui.test>',
      from: 'orders@intui.test',
      subject: 'Voucher',
      text: 'Please find the voucher attached.',
      attachments: [
        {
          fileName: 'voucher-SYN-INT-1009.pdf',
          contentType: 'application/pdf',
          bytes: pdfOf('09-email-pdf.txt'),
        },
      ],
    });
    expect(withPdf).toHaveLength(1);
    expect(withPdf[0]).toMatchObject({
      inputChannel: 'EMAIL_ATTACHMENT',
      status: 'REJECTED',
      rejection: 'UNSUPPORTED_INPUT_TYPE',
    });
    expect(JSON.stringify(withPdf)).not.toContain('voucher-SYN-INT-1009');
    expect(svc.list(TH)).toHaveLength(1); // the forward only
    expect(svc.rejections(TH).map((r) => r.reason)).toEqual(['UNSUPPORTED_INPUT_TYPE']);
  });
});

describe('HOLD — PDF, CSV and XLSX uploads are not ingested (owner decision on review #18)', () => {
  it('PDF upload (text or scanned): UNSUPPORTED_INPUT_TYPE, nothing persisted, no file name kept', async () => {
    const svc = service();
    for (const bytes of [pdfOf('10-text-pdf.txt'), buildPdf([])]) {
      const e = await svc.submitPdf(TH, { fileName: 'order-SYN-INT-1010.pdf', bytes });
      expect(e).toMatchObject({
        inputChannel: 'PDF_TEXT',
        status: 'REJECTED',
        rejection: 'UNSUPPORTED_INPUT_TYPE',
      });
      expect(e.layers.source.sanitizedText).toBe('');
      expect(JSON.stringify(e)).not.toContain('order-SYN-INT-1010');
    }
    expect(svc.list(TH)).toHaveLength(0);
  });
  it('CSV upload: UNSUPPORTED_INPUT_TYPE — no row enters canonical persistence', async () => {
    const svc = service();
    const { items, summary } = await svc.submitCsv(TH, {
      fileName: 'intui-synthetic-export.csv',
      text: fixture('13-bulk.csv'),
    });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      inputChannel: 'CSV',
      status: 'REJECTED',
      rejection: 'UNSUPPORTED_INPUT_TYPE',
    });
    expect(summary).toMatchObject({ rows: 0, total: 1, rejected: 1 });
    expect(svc.list(TH)).toHaveLength(0);
    expect(JSON.stringify(items)).not.toMatch(/SYN-CSV|intui-synthetic-export/);
  });
  it('XLSX upload: UNSUPPORTED_INPUT_TYPE', async () => {
    const svc = service();
    const r = await svc.submitXlsx(TH, { fileName: 'export.xlsx', bytes: new Uint8Array([80, 75, 3, 4]) });
    expect(r.items[0]).toMatchObject({ inputChannel: 'XLSX', rejection: 'UNSUPPORTED_INPUT_TYPE' });
    expect(svc.list(TH)).toHaveLength(0);
  });
});

describe('HOLD — partner-API events are not ingested by intake (owner decision on review #18)', () => {
  const event = (over: Partial<ConnectorEvent> = {}): ConnectorEvent => ({
    event_id: 'n-SYN-1',
    event_type: 'BOOKING_NEW',
    booking_direction: 'INBOUND_SUPPLIER',
    external_booking_id: 'SYN-INT-1001',
    version: 1,
    service_type: 'transfer',
    legs: [
      {
        external_leg_id: 'SYN-INT-1001-A',
        kind: 'ARRIVAL',
        pickup: { kind: 'AIRPORT', code: 'HRG', name: 'Hurghada Airport' },
        dropoff: { kind: 'HOTEL', name: 'Hotel Alpha' },
        service_datetime: {
          original: '2026-11-03 10:20',
          source_timezone: 'Africa/Cairo',
          local_date: '2026-11-03',
          local_time: '10:20',
          timezone: 'Africa/Cairo',
          instant: '2026-11-03T08:20:00.000Z',
        },
        passengers: { adults: 2, children: 1, lead_name: 'TEST GUEST 001' },
        flight: { number: 'XX123' },
      },
    ],
    price: {
      original_amount: '45.00',
      original_currency: 'EUR',
      amount_minor: 4500,
      currency: 'EUR',
      basis: 'NET_TO_SUPPLIER',
    },
    partner_status_raw: 'new',
    canonical_status: 'REQUESTED',
    partner_metadata: {},
    tenant_id: 'travel-hub',
    partner_id: 'intui',
    connection_id: 'c-intui-th',
    connection_mode: 'LIVE',
    provenance: {
      adapter: 'intui',
      adapter_version: 'x',
      mapping_version: 'm',
      received_at: NOW,
      payload_hash: 'h1',
      channel: 'webhook',
      signature_verified: true,
    },
    ...over,
  });

  it("an event of the caller's tenant: UNSUPPORTED_INPUT_TYPE, nothing persisted", async () => {
    const svc = service();
    const e = await svc.fromConnectorEvent(TH, event());
    expect(e).toMatchObject({
      inputChannel: 'PARTNER_API',
      status: 'REJECTED',
      rejection: 'UNSUPPORTED_INPUT_TYPE',
    });
    expect(svc.list(TH)).toHaveLength(0);
    expect(JSON.stringify(e)).not.toContain('TEST GUEST 001');
    expect(bookingKey('travel-hub', 'intui', 'SYN-INT-1001')).toContain('SYN-INT-1001');
  });

  it('an event of another tenant is refused', async () => {
    expect(await service().fromConnectorEvent(TH, event({ tenant_id: 'tripper' }))).toMatchObject({
      status: 'REJECTED',
      rejection: 'TENANT_MISMATCH',
    });
  });
});
