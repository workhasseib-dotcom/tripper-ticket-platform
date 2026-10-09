// Review #18 owner decision — Text Intake baseline (DECISIONS.md "Review #18 decision — Text Intake baseline"):
// central persistence boundary, metadata, closed pax grammar, exact card span / whole-line ambiguity, IBAN and visa
// policy, capability gating. Synthetic only: card numbers are public test numbers; ids and names are invented.
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { normalizeText, sanitize, type IntakeEnvelope } from '../src/index.js';
import { persistenceLeaks } from '../src/service.js';
import { NOW, TH, service } from './setup.js';

const CARD = '4111 1111 1111 1111';
const san = (t: string) => sanitize(normalizeText(t));
/** every 13–19 digit run (separators ignored inside a string) that passes Luhn — never in anything persisted */
const luhn = (d: string) => {
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let x = Number(d[d.length - 1 - i]);
    if (i % 2) x = x * 2 > 9 ? x * 2 - 9 : x * 2;
    sum += x;
  }
  return sum % 10 === 0;
};
const cardShaped = (o: unknown): string[] => {
  const hits: string[] = [];
  const walk = (v: unknown, path: string) => {
    if (typeof v === 'string') {
      // system hashes (64 / 16 hex), the artifact reference, the idempotency key and the intake id are typed fields
      if (
        /(?:^|\.)(?:rawHash|contentKey|rawArtifactRef|artifactRef|intakeId|hash|source_ref|idempotency_key)$/.test(
          path,
        )
      )
        return;
      for (const run of v.match(/\d(?:[\s\-./]?\d){12,}/g) ?? []) {
        const d = run.replace(/\D/g, '');
        for (let a = 0; a + 13 <= d.length; a++)
          for (let z = a + 13; z <= Math.min(d.length, a + 19); z++)
            if (luhn(d.slice(a, z))) hits.push(`${path}`);
      }
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
    else if (v && typeof v === 'object')
      for (const [k, x] of Object.entries(v as Record<string, unknown>)) walk(x, path ? `${path}.${k}` : k);
  };
  walk(o, '');
  return hits;
};
const ARR =
  'Booked via: Intui\nOrder ID: SYN-TB-1\nType: Arrival\nDate: 2026-11-03\nTime: 10:20\nFlight: XX123\nFrom: Hurghada Airport\nTo: Hotel Alpha, Hurghada\nLead name: TEST GUEST 180\n';

describe('capability matrix — text only; structured import HOLD', () => {
  it('paste, manual text, e-mail body and WhatsApp body are ingested', async () => {
    const svc = service();
    expect((await svc.submitText(TH, { channel: 'PASTE', text: `${ARR}Adults: 2` })).status).toBe(
      'NEEDS_REVIEW',
    );
    expect((await svc.submitText(TH, { channel: 'MANUAL', text: `${ARR}Adults: 3` })).status).toBe(
      'NEEDS_REVIEW',
    );
    const wa = await svc.submitText(TH, {
      channel: 'WHATSAPP',
      text: `${ARR}Adults: 4`,
      whatsapp: {
        businessNumber: 'wa:travel-hub-synthetic',
        messageIds: ['wamid-TB-1'],
        chatRef: 'c',
        sentAt: NOW,
      },
    });
    expect(wa.status).toBe('NEEDS_REVIEW');
    const [mail] = await svc.submitEmail(TH, {
      mailbox: 'bookings@travelhub-synthetic.test',
      folder: 'INBOX/Partner orders',
      messageId: '<TB-1@intui.test>',
      threadId: 't-TB-1',
      from: 'orders@intui.test',
      receivedAt: NOW,
      subject: 'order',
      text: `${ARR}Adults: 5`,
      attachments: [],
    });
    expect(mail?.status).toBe('NEEDS_REVIEW');
  });
  it('CSV, XLSX, PDF, e-mail attachments and partner events: UNSUPPORTED_INPUT_TYPE, nothing persisted', async () => {
    const svc = service();
    const bytes = new TextEncoder().encode(`${ARR}${CARD}`);
    const held = [
      ...(await svc.submitCsv(TH, { fileName: `card ${CARD}.csv`, text: `a,b\n${CARD},x` })).items,
      ...(await svc.submitXlsx(TH, { fileName: `card ${CARD}.xlsx`, bytes })).items,
      await svc.submitPdf(TH, { fileName: `Visa ${CARD}.pdf`, bytes }),
      ...(await svc.submitEmail(TH, {
        mailbox: 'bookings@travelhub-synthetic.test',
        folder: 'INBOX/Partner orders',
        messageId: '<TB-2@intui.test>',
        threadId: 't-TB-2',
        from: 'orders@intui.test',
        receivedAt: NOW,
        subject: 'files',
        text: 'see attached',
        attachments: [
          { fileName: `card-${CARD.replace(/ /g, '')}.docx`, contentType: 'application/msword', bytes },
        ],
      })),
    ];
    expect(held.map((e) => e.rejection)).toEqual([
      'UNSUPPORTED_INPUT_TYPE',
      'UNSUPPORTED_INPUT_TYPE',
      'UNSUPPORTED_INPUT_TYPE',
      'UNSUPPORTED_INPUT_TYPE',
    ]);
    expect(svc.list(TH)).toHaveLength(0);
    expect(cardShaped([held, svc.rejections(TH)])).toEqual([]);
    expect(JSON.stringify([held, svc.rejections(TH)])).not.toMatch(/\.csv|\.xlsx|\.pdf|\.docx/);
  });
});

describe('metadata crosses the persistence boundary (review #18 B4)', () => {
  const wa = {
    businessNumber: 'wa:travel-hub-synthetic',
    messageIds: ['wamid-TB-3'],
    chatRef: 'chat-TB',
    sentAt: NOW,
  };
  it.each([
    [{ ...wa, messageIds: [CARD.replace(/ /g, '')] }, 'whatsapp.messageIds[0]'],
    [{ ...wa, messageIds: ['ok-1', `wamid.${CARD.replace(/ /g, '')}`] }, 'whatsapp.messageIds[1]'],
    [{ ...wa, chatRef: `chat ${CARD}` }, 'whatsapp.chatRef'],
  ])('WhatsApp id / chat reference with a possible card number → not persisted (%#)', async (meta, label) => {
    const svc = service();
    const e = await svc.submitText(TH, { channel: 'WHATSAPP', text: `${ARR}Adults: 2`, whatsapp: meta });
    expect(e).toMatchObject({ status: 'REJECTED', rejection: 'SENSITIVE_NUMERIC_AMBIGUITY' });
    expect(e.sensitiveReview).toContainEqual(expect.objectContaining({ line: 0, label }));
    expect(svc.list(TH)).toHaveLength(0);
    expect(cardShaped([e, svc.rejections(TH)])).toEqual([]);
  });
  it('WhatsApp: ids, chat reference and business number are stored as digit-free derived references', async () => {
    const e = await service().submitText(TH, { channel: 'WHATSAPP', text: `${ARR}Adults: 2`, whatsapp: wa });
    expect(e.provenance.whatsapp).toEqual({
      messageRefs: [expect.stringMatching(/^wam_[a-p]{24}$/)],
      chatRef: expect.stringMatching(/^wac_[a-p]{24}$/),
      sentAt: NOW,
    });
    expect(e.provenance.rawSourceReference).toMatch(/^whatsapp:wan_[a-p]{24}\/wam_[a-p]{24}$/);
    expect(JSON.stringify(e)).not.toMatch(/wamid-TB-3|chat-TB|travel-hub-synthetic/);
  });
  it('WhatsApp: a sentAt that is not ISO-8601 is not kept', async () => {
    const e = await service().submitText(TH, {
      channel: 'WHATSAPP',
      text: `${ARR}Adults: 2`,
      whatsapp: { ...wa, sentAt: `sent ${CARD}` },
    });
    expect(e.provenance.whatsapp?.sentAt).toBeNull();
    expect(cardShaped(e)).toEqual([]);
  });
  const mail = {
    mailbox: 'bookings@travelhub-synthetic.test',
    folder: 'INBOX/Partner orders',
    messageId: '<TB-4@intui.test>',
    threadId: 't-TB-4',
    from: 'orders@intui.test',
    receivedAt: NOW,
    subject: 'order',
    text: `${ARR}Adults: 2`,
    attachments: [],
  };
  it.each([
    [{ ...mail, messageId: `<${CARD.replace(/ /g, '')}@intui.test>` }, 'email.messageId'],
    [{ ...mail, threadId: `thread ${CARD}` }, 'email.threadId'],
    [{ ...mail, from: `${CARD.replace(/ /g, '')}@intui.test` }, 'email.sender'],
  ])('e-mail id / thread / sender with a possible card number → not persisted (%#)', async (m, label) => {
    const svc = service();
    const [e] = await svc.submitEmail(TH, m);
    expect(e).toMatchObject({ status: 'REJECTED', rejection: 'SENSITIVE_NUMERIC_AMBIGUITY' });
    expect(e?.sensitiveReview).toContainEqual(expect.objectContaining({ line: 0, label }));
    expect(svc.list(TH)).toHaveLength(0);
    expect(cardShaped([e, svc.rejections(TH)])).toEqual([]);
  });
  it('e-mail: a forwarded original sender with a possible card number is not kept; receivedAt must be ISO', async () => {
    const [e] = await service().submitEmail(TH, {
      ...mail,
      from: 'ops@travelhub-synthetic.test',
      subject: 'Fwd: order',
      receivedAt: 'yesterday',
      text: `---------- Forwarded message ---------\nFrom: Orders <${CARD.replace(/ /g, '')}@intui.test>\n\n${ARR}Adults: 2`,
    });
    expect(e?.provenance.email?.originalSender).toBeUndefined();
    expect(e?.provenance.email?.receivedAt).toBeNull();
    expect(cardShaped(e)).toEqual([]);
  });
  it('e-mail: an unapproved mailbox is rejected with a hash of the whole message, not of an identifier', async () => {
    const svc = service();
    await svc.submitEmail(TH, { ...mail, mailbox: 'x@y.test', messageId: CARD.replace(/ /g, '') });
    expect(svc.rejections(TH)[0]?.hash).toMatch(/^[0-9a-f]{64}$/);
    // (an unkeyed hash of a card-shaped identifier alone would be brute-forceable)
    expect(svc.rejections(TH)[0]?.hash).not.toBe(
      createHash('sha256').update(CARD.replace(/ /g, '')).digest('hex'),
    );
    expect(cardShaped(svc.rejections(TH))).toEqual([]);
  });
});

describe('final persistence guard (central boundary)', () => {
  it('a possible card number in any persisted field is found by path (defence in depth)', async () => {
    const e = await service().submitText(TH, { channel: 'PASTE', text: `${ARR}Adults: 2` });
    expect(persistenceLeaks(e)).toEqual([]);
    const tampered = structuredClone(e) as IntakeEnvelope & {
      layers: { extracted: { leadName: { value: string } } };
    };
    tampered.layers.extracted.leadName.value = `TEST ${CARD}`;
    (tampered.provenance as { rawSourceReference: string }).rawSourceReference = `x ${CARD}`;
    expect(persistenceLeaks(tampered)).toEqual([
      'provenance.rawSourceReference',
      'layers.extracted.leadName.value',
    ]);
  });
  it('an evidence text is covered only when it equals the stored text at its own offsets', async () => {
    const e = await service().submitText(TH, { channel: 'PASTE', text: `${ARR}Adults: 2` });
    const t = structuredClone(e) as IntakeEnvelope & {
      layers: { extracted: { leadName: { evidence: { text: string } } } };
    };
    t.layers.extracted.leadName.evidence.text = `TEST ${CARD}`;
    expect(persistenceLeaks(t)).toEqual(['layers.extracted.leadName.evidence.text']);
  });
  it('stays linear on input that produces many detections and stored lines (100 000 characters)', async () => {
    for (const unit of ['CVV 1 2 3 ', '4\n', 'Ref 1234567890123 x\n']) {
      const text = `${ARR}${unit.repeat(Math.ceil(100000 / unit.length))}`;
      const t0 = performance.now();
      await service().submitText(TH, { channel: 'PASTE', text });
      expect(performance.now() - t0).toBeLessThan(1500);
    }
  });
  it('a stored item with a redacted passport line is kept (the guard does not re-read its own sanitized text)', async () => {
    const svc = service();
    const [e] = await svc.submitEmail(TH, {
      mailbox: 'bookings@travelhub-synthetic.test',
      folder: 'INBOX/Partner orders',
      messageId: '<TB-PP@intui.test>',
      threadId: 't-TB-PP',
      from: 'orders@intui.test',
      receivedAt: NOW,
      subject: 'order',
      text: `${ARR}Adults: 2\nPassport: A1234567\nPhone +20 105 997 6410\nHotel Alpha`,
      attachments: [],
    });
    expect(e?.rejection).toBeNull();
    expect(svc.list(TH)).toHaveLength(1);
    expect(JSON.stringify(e)).not.toContain('A1234567');
    expect(e?.layers.source.sanitizedText).toContain('Phone +20 105 997 6410');
  });
  it('a typed field is exempt only while it matches its contract', async () => {
    const e = await service().submitText(TH, { channel: 'PASTE', text: `${ARR}Adults: 2` });
    const t = structuredClone(e) as IntakeEnvelope & { rawHash: string; rawArtifactRef: string };
    t.rawHash = `card ${CARD}`;
    t.rawArtifactRef = `artifact ${CARD}`;
    expect(persistenceLeaks(t)).toEqual(expect.arrayContaining(['rawHash', 'rawArtifactRef']));
  });
});

describe('closed pax grammar (review #18)', () => {
  const NO_PAX = ARR;
  const pax = (e: IntakeEnvelope) => {
    const n = e.layers.normalized;
    return [n?.adults ?? null, n?.children ?? null, n?.infants ?? null, n?.paxTotal ?? null];
  };
  it.each([
    ['Adults: 3', [3, null, null, null]],
    ['Children: 1\nAdults: 2', [2, 1, null, null]],
    ['Infants: 1\nAdults: 2', [2, null, 1, null]],
    ['3 adults', [3, null, null, null]],
    ['2 adults\n1 child', [2, 1, null, null]],
    ['2 adults\n1 infant', [2, null, 1, null]],
    ['Pax: 4', [null, null, null, 4]],
    ['4 pax', [null, null, null, 4]],
    ['2 بالغين و 1 طفل', [2, 1, null, null]],
  ])('%j → extracted', async (line, want) => {
    const e = await service().submitText(TH, { channel: 'PASTE', text: `${NO_PAX}${line}` });
    expect(pax(e)).toEqual(want);
    expect(e.validation.warnings.some((w) => w.startsWith('pax_ambiguous'))).toBe(false);
  });
  it.each([
    ['2 to 3 passengers', 'paxTotal'],
    ['Sedan for 2 to 3 passengers', 'paxTotal'],
    ['minimum 6 guests', 'paxTotal'],
    ['max 4 persons', 'paxTotal'],
    ['Car 1: 3 pax\nCar 2: 3 pax', 'paxTotal'],
    ['Pax: 4; Pax: 5', 'paxTotal'],
    ['Pax: 4\nPax: 5', 'paxTotal'],
    ['4 أشخاص كحد أقصى', 'paxTotal'],
    ['2+1 pax', 'paxTotal'],
    ['2.5 adults', 'adults'],
    ['Adults: 2 or 3', 'adults'],
    ['at least 2 adults', 'adults'],
    ['up to 3 adults', 'adults'],
    ['Minibus 2: 3 adults 1 child', 'adults'],
    ['Adults: 2; Adults: 3', 'adults'],
    ['3 pax, 2 adults', 'paxTotal'],
  ])('%j → no count, pax_ambiguous, operator correction', async (line, role) => {
    const e = await service().submitText(TH, { channel: 'PASTE', text: `${NO_PAX}${line}` });
    expect(pax(e)).toEqual([null, null, null, null]);
    expect(e.validation.warnings).toContain(`pax_ambiguous:${role}`);
    expect(e.reviewState).not.toBe('READY_FOR_REVIEW');
  });
});

describe('card redaction boundary — exact span, or the whole line withheld (review #18)', () => {
  it('a confirmed card is redacted on its exact span; every neighbouring line is kept byte for byte', () => {
    const lines = [
      'Phone: +20 100 123 4567',
      'Ticket: 176-2345678901',
      'Date: 2026-11-03',
      'Flight MS 986 at 10:20',
      'Ref: SYN-NB-1',
    ];
    const r = san([`Card: ${CARD}`, ...lines].join('\n'));
    expect(r.cardPresent).toBe(true);
    expect(r.text.split('\n')).toEqual(['Card: [CARD REDACTED]', ...lines]);
  });
  it('a card with its expiry: only the card and the expiry go; the next lines stay', () => {
    expect(san(`Card: ${CARD} exp 12/27\n2 adults\nPhone: 0100 123 4567`).text).toBe(
      'Card: [CARD REDACTED] exp [EXPIRY REDACTED]\n2 adults\nPhone: 0100 123 4567',
    );
  });
  it('digits that join the card on its line: no partial redaction — the whole line is withheld', () => {
    for (const t of [`Card: ${CARD} 0100 123 4567`, `Card: ${CARD} 2026-11-03 10:20`]) {
      const r = san(t);
      expect(r.cardPresent).toBe(false);
      expect(r.ambiguousPresent).toBe(true);
      expect(r.text).toBe('Card: [LINE WITHHELD]');
    }
  });
  it('an unlabelled number after a bare card is never consumed as a "code": its lines are withheld instead', () => {
    expect(san(`Visa ${CARD}\n- 315\nTransfer 743,50`).text).toBe(
      '[LINE WITHHELD]\n[LINE WITHHELD]\nTransfer 743,50',
    );
    expect(san(`Card: ${CARD}\n3326 $`).text).toBe('Card: [LINE WITHHELD]\n[LINE WITHHELD]');
    expect(san(`Card ${CARD} 123`).text).toBe('[LINE WITHHELD]');
    // a code directly after the card's expiry is part of the card record
    expect(san(`Card: ${CARD} 12/27 123`)).toMatchObject({
      cardPresent: true,
      text: 'Card: [CARD REDACTED]',
    });
  });
  it('an ambiguous chain over several lines withholds each line it touches, each named for review', () => {
    const r = san('Card: 16270021650330132 exp 08/27\n(b) 263,50\n* 272,50 EGP\nHotel Alpha');
    expect(r.text.split('\n')).toEqual([
      'Card: [LINE WITHHELD]',
      '[LINE WITHHELD]',
      '[LINE WITHHELD]',
      'Hotel Alpha',
    ]);
  });
});

describe('visa policy: "visa" alone is not card evidence (review #18)', () => {
  it.each([
    [`Visa requirements for Egypt\n${CARD}`, 'AMBIGUOUS'],
    [`Visa requirements for Egypt ${CARD}`, 'AMBIGUOUS'],
    [`visa fee 25 USD, ref ${CARD.replace(/ /g, '')}`, 'AMBIGUOUS'],
    [`Visa: ${CARD}`, 'CONFIRMED'],
    [`VISA ${CARD}`, 'CONFIRMED'],
    [`Visa no. ${CARD}`, 'CONFIRMED'],
    [`Visa requirements for Egypt\nRef ${CARD} exp 12/27`, 'CONFIRMED'],
  ])('%j → %s', (t, want) => {
    const r = san(t);
    expect(r.cardPresent ? 'CONFIRMED' : r.ambiguousPresent ? 'AMBIGUOUS' : 'NONE').toBe(want);
    expect(r.text).not.toMatch(/1111/);
  });
});

describe('IBAN policy: a valid IBAN never overrides FC-1 (review #18)', () => {
  it('a valid IBAN followed by digits that complete a card candidate → the composite line is AMBIGUOUS, not cut', () => {
    const r = san('IBAN: DE49 3704 0044 0532 0130 41 11 1111 1111 1111');
    expect(r.ambiguousPresent).toBe(true);
    expect(r.cardPresent).toBe(false);
    expect(r.text).toBe('IBAN: [LINE WITHHELD]');
  });
  it('a valid IBAN on its own, with a phone on the next line, is kept', () => {
    const t = 'IBAN: DE89 3704 0044 0532 0130 00\nPhone: 0100 123 4567';
    expect(san(t).text).toBe(t);
  });
});
