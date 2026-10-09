/**
 * IntakeService — the ONE canonical intake boundary for every channel:
 *
 *   CANONICAL INTAKE → VALIDATION → DUPLICATE/CONFLICT → REVIEW POLICY → CANONICAL BOOKING DRAFT → DOMAIN
 *
 * Tenant context comes from the caller's session, never from the input. Every store is keyed by tenant; nothing is
 * looked up across tenants. Nothing here writes a booking: an accepted draft is handed to Booking Core.
 */
import { createHash, randomUUID } from 'node:crypto';
import type { ConnectorEvent } from '@travel-os/connectors';
import { compareSignals, type SignalProfile } from '@travel-os/migration-kit';
import { parse as parseCsv } from 'csv-parse/sync';
import type { TenantIntakeConfig } from './config.js';
import { RECOGNITION_PROFILES } from './config.js';
import { buildDraft } from './draft.js';
import { EXTRACTOR_VERSION, extract, type ExtractContext } from './extract.js';
import { pdfTextPages } from './pdf.js';
import type { AiExtractor, OcrEngine, SpreadsheetReader } from './ports.js';
import { recognizeProvider, recognizeService } from './recognize.js';
import { sanitize, sensitiveReview, type Sanitized } from './sensitive.js';
import { normalizeText } from './text.js';
import type {
  DuplicateSignal,
  ExtractedBooking,
  Field,
  Place,
  InputChannel,
  IntakeEnvelope,
  IntakeProvenance,
  IntakeQuarantineReason,
  LegCandidate,
  ProviderId,
  QuarantineEntry,
  Recognition,
  RejectionReason,
  ServiceType,
  TenantContext,
  TransferDirection,
  SensitiveReviewEntry,
} from './types.js';
import { NORMALIZATION_VERSION, validate } from './validate.js';
import { classifyPlace, parseDate, parseFlight, parseMoney, parseTime } from './values.js';

const SEP = '\u0000';
const sha256 = (data: string | Uint8Array) => createHash('sha256').update(data).digest('hex');
/** Reasons a person may acknowledge (an existing booking is involved); everything else blocks confirmation. */
const CONFLICT_REASONS: ReadonlySet<IntakeQuarantineReason> = new Set([
  'CHANGED_REIMPORT',
  'POTENTIAL_DUPLICATE',
  'POTENTIAL_ROUND_TRIP',
]);
/** Marks reasons that compare this item with ANOTHER item (as opposed to the item's own content). */
const CROSS_ITEM = 'cross_item';
/**
 * Reasons that, once raised, stay until a person resolves the item (confirm with acknowledgement, or reject): an
 * unrelated edit can never turn a conflict or a source defect into a normal booking.
 */
const STICKY_REASONS: ReadonlySet<IntakeQuarantineReason> = new Set([
  'UNSUPPORTED_SOURCE_SHAPE',
  'PII_POLICY_VIOLATION',
  'SENSITIVE_REVIEW_REQUIRED',
  'IDENTITY_CONFLICT',
]);
/**
 * Sticky: source defects, and every cross-item conflict. Reasons about the item's own content (missing fields, an
 * in-text "round trip" without both legs, …) are re-derived on every evaluation, so an edit that fixes them clears
 * them; cross-item reasons are only resolved by an acknowledged confirmation or a rejection.
 */
const isSticky = (q: QuarantineEntry) => STICKY_REASONS.has(q.reason) || q.field === CROSS_ITEM;
/** Only cross-item conflicts may be acknowledged; an in-item round-trip ambiguity is a quarantine. */
const isAcknowledgeable = (q: QuarantineEntry) => CONFLICT_REASONS.has(q.reason) && q.field === CROSS_ITEM;

export class IntakeError extends Error {
  constructor(
    readonly code: 'not_found' | 'not_allowed' | 'invalid_edit',
    message: string,
  ) {
    super(message);
    this.name = 'IntakeError';
  }
}

export interface CorrectionFeedback {
  readonly tenantId: string;
  readonly intakeId: string;
  readonly profile: { readonly id: ProviderId; readonly version: string };
  readonly extractorVersion: string;
  readonly field: string;
  readonly extracted: unknown;
  readonly corrected: unknown;
  readonly at: string;
}

export interface EmailMessage {
  readonly mailbox: string;
  readonly folder: string;
  readonly messageId: string;
  readonly threadId: string;
  readonly from: string;
  readonly receivedAt: string;
  readonly subject: string;
  readonly text: string;
  readonly attachments: readonly {
    readonly fileName: string;
    readonly contentType: string;
    readonly bytes: Uint8Array;
  }[];
}

export interface BulkSummary {
  readonly rows: number;
  readonly total: number;
  readonly valid: number;
  readonly ready: number;
  readonly duplicate: number;
  readonly conflict: number;
  readonly quarantined: number;
  readonly rejected: number;
}

interface Core {
  readonly channel: InputChannel;
  /** SANITIZED_SOURCE (sensitive values already removed). */
  readonly storedText: string;
  readonly detections: IntakeEnvelope['layers']['source']['sensitiveDetections'];
  /** RAW_SOURCE_REFERENCE: where the original lives outside Travel OS, if anywhere. */
  readonly rawSourceReference: string;
  readonly passportPresent: boolean;
  readonly cardPresent: boolean;
  /** a possible card number was withheld (external source available; reviewed against it) */
  readonly ambiguousPresent?: boolean;
  readonly rawHash: string;
  readonly artifactRef: string;
  readonly receivedAt: string;
  readonly idempotencyKey: string;
  readonly authenticated: boolean;
  readonly sender?: string;
  /** Original sender named inside a forwarded e-mail (unauthenticated text; weaker evidence). */
  readonly forwardedFrom?: string;
  readonly provenance: Partial<IntakeProvenance>;
  readonly extracted?: ExtractedBooking;
  readonly provider?: Recognition<ProviderId>;
  readonly service?: Recognition<ServiceType | null>;
  readonly extraQuarantine?: readonly QuarantineEntry[];
  readonly locate?: ExtractContext['locate'];
}

export interface IntakeServiceOptions {
  readonly configs: readonly TenantIntakeConfig[];
  /** Owner-confirmed status words per tenant (SYNTHETIC in tests); unknown words → UNKNOWN_STATUS. */
  readonly statusWords?: Readonly<
    Record<string, Readonly<Record<string, 'NEW' | 'CONFIRMED' | 'AMEND' | 'CANCEL'>>>
  >;
  readonly ai?: AiExtractor;
  readonly ocr?: OcrEngine;
  readonly xlsx?: SpreadsheetReader;
  readonly clock?: () => string;
}

export class IntakeService {
  private readonly items = new Map<string, Map<string, IntakeEnvelope>>(); // tenant → id → item
  private readonly byIdentity = new Map<string, string>(); // tenant|provider|ref → id
  private readonly byIdempotency = new Map<string, string>(); // tenant|key → id
  private readonly feedbackLog: CorrectionFeedback[] = [];
  /** Inputs that were not ingested (metadata only: tenant, channel, reason, hash, time). */
  private readonly rejectionLog: {
    tenantId: string;
    channel: InputChannel;
    reason: RejectionReason;
    hash: string;
    at: string;
  }[] = [];
  private readonly clock: () => string;

  constructor(private readonly opts: IntakeServiceOptions) {
    this.clock = opts.clock ?? (() => new Date().toISOString());
  }

  private config(tenantId: string): TenantIntakeConfig {
    const c = this.opts.configs.find((x) => x.tenantId === tenantId);
    if (!c) throw new IntakeError('not_allowed', `no intake configuration for tenant ${tenantId}`);
    return c;
  }
  private tenantItems(tenantId: string) {
    let m = this.items.get(tenantId);
    if (!m) this.items.set(tenantId, (m = new Map()));
    return m;
  }

  get(ctx: TenantContext, intakeId: string): IntakeEnvelope {
    const e = this.tenantItems(ctx.tenantId).get(intakeId);
    if (!e) throw new IntakeError('not_found', `intake ${intakeId} not found`);
    return e;
  }
  list(ctx: TenantContext): IntakeEnvelope[] {
    return [...this.tenantItems(ctx.tenantId).values()];
  }
  /** Operator-correction feedback of the caller's tenant only (never used to change profiles automatically). */
  feedback(ctx: TenantContext): CorrectionFeedback[] {
    return this.feedbackLog.filter((f) => f.tenantId === ctx.tenantId);
  }
  /** Inputs of the caller's tenant that were not ingested (metadata only). */
  rejections(ctx: TenantContext) {
    return this.rejectionLog.filter((r) => r.tenantId === ctx.tenantId);
  }

  // ───────────────────────────── channels ─────────────────────────────

  /** Copy/paste, a single WhatsApp message, an e-mail body or manual entry. */
  async submitText(
    ctx: TenantContext,
    input: {
      readonly channel: Extract<InputChannel, 'PASTE' | 'WHATSAPP' | 'MANUAL'>;
      readonly text: string;
      readonly whatsapp?: {
        readonly businessNumber: string;
        readonly messageIds: readonly string[];
        readonly chatRef: string;
        readonly sentAt: string;
      };
    },
  ): Promise<IntakeEnvelope> {
    const config = this.config(ctx.tenantId);
    const now = this.clock();
    if (
      input.channel === 'WHATSAPP' &&
      (!input.whatsapp || !config.whatsappNumbers.includes(input.whatsapp.businessNumber))
    )
      return this.rejected(ctx, input.channel, 'SOURCE_NOT_APPROVED', sha256(input.text), now);
    if (!input.text.trim()) return this.rejected(ctx, input.channel, 'EMPTY_INPUT', sha256(input.text), now);
    const rawHash = sha256(input.text);
    const key =
      input.channel === 'WHATSAPP' && input.whatsapp
        ? `whatsapp:${[...input.whatsapp.messageIds].sort().join(',')}`
        : `${input.channel.toLowerCase()}:${rawHash}`;
    return this.ingestText(ctx, {
      channel: input.channel,
      original: input.text,
      rawHash,
      rawSourceReference: input.whatsapp
        ? `whatsapp:${input.whatsapp.businessNumber}/${input.whatsapp.messageIds.join(',')}`
        : 'none (pasted/entered text; only the sanitized source is kept)',
      // OD-32: a WhatsApp message is an external source only with a stable message reference and a configured
      // retention that keeps it retrievable; pasted / entered text exists nowhere else
      externalSource:
        input.channel === 'WHATSAPP' &&
        !!input.whatsapp &&
        input.whatsapp.messageIds.length > 0 &&
        input.whatsapp.messageIds.every((id) => id.trim() !== '') &&
        input.whatsapp.chatRef.trim() !== '' &&
        config.whatsappSourceRetention?.retrievable === true &&
        config.whatsappSourceRetention.retentionDays > 0,
      idempotencyKey: key,
      receivedAt: now,
      provenance: input.whatsapp
        ? {
            whatsapp: {
              messageIds: input.whatsapp.messageIds,
              chatRef: input.whatsapp.chatRef,
              sentAt: input.whatsapp.sentAt,
            },
          }
        : {},
    });
  }

  /** E-mail from an approved mailbox/folder and sender; body and each attachment become their own items. */
  async submitEmail(ctx: TenantContext, msg: EmailMessage): Promise<IntakeEnvelope[]> {
    const config = this.config(ctx.tenantId);
    const now = this.clock();
    const mailboxOk = config.mailboxes.some(
      (m) => m.address.toLowerCase() === msg.mailbox.toLowerCase() && m.folders.includes(msg.folder),
    );
    const senderOk = config.approvedSenders.some((a) =>
      a.match.startsWith('@')
        ? msg.from.toLowerCase().endsWith(a.match.toLowerCase())
        : msg.from.toLowerCase() === a.match.toLowerCase(),
    );
    if (!mailboxOk || !senderOk)
      return [this.rejected(ctx, 'EMAIL_BODY', 'SOURCE_NOT_APPROVED', sha256(msg.messageId), now)];
    const forwarded =
      /^(fwd?|fw)\s*:/i.test(msg.subject) ||
      /-{2,}\s*Forwarded message\s*-{2,}|^Begin forwarded message:/im.test(msg.text);
    const originalSender = forwarded
      ? /^From:\s*(?:[^<\n]*<)?([^\s<>@]+@[^\s<>]+?)>?\s*$/im.exec(msg.text)?.[1]?.toLowerCase()
      : undefined;
    const emailProv = {
      mailbox: msg.mailbox,
      folder: msg.folder,
      messageId: msg.messageId,
      threadId: msg.threadId,
      sender: msg.from.toLowerCase(),
      ...(originalSender ? { originalSender } : {}),
      receivedAt: msg.receivedAt,
      attachmentHashes: msg.attachments.map((a) => sha256(a.bytes)),
    };
    const out: IntakeEnvelope[] = [];
    const mailRef = `mail:${msg.mailbox}/${msg.folder}/${msg.messageId}`;
    // Header lines of a forwarded message (From/To/Sent/Date/Subject/Cc) are not booking fields.
    const bodyText = `Subject: ${msg.subject}\n${stripForwardHeaders(msg.text)}`;
    const bodyHasBooking = /\d/.test(msg.text) && msg.text.trim().length > 40;
    if (msg.attachments.length === 0 || bodyHasBooking)
      out.push(
        await this.ingestText(ctx, {
          channel: forwarded ? 'EMAIL_FORWARD' : 'EMAIL_BODY',
          original: bodyText,
          rawHash: sha256(bodyText),
          rawSourceReference: mailRef,
          externalSource: true,
          idempotencyKey: `email:${msg.messageId}:${sha256(msg.text)}`,
          receivedAt: now,
          sender: msg.from,
          ...(originalSender ? { forwardedFrom: originalSender } : {}),
          provenance: { email: emailProv },
        }),
      );
    for (const a of msg.attachments) {
      if (a.contentType === 'application/pdf' || a.fileName.toLowerCase().endsWith('.pdf'))
        out.push(
          await this.submitPdf(ctx, {
            fileName: a.fileName,
            bytes: a.bytes,
            email: emailProv,
            sender: msg.from,
            ...(originalSender ? { forwardedFrom: originalSender } : {}),
            rawSourceReference: `${mailRef}#attachment=${a.fileName}`,
          }),
        );
      else
        out.push(
          await this.process(
            ctx,
            this.unsupported(
              'EMAIL_ATTACHMENT',
              a.bytes,
              now,
              `attachment type ${a.contentType} is not ingested`,
              {
                email: emailProv,
                file: { name: a.fileName, contentType: a.contentType },
              },
              `${mailRef}#attachment=${a.fileName}`,
            ),
          ),
        );
    }
    return out;
  }

  /** PDF: native text layer first; scans only through an enabled OCR engine, otherwise quarantined. */
  async submitPdf(
    ctx: TenantContext,
    input: {
      readonly fileName: string;
      readonly bytes: Uint8Array;
      readonly email?: IntakeProvenance['email'];
      readonly sender?: string;
      /** Original sender named inside a forwarded e-mail (unauthenticated text; weaker evidence). */
      readonly forwardedFrom?: string;
      readonly rawSourceReference?: string;
    },
  ): Promise<IntakeEnvelope> {
    const config = this.config(ctx.tenantId);
    const now = this.clock();
    const rawHash = sha256(input.bytes);
    const ref = input.rawSourceReference ?? `upload:${input.fileName} (original not retained)`;
    const file = { name: input.fileName, contentType: 'application/pdf' };
    let pages: readonly string[];
    let channel: InputChannel = input.email ? 'EMAIL_ATTACHMENT' : 'PDF_TEXT';
    try {
      const r = await pdfTextPages(input.bytes);
      pages = r.pages;
      if (!r.hasText) {
        if (!config.ocr || !this.opts.ocr)
          return this.process(
            ctx,
            this.unsupported(
              'PDF_SCANNED',
              input.bytes,
              now,
              'no text layer (scanned); OCR is not enabled for this tenant',
              {
                file: { ...file, pages: r.pages.length },
                ...(input.email ? { email: input.email } : {}),
              },
              ref,
            ),
          );
        pages = await this.opts.ocr.recognize(input.bytes, 'application/pdf');
        channel = 'PDF_SCANNED';
      }
    } catch {
      return this.process(
        ctx,
        this.unsupported(
          channel,
          input.bytes,
          now,
          'not a readable PDF',
          { file, ...(input.email ? { email: input.email } : {}) },
          ref,
        ),
      );
    }
    // Pages are joined with a form-feed line and sanitized together (a passport label at the end of one page and its
    // number on the next are still caught); page starts are then read from the sanitized text.
    const PAGE_BREAK = '\n\f\n';
    const sp = sanitize(normalizeText(pages.join(PAGE_BREAK)));
    const text = sp.text;
    const starts: number[] = [0];
    for (let k = text.indexOf(PAGE_BREAK); k >= 0; k = text.indexOf(PAGE_BREAK, k + 1))
      starts.push(k + PAGE_BREAK.length);
    const { detections, passportPresent, cardPresent, ambiguousPresent } = sp;
    return this.ingestText(ctx, {
      channel,
      original: text,
      sanitized: { text, detections, passportPresent, cardPresent, ambiguousPresent },
      rawHash,
      rawSourceReference: ref,
      // an e-mail attachment stays in the mailbox; an uploaded file is not retained
      externalSource: !!input.email,
      idempotencyKey: `file:${rawHash}`,
      receivedAt: now,
      ...(input.sender ? { sender: input.sender } : {}),
      ...(input.forwardedFrom ? { forwardedFrom: input.forwardedFrom } : {}),
      provenance: { file: { ...file, pages: pages.length }, ...(input.email ? { email: input.email } : {}) },
      locate: (offset) => ({ page: starts.filter((s) => s <= offset).length }),
    });
  }

  /** CSV bulk upload (header row + one row per leg or booking). */
  async submitCsv(ctx: TenantContext, input: { readonly fileName: string; readonly text: string }) {
    const rows = parseCsv(input.text, {
      bom: true,
      skip_empty_lines: true,
      relax_column_count: true,
    }) as string[][];
    return this.submitRows(ctx, { fileName: input.fileName, kind: 'CSV', rows, rawHash: sha256(input.text) });
  }

  /** XLSX bulk upload: needs a SpreadsheetReader (library decision pending); without one it is quarantined. */
  async submitXlsx(ctx: TenantContext, input: { readonly fileName: string; readonly bytes: Uint8Array }) {
    if (!this.opts.xlsx) {
      const e = await this.process(
        ctx,
        this.unsupported(
          'XLSX',
          input.bytes,
          this.clock(),
          'XLSX reader not enabled (library decision pending)',
          {
            file: {
              name: input.fileName,
              contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            },
          },
          `upload:${input.fileName} (original not retained)`,
        ),
      );
      return { items: [e], summary: summarize([e], 0) };
    }
    const rows = (await this.opts.xlsx.read(input.bytes)).map((r) => [...r]);
    return this.submitRows(ctx, {
      fileName: input.fileName,
      kind: 'XLSX',
      rows,
      rawHash: sha256(input.bytes),
    });
  }

  /** Partner API (P14-J): structured data is mapped deterministically — never by AI — into the same boundary. */
  async fromConnectorEvent(ctx: TenantContext, event: ConnectorEvent): Promise<IntakeEnvelope> {
    const now = this.clock();
    const config = this.config(ctx.tenantId);
    if (event.tenant_id !== ctx.tenantId)
      return this.rejected(ctx, 'PARTNER_API', 'TENANT_MISMATCH', event.provenance.payload_hash, now);
    const S = <T>(value: T): Field<T> => ({ value, confidence: 1, method: 'STRUCTURED' });
    const KIND: Readonly<Record<string, TransferDirection>> = {
      ARRIVAL: 'ARRIVAL',
      DEPARTURE: 'DEPARTURE',
      POINT_TO_POINT: 'POINT_TO_POINT',
    };
    const place = (p: ConnectorEvent['legs'][number]['pickup'], zone: string) => ({
      text: p.name,
      kind:
        p.kind === 'AIRPORT'
          ? ('AIRPORT' as const)
          : p.kind === 'HOTEL'
            ? ('HOTEL' as const)
            : ('PLACE' as const),
      ...(p.code ? { code: p.code } : {}),
      zone,
    });
    const legs: LegCandidate[] = event.legs
      .filter((l) => !l.cancelled)
      .map((l) => ({
        ...(KIND[l.kind] ? { direction: S(KIND[l.kind] as TransferDirection) } : {}),
        date: S(l.service_datetime.local_date),
        time: S(l.service_datetime.local_time),
        pickup: S(place(l.pickup, l.service_datetime.timezone)),
        dropoff: S(place(l.dropoff, l.service_datetime.timezone)),
        ...(l.flight?.number ? { flight: S(l.flight.number) } : {}),
      }));
    const first = event.legs[0];
    const intent =
      event.event_type === 'BOOKING_CANCELLED' ||
      event.canonical_status === 'CANCELLED' ||
      event.canonical_status === 'DECLINED'
        ? 'CANCEL'
        : event.event_type === 'BOOKING_AMENDED'
          ? 'AMEND'
          : 'NEW';
    const extracted: ExtractedBooking = {
      externalBookingId: S(event.external_booking_id),
      intent: S(intent),
      ...(first?.passengers.lead_name ? { leadName: S(first.passengers.lead_name) } : {}),
      ...(first ? { adults: S(first.passengers.adults) } : {}),
      ...(first?.passengers.children ? { children: S(first.passengers.children) } : {}),
      ...(first?.passengers.infants ? { infants: S(first.passengers.infants) } : {}),
      legs,
      ...(event.price
        ? {
            price: S({
              amountMinor: event.price.amount_minor,
              currency: event.price.currency,
              original: `${event.price.original_amount} ${event.price.original_currency}`,
            }),
          }
        : {}),
      passportPresent: false,
      roomNumberPresent: !!first?.room?.provided,
      unparsed: [],
    };
    const provider = config.partnerProviders[event.partner_id];
    const service: ServiceType =
      event.service_type === 'tour'
        ? 'TOUR'
        : event.service_type === 'activity'
          ? 'ACTIVITY'
          : event.service_type === 'stay'
            ? 'HOTEL'
            : 'TRANSFER';
    return this.process(ctx, {
      channel: 'PARTNER_API',
      storedText: '',
      detections: [],
      rawSourceReference: `partner:${event.partner_id}/${event.connection_id}/${event.event_id}`,
      passportPresent: false,
      cardPresent: false,
      rawHash: event.provenance.payload_hash,
      artifactRef: `connector:${event.connection_id}:${event.event_id}`,
      receivedAt: now,
      idempotencyKey: `provider:${event.partner_id}:${event.external_booking_id}:${event.version}`,
      authenticated: event.provenance.signature_verified,
      provenance: {
        connector: {
          partnerId: event.partner_id,
          connectionId: event.connection_id,
          eventId: event.event_id,
          payloadHash: event.provenance.payload_hash,
          adapterVersion: event.provenance.adapter_version,
          mappingVersion: event.provenance.mapping_version,
          signatureVerified: event.provenance.signature_verified,
        },
      },
      extracted,
      provider: provider
        ? { value: provider, confidence: 1, signals: [`connection:${event.connection_id}`] }
        : { value: 'UNKNOWN', confidence: 0, signals: [`unmapped_partner:${event.partner_id}`] },
      service: { value: service, confidence: 1, signals: [`service_type:${event.service_type}`] },
    });
  }

  // ───────────────────────────── operator actions ─────────────────────────────

  /** CONFIRM: only READY_FOR_REVIEW / AUTO_READY, or CONFLICT with the operator acknowledging the conflict. */
  confirm(ctx: TenantContext, intakeId: string, opts: { readonly acknowledgeConflict?: boolean } = {}) {
    const e = this.get(ctx, intakeId);
    const ok =
      e.reviewState === 'READY_FOR_REVIEW' ||
      e.reviewState === 'AUTO_READY' ||
      (e.reviewState === 'CONFLICT' && opts.acknowledgeConflict === true);
    if (!ok || !e.draft || e.proposal !== 'OPEN')
      throw new IntakeError(
        'not_allowed',
        `intake ${intakeId} is ${e.reviewState ?? e.status}; resolve it before confirming`,
      );
    const at = this.clock();
    e.proposal = e.layers.corrections.length ? 'EDITED_AND_ACCEPTED' : 'ACCEPTED';
    e.layers.finalAccepted = deepFreeze({ draft: structuredClone(e.draft), by: ctx.userId, at });
    e.reviewedAt = at;
    e.reviewedBy = ctx.userId;
    return {
      event: 'intake.item.accepted' as const,
      tenantId: ctx.tenantId,
      intakeId,
      draft: e.layers.finalAccepted.draft,
      acknowledgedConflict: e.reviewState === 'CONFLICT',
    };
  }

  /** Called by Booking Core after it created/changed the booking from the accepted draft. */
  markCommitted(ctx: TenantContext, intakeId: string) {
    const e = this.get(ctx, intakeId);
    if (e.proposal !== 'ACCEPTED' && e.proposal !== 'EDITED_AND_ACCEPTED')
      throw new IntakeError('not_allowed', 'only an accepted proposal can be committed');
    e.status = 'COMMITTED';
  }

  reject(ctx: TenantContext, intakeId: string, reason: string) {
    const e = this.get(ctx, intakeId);
    this.assertOpen(e);
    this.assertClean(reason);
    const at = this.clock();
    e.status = 'REJECTED';
    e.reviewState = 'REJECTED';
    e.proposal = 'REJECTED';
    e.reviewedAt = at;
    e.reviewedBy = ctx.userId;
    e.layers.corrections.push({ field: '(item)', from: null, to: 'REJECTED', by: ctx.userId, at, reason });
    this.releaseIdentity(e.intakeId);
  }

  saveDraft(ctx: TenantContext, intakeId: string) {
    const e = this.get(ctx, intakeId);
    this.assertOpen(e);
    e.savedAsDraft = true;
  }

  /**
   * After acceptance (or commit/rejection/duplicate) an item is closed: a later change to the booking is a new intake
   * item with intent AMEND/CANCEL against it (`23` §10.1), with its own audit history — never an in-place edit.
   */
  private assertOpen(e: IntakeEnvelope) {
    if (
      e.proposal !== 'OPEN' ||
      e.status === 'COMMITTED' ||
      e.status === 'REJECTED' ||
      e.status === 'DUPLICATE'
    )
      throw new IntakeError(
        'not_allowed',
        `intake ${e.intakeId} is closed (${e.status}/${e.proposal}); submit an amendment instead`,
      );
  }

  /** Operator text never carries passport or card numbers into Travel OS (the value is not echoed). */
  private assertClean(text: string | undefined) {
    // Stricter than source sanitizing: operator input is also checked with line breaks collapsed (a split card).
    // Normalized first (Arabic-Indic digits), like every source text.
    const t = text ? normalizeText(text) : '';
    // (lines trimmed and joined in linear time — a /\s*\n\s*/ regex is quadratic on long whitespace runs)
    const collapsed = t
      .split('\n')
      .map((l) => l.trim())
      .join(' ');
    if (t && (sanitize(t).detections.length || sanitize(collapsed).detections.length))
      throw new IntakeError(
        'invalid_edit',
        'input contains a passport number, a payment-card number or a number that may be one; it is not stored',
      );
  }

  /**
   * EDIT: an operator correction (method OPERATOR). Recorded in the correction layer and as feedback for the
   * profile (versioned); the item is re-validated, re-checked for duplicates and re-classified.
   */
  edit(
    ctx: TenantContext,
    intakeId: string,
    fieldPath: string,
    value: string | number,
    reason?: string,
  ): IntakeEnvelope {
    const e = this.get(ctx, intakeId);
    this.assertOpen(e);
    this.assertClean(String(value));
    this.assertClean(reason);
    const config = this.config(ctx.tenantId);
    const at = this.clock();
    const O = <T>(v: T): Field<T> => ({ value: v, confidence: 1, method: 'OPERATOR' });
    const x = e.layers.extracted as { -readonly [K in keyof ExtractedBooking]: ExtractedBooking[K] };
    const legM = /^legs\[(\d+)\]\.(direction|date|time|flightTime|pickup|dropoff|flight)$/.exec(fieldPath);
    let before: unknown;
    const fail = (why: string): never => {
      throw new IntakeError('invalid_edit', `${fieldPath}: ${why}`);
    };
    if (legM) {
      const i = Number(legM[1]);
      const k = legM[2] as keyof LegCandidate;
      const legs = [...x.legs];
      if (i > legs.length) fail(`leg ${i} does not exist (next new leg is ${legs.length})`);
      if (i === legs.length) legs.push({});
      const leg = { ...legs[i] } as { -readonly [K in keyof LegCandidate]: LegCandidate[K] };
      before = leg[k]?.value ?? null;
      const s = String(value);
      if (k === 'direction') {
        if (!['ARRIVAL', 'DEPARTURE', 'POINT_TO_POINT'].includes(s))
          fail('direction must be ARRIVAL, DEPARTURE or POINT_TO_POINT');
        leg.direction = O(s as TransferDirection);
      } else if (k === 'date') {
        const r = parseDate(s, config.dateOrder);
        leg.date = r.ok ? O(r.date) : fail(`date ${r.reason}`);
      } else if (k === 'time') leg.time = O(parseTime(s) ?? fail('time must be HH:MM'));
      else if (k === 'flightTime') leg.flightTime = O(parseTime(s) ?? fail('time must be HH:MM'));
      else if (k === 'flight') leg.flight = O(parseFlight(s) ?? fail('not a flight number'));
      else if (k === 'pickup' || k === 'dropoff') leg[k] = O(classifyPlace(s, config));
      legs[i] = leg;
      x.legs = legs;
    } else {
      switch (fieldPath) {
        case 'leadName':
        case 'externalBookingId':
          before = x[fieldPath]?.value ?? null;
          x[fieldPath] = O(String(value));
          break;
        case 'adults':
        case 'children':
        case 'infants':
        case 'paxTotal': {
          const n = Number(value);
          if (!Number.isInteger(n) || n < 0) fail('must be a whole number');
          before = x[fieldPath]?.value ?? null;
          x[fieldPath] = O(n);
          break;
        }
        case 'hotel': {
          const old = x.hotel?.value;
          before = old ?? null;
          const hotel = O(classifyPlace(String(value), config, 'HOTEL'));
          x.hotel = hotel;
          // Leg ends that were derived from the hotel (method ROUTE) follow the corrected hotel and stay marked as
          // derived, so a later hotel correction follows them again.
          const derived: Field<Place> = { ...hotel, method: 'ROUTE' };
          x.legs = x.legs.map((l) => ({
            ...l,
            ...(l.dropoff?.method === 'ROUTE' && old && l.dropoff.value.text === old.text
              ? { dropoff: derived }
              : {}),
            ...(l.pickup?.method === 'ROUTE' && old && l.pickup.value.text === old.text
              ? { pickup: derived }
              : {}),
          }));
          break;
        }
        case 'price': {
          const p = parseMoney(String(value), config);
          if (!p.ok) fail(p.reason);
          if (p.ok) {
            before = x.price?.value ?? null;
            x.price = O({ amountMinor: p.amountMinor, currency: p.currency, original: p.original });
            delete x.priceIssue;
          }
          break;
        }
        case 'provider':
          if (!PROVIDERS.includes(String(value) as ProviderId))
            fail(`unknown provider (allowed: ${PROVIDERS.join(', ')})`);
          before = e.provider.value;
          e.provider = {
            value: String(value) as ProviderId,
            confidence: 1,
            signals: [`operator:${ctx.userId}`],
          };
          break;
        case 'service':
          if (!SERVICES.includes(String(value) as ServiceType))
            fail(`unknown service (allowed: ${SERVICES.join(', ')})`);
          before = e.service.value;
          e.service = {
            value: String(value) as ServiceType,
            confidence: 1,
            signals: [`operator:${ctx.userId}`],
          };
          break;
        case 'intent':
          if (!['NEW', 'AMEND', 'CANCEL'].includes(String(value)))
            fail('intent must be NEW, AMEND or CANCEL');
          before = x.intent.value;
          x.intent = O(String(value) as 'NEW' | 'AMEND' | 'CANCEL');
          break;
        default:
          fail('field cannot be edited');
      }
    }
    e.layers.corrections.push({
      field: fieldPath,
      from: before,
      to: value,
      by: ctx.userId,
      at,
      ...(reason ? { reason } : {}),
    });
    this.feedbackLog.push({
      tenantId: ctx.tenantId,
      intakeId,
      profile: e.provenance.profile,
      extractorVersion: e.provenance.extractorVersion,
      field: fieldPath,
      extracted: before,
      corrected: value,
      at,
    });
    this.evaluate(ctx, e);
    return e;
  }

  // ───────────────────────────── core ─────────────────────────────

  private async ingestText(
    ctx: TenantContext,
    input: {
      readonly channel: InputChannel;
      readonly original: string;
      /** Already sanitized (PDF pages are sanitized page by page). */
      readonly sanitized?: Sanitized;
      readonly rawHash: string;
      readonly rawSourceReference: string;
      /** the original stays available outside Travel OS (mailbox, WhatsApp chat) for a sensitive review */
      readonly externalSource: boolean;
      readonly idempotencyKey: string;
      readonly receivedAt: string;
      readonly sender?: string;
      /** Original sender named inside a forwarded e-mail (unauthenticated text; weaker evidence). */
      readonly forwardedFrom?: string;
      readonly provenance: Partial<IntakeProvenance>;
      readonly locate?: ExtractContext['locate'];
    },
  ): Promise<IntakeEnvelope> {
    const red = input.sanitized ?? sanitize(normalizeText(input.original));
    // A possible card number with no external original: not persisted (it would be either kept or destroyed).
    if (red.ambiguousPresent && !input.externalSource)
      return this.rejected(
        ctx,
        input.channel,
        'SENSITIVE_NUMERIC_AMBIGUITY',
        input.rawHash,
        input.receivedAt,
        sensitiveReview(red.text),
      );
    return this.process(ctx, {
      channel: input.channel,
      storedText: red.text,
      detections: red.detections,
      rawSourceReference: input.rawSourceReference,
      passportPresent: red.passportPresent,
      cardPresent: red.cardPresent,
      ambiguousPresent: red.ambiguousPresent,
      rawHash: input.rawHash,
      artifactRef: `artifact:${input.rawHash.slice(0, 16)}`,
      receivedAt: input.receivedAt,
      idempotencyKey: input.idempotencyKey,
      authenticated: false,
      ...(input.sender ? { sender: input.sender } : {}),
      ...(input.forwardedFrom ? { forwardedFrom: input.forwardedFrom } : {}),
      provenance: input.provenance,
      ...(input.locate ? { locate: input.locate } : {}),
    });
  }

  private unsupported(
    channel: InputChannel,
    bytes: Uint8Array,
    now: string,
    detail: string,
    provenance: Partial<IntakeProvenance>,
    rawSourceReference: string,
  ): Core {
    const rawHash = sha256(bytes);
    return {
      channel,
      storedText: '',
      detections: [],
      rawSourceReference,
      passportPresent: false,
      cardPresent: false,
      rawHash,
      artifactRef: `artifact:${rawHash.slice(0, 16)}`,
      receivedAt: now,
      idempotencyKey: `file:${rawHash}`,
      authenticated: false,
      provenance,
      extraQuarantine: [{ reason: 'UNSUPPORTED_SOURCE_SHAPE', detail }],
      provider: { value: 'UNKNOWN', confidence: 0, signals: [] },
      service: { value: null, confidence: 0, signals: [] },
      extracted: {
        intent: { value: 'UNKNOWN', confidence: 0, method: 'PATTERN' },
        legs: [],
        passportPresent: false,
        roomNumberPresent: false,
        unparsed: [],
      },
    };
  }

  private rejected(
    ctx: TenantContext,
    channel: InputChannel,
    reason: RejectionReason,
    hash: string,
    now: string,
    review: readonly SensitiveReviewEntry[] = [],
  ): IntakeEnvelope {
    const e = this.newEnvelope(
      ctx,
      {
        channel,
        storedText: '',
        detections: [],
        rawSourceReference: 'none (not ingested)',
        passportPresent: false,
        cardPresent: false,
        rawHash: hash,
        artifactRef: 'none (not ingested)',
        receivedAt: now,
        idempotencyKey: `rejected:${hash}`,
        authenticated: false,
        provenance: {},
      },
      {
        intent: { value: 'UNKNOWN', confidence: 0, method: 'PATTERN' },
        legs: [],
        passportPresent: false,
        roomNumberPresent: false,
        unparsed: [],
      },
    );
    e.status = 'REJECTED';
    e.reviewState = 'REJECTED';
    e.rejection = reason;
    e.proposal = 'REJECTED';
    (e as { sensitiveReview: readonly SensitiveReviewEntry[] }).sensitiveReview = review;
    // Not ingested: only metadata is kept, and the item is not part of the tenant's work queue.
    this.rejectionLog.push({ tenantId: ctx.tenantId, channel, reason, hash, at: now });
    return e;
  }

  private newEnvelope(ctx: TenantContext, c: Core, extracted: ExtractedBooking): IntakeEnvelope {
    const provider = c.provider ?? { value: 'UNKNOWN' as ProviderId, confidence: 0, signals: [] };
    const profile = RECOGNITION_PROFILES.find((p) => p.id === provider.value);
    return {
      intakeId: randomUUID(),
      tenantId: ctx.tenantId,
      sourceId: provider.value,
      inputChannel: c.channel,
      externalReference: extracted.externalBookingId?.value ?? null,
      rawArtifactRef: c.artifactRef,
      rawHash: c.rawHash,
      provider,
      service: c.service ?? { value: null, confidence: 0, signals: [] },
      status: 'RECEIVED',
      reviewState: null,
      rejection: null,
      sensitiveReview: c.ambiguousPresent ? sensitiveReview(c.storedText) : [],
      confidence: { document: 0, calibrated: false },
      provenance: {
        channel: c.channel,
        artifactRef: c.artifactRef,
        rawHash: c.rawHash,
        receivedAt: c.receivedAt,
        submittedBy: ctx.userId,
        rawSourceReference: c.rawSourceReference,
        originalRetention: 'NOT_RETAINED',
        profile: { id: provider.value, version: profile?.version ?? 'none' },
        extractorVersion: c.channel === 'PARTNER_API' ? 'connector-structured' : EXTRACTOR_VERSION,
        normalizationVersion: NORMALIZATION_VERSION,
        ...c.provenance,
      },
      layers: {
        source: { sanitizedText: c.storedText, sensitiveDetections: c.detections },
        extracted,
        normalized: null,
        corrections: [],
        finalAccepted: null,
      },
      validation: { errors: [], warnings: [], missing: [] },
      quarantineReasons: [],
      duplicateSignals: [],
      draft: null,
      proposal: 'OPEN',
      savedAsDraft: false,
      createdAt: c.receivedAt,
      reviewedAt: null,
      reviewedBy: null,
      authenticated: c.authenticated,
      usedAi: false,
    };
  }

  private async process(ctx: TenantContext, c: Core): Promise<IntakeEnvelope> {
    const config = this.config(ctx.tenantId);
    const items = this.tenantItems(ctx.tenantId);
    // Idempotent replay: the same message / file / event again changes nothing.
    const seen = this.byIdempotency.get(`${ctx.tenantId}${SEP}${c.idempotencyKey}`);
    if (seen && items.get(seen)) return items.get(seen) as IntakeEnvelope;

    const statusWords = this.opts.statusWords?.[ctx.tenantId] ?? {};
    let extracted =
      c.extracted ??
      extract(
        c.storedText,
        { artifactRef: c.artifactRef, config, statusWords, ...(c.locate ? { locate: c.locate } : {}) },
        c.passportPresent,
      );
    const provider =
      c.provider ??
      recognizeProvider({
        text: c.storedText,
        channel: c.channel,
        config,
        extracted,
        ...(c.sender ? { sender: c.sender } : {}),
        ...(c.forwardedFrom ? { forwardedFrom: c.forwardedFrom } : {}),
      });
    const service = c.service ?? recognizeService(c.storedText, extracted);
    let usedAi = false;
    if (!c.extracted && config.aiExtraction && this.opts.ai) {
      const r = await this.aiFill(c, extracted, config);
      extracted = r.extracted;
      usedAi = r.used;
    }
    const e = this.newEnvelope(ctx, { ...c, provider, service }, extracted);
    (e as { usedAi: boolean }).usedAi = usedAi;
    const fixed: QuarantineEntry[] = [
      ...(c.extraQuarantine ?? []),
      ...(c.cardPresent
        ? [
            {
              reason: 'PII_POLICY_VIOLATION' as const,
              detail:
                'payment card number found and redacted; ask the sender to use the payment link instead',
            },
          ]
        : []),
      ...(c.ambiguousPresent
        ? [
            {
              reason: 'SENSITIVE_REVIEW_REQUIRED' as const,
              detail:
                'a number that may be a payment card was withheld; check it in the original source (see sensitiveReview)',
            },
          ]
        : []),
    ];
    items.set(e.intakeId, e);
    this.byIdempotency.set(`${ctx.tenantId}${SEP}${c.idempotencyKey}`, e.intakeId);
    e.status = 'EXTRACTING';
    this.evaluate(ctx, e, fixed);
    return e;
  }

  /** Validation → duplicate/conflict → review policy → draft. Re-run after every operator edit. */
  private evaluate(
    ctx: TenantContext,
    e: IntakeEnvelope,
    // Reasons that come from the source itself and survive re-evaluation after edits.
    fixed: readonly QuarantineEntry[] = e.quarantineReasons.filter(isSticky),
  ) {
    const config = this.config(ctx.tenantId);
    const statusWords = this.opts.statusWords?.[ctx.tenantId] ?? {};
    const unsupported = fixed.some((q) => q.reason === 'UNSUPPORTED_SOURCE_SHAPE');
    const v = validate(
      e.layers.extracted,
      e.provider,
      e.service,
      config,
      e.provenance.receivedAt,
      statusWords,
    );
    const reasons: QuarantineEntry[] = [...fixed, ...(unsupported ? [] : v.errors)];
    e.layers.normalized = v.normalized;
    e.validation = { errors: v.errors, warnings: v.warnings, missing: v.missing };
    (e as { sourceId: ProviderId }).sourceId = e.provider.value;
    (e as { externalReference: string | null }).externalReference = v.normalized.externalBookingId;

    // Duplicate / conflict: identity is (tenant, source, external booking id); otherwise signals only.
    const signals: DuplicateSignal[] = [];
    let exactDuplicateOf: string | null = null;
    const n = v.normalized;
    const contentKey = JSON.stringify([
      n.intent,
      n.legs.map((l) => [l.direction, l.localDate, l.localTime]),
      n.adults,
      n.children,
      n.infants,
      n.paxTotal,
      n.price && [n.price.amountMinor, n.price.currency],
    ]);
    // An unidentified source (UNKNOWN, B2B_PARTNER_UNKNOWN) has no identity: references of different senders collide.
    const identified = n.provider !== 'UNKNOWN' && n.provider !== 'B2B_PARTNER_UNKNOWN';
    const idKey =
      !unsupported && n.externalBookingId && identified
        ? // references compare case- and space-insensitively ("SYN-I-1" = "syn-i-1 ")
          [ctx.tenantId, n.provider, n.externalBookingId.trim().replace(/\s+/g, ' ').toUpperCase()].join(SEP)
        : null;
    let identityOtherId: string | null = null;
    // After an edit of the reference or provider, the item no longer owns its old identity.
    for (const [k, id] of this.byIdentity) if (id === e.intakeId && k !== idKey) this.byIdentity.delete(k);
    if (idKey) {
      const otherId = this.byIdentity.get(idKey);
      let other = otherId && otherId !== e.intakeId ? this.tenantItems(ctx.tenantId).get(otherId) : undefined;
      if (other && other.status === 'REJECTED') {
        this.byIdentity.delete(idKey); // a rejected item never blocks or hides a later one
        other = undefined;
      }
      if (other) {
        identityOtherId = other.intakeId;
        const otherKey = (other as IntakeEnvelope & { contentKey?: string }).contentKey;
        if (otherKey === contentKey) {
          exactDuplicateOf = other.intakeId;
          signals.push({
            kind: 'EXACT_DUPLICATE',
            otherIntakeId: other.intakeId,
            signals: ['same_identity', 'same_content'],
          });
        } else if (n.intent === 'NEW') {
          signals.push({
            kind: 'CHANGED_REIMPORT',
            otherIntakeId: other.intakeId,
            signals: ['same_identity', 'different_content'],
          });
          reasons.push({
            reason: 'CHANGED_REIMPORT',
            field: CROSS_ITEM,
            detail: `booking ${n.externalBookingId} from ${n.provider} already received with different content`,
          });
        }
      } else this.byIdentity.set(idKey, e.intakeId);
    }
    // Signals run for every item — with or without a reference — so detection never depends on arrival order or
    // on how a reference was written; only the pair already decided by identity is skipped.
    if (!unsupported && !exactDuplicateOf) {
      const mine = signalProfile(n);
      for (const other of this.tenantItems(ctx.tenantId).values()) {
        if (
          other.intakeId === e.intakeId ||
          other.intakeId === identityOtherId ||
          !other.layers.normalized ||
          other.status === 'REJECTED' ||
          other.status === 'DUPLICATE'
        )
          continue;
        const verdict = compareSignals(mine, signalProfile(other.layers.normalized));
        if (!verdict) continue;
        // Same date + route + amount is an ordinary busy airport day: a possible duplicate also needs the same person
        // (name, phone or e-mail). Round-trip candidates already require it.
        if (
          verdict.kind === 'possible_duplicate' &&
          !verdict.signals.some((x) => x === 'same_name' || x === 'same_phone' || x === 'same_email')
        )
          continue;
        if (verdict.kind === 'possible_duplicate') {
          signals.push({
            kind: 'POTENTIAL_DUPLICATE',
            otherIntakeId: other.intakeId,
            signals: verdict.signals,
          });
          reasons.push({
            reason: 'POTENTIAL_DUPLICATE',
            field: CROSS_ITEM,
            detail: `${verdict.signals.join(', ')} with ${other.intakeId}`,
          });
        } else {
          signals.push({
            kind: 'POTENTIAL_ROUND_TRIP',
            otherIntakeId: other.intakeId,
            signals: verdict.signals,
          });
          reasons.push({
            reason: 'POTENTIAL_ROUND_TRIP',
            field: CROSS_ITEM,
            detail: `${verdict.signals.join(', ')} with ${other.intakeId}`,
          });
        }
      }
    }
    (e as IntakeEnvelope & { contentKey?: string }).contentKey = contentKey;
    e.duplicateSignals = signals;

    // Confidence: document = lowest of provider, service and the critical fields (uncalibrated, OQ-AI-2).
    const doc = Math.min(e.provider.confidence, e.service.confidence, v.criticalConfidence);
    e.confidence = { document: Number(doc.toFixed(2)), calibrated: false };
    if (!unsupported && doc < config.review.minDocumentConfidence)
      reasons.push({
        reason: 'EXTRACTION_LOW_CONFIDENCE',
        detail: `document confidence ${doc.toFixed(2)} < ${config.review.minDocumentConfidence}`,
      });
    e.quarantineReasons = dedupeReasons(reasons);

    // Review policy (23 §10 single definition; owner: Travel Hub prefers human confirmation).
    if (exactDuplicateOf) {
      e.status = 'DUPLICATE';
      e.reviewState = null;
    } else if (e.quarantineReasons.length && e.quarantineReasons.every(isAcknowledgeable)) {
      // CONFLICT only when conflicts are the sole blockers; any other reason keeps the item QUARANTINED.
      e.status = 'NEEDS_REVIEW';
      e.reviewState = 'CONFLICT';
    } else if (e.quarantineReasons.length) {
      e.status = 'NEEDS_REVIEW';
      e.reviewState = 'QUARANTINED';
    } else {
      const fields = allFieldConfidences(e.layers.extracted);
      const auto =
        n.intent === 'NEW' &&
        e.authenticated &&
        e.inputChannel === 'PARTNER_API' &&
        config.review.autoReadyEnabled &&
        !e.usedAi &&
        v.warnings.length === 0 &&
        signals.length === 0 &&
        fields.every((f) => f >= config.review.minFieldConfidence);
      e.status = auto ? 'PROPOSED' : 'NEEDS_REVIEW';
      e.reviewState = auto ? 'AUTO_READY' : 'READY_FOR_REVIEW';
    }
    e.draft = unsupported
      ? null
      : buildDraft(
          e.layers.extracted,
          n,
          e.provenance,
          idempotencyKeyOf(e),
          v.missing,
          v.warnings,
          e.authenticated,
        );
  }

  private releaseIdentity(intakeId: string) {
    for (const [k, id] of this.byIdentity) if (id === intakeId) this.byIdentity.delete(k);
  }

  private async aiFill(
    c: Core,
    x: ExtractedBooking,
    config: TenantIntakeConfig,
  ): Promise<{ extracted: ExtractedBooking; used: boolean }> {
    const ai = this.opts.ai;
    if (!ai) return { extracted: x, used: false };
    const missing: string[] = [];
    if (!x.leadName) missing.push('leadName');
    if (!x.hotel) missing.push('hotel');
    if (!x.adults && !x.paxTotal) missing.push('adults');
    x.legs.forEach((l, i) =>
      (['date', 'time', 'flight', 'pickup', 'dropoff'] as const).forEach(
        (k) => !l[k] && missing.push(`legs[${i}].${k}`),
      ),
    );
    if (!missing.length) return { extracted: x, used: false };
    const candidates = await ai.extract(c.storedText, missing);
    const out = { ...x, legs: x.legs.map((l) => ({ ...l })) } as {
      -readonly [K in keyof ExtractedBooking]: ExtractedBooking[K];
    };
    const notes: string[] = [];
    let used = false;
    for (const cand of candidates) {
      const span = c.storedText.slice(cand.start, cand.end);
      const supported =
        cand.start >= 0 &&
        cand.end <= c.storedText.length &&
        cand.end > cand.start &&
        wholeToken(span, String(cand.value));
      if (!supported) {
        notes.push(`!ai_candidate_rejected:${cand.field}`);
        continue;
      }
      const f = <T>(value: T): Field<T> => ({
        value,
        confidence: Math.min(cand.confidence, 0.7),
        method: 'AI',
        evidence: { artifactRef: c.artifactRef, start: cand.start, end: cand.end, text: span },
      });
      const i = cand.legIndex ?? 0;
      const leg = out.legs[i] as { -readonly [K in keyof LegCandidate]: LegCandidate[K] } | undefined;
      if (cand.field === 'leadName' && !out.leadName) out.leadName = f(String(cand.value));
      else if (cand.field === 'hotel' && !out.hotel)
        out.hotel = f(classifyPlace(String(cand.value), config, 'HOTEL'));
      else if (
        (cand.field === 'adults' || cand.field === 'children') &&
        Number.isInteger(cand.value) &&
        !out[cand.field]
      )
        out[cand.field] = f(Number(cand.value));
      else if (leg && cand.field === 'date' && !leg.date) {
        const r = parseDate(String(cand.value), config.dateOrder);
        if (r.ok) leg.date = f(r.date);
        else notes.push(`!ai_candidate_rejected:date`);
      } else if (leg && cand.field === 'time' && !leg.time) {
        const t = parseTime(String(cand.value));
        if (t) leg.time = f(t);
        else notes.push(`!ai_candidate_rejected:time`);
      } else if (leg && cand.field === 'flight' && !leg.flight) {
        const fl = parseFlight(String(cand.value));
        if (fl) leg.flight = f(fl);
        else notes.push(`!ai_candidate_rejected:flight`);
      } else if (leg && (cand.field === 'pickup' || cand.field === 'dropoff') && !leg[cand.field])
        leg[cand.field] = f(classifyPlace(String(cand.value), config));
      else continue;
      used = true;
    }
    out.unparsed = [...x.unparsed, ...notes];
    return { extracted: out, used };
  }

  private async submitRows(
    ctx: TenantContext,
    input: {
      readonly fileName: string;
      readonly kind: 'CSV' | 'XLSX';
      readonly rows: string[][];
      readonly rawHash: string;
    },
  ): Promise<{ items: IntakeEnvelope[]; summary: BulkSummary }> {
    const now = this.clock();
    const [header, ...data] = input.rows;
    if (!header || !data.length) {
      const e = await this.process(
        ctx,
        this.unsupported(
          input.kind,
          new TextEncoder().encode(input.fileName + input.rawHash),
          now,
          'no header or no data rows',
          { file: { name: input.fileName, contentType: input.kind } },
          `upload:${input.fileName} (original not retained)`,
        ),
      );
      return { items: [e], summary: summarize([e], 0) };
    }
    const config = this.config(ctx.tenantId);
    const statusWords = this.opts.statusWords?.[ctx.tenantId] ?? {};
    // One "Label: value" text per row → the same extractor as every other channel.
    const rows = data.map((r, i) => {
      const text = header
        .map((h, j) => `${h.trim()}: ${(r[j] ?? '').trim()}`)
        .filter((l) => !/:\s*$/.test(l))
        .join('\n');
      const red = sanitize(normalizeText(text));
      const rowNo = i + 2;
      const x = extract(
        red.text,
        {
          artifactRef: `artifact:${input.rawHash.slice(0, 16)}`,
          config,
          statusWords,
          locate: () => ({ row: rowNo }),
        },
        red.passportPresent,
      );
      return { rowNo, red, x };
    });
    // Rows with the same provider label and reference are legs of one booking (round trip = one booking).
    const groups = new Map<string, typeof rows>();
    rows.forEach((r) => {
      const ref = r.x.externalBookingId?.value;
      const k = ref ? `ref:${r.x.providerLabel?.value ?? ''}${SEP}${ref}` : `row:${r.rowNo}`;
      groups.set(k, [...(groups.get(k) ?? []), r]);
    });
    const items: IntakeEnvelope[] = [];
    let duplicateRows = 0;
    for (const group of groups.values()) {
      // A possible card number in an upload (the file is not retained): the booking is not persisted; the rows and
      // columns to correct are reported without the digits.
      if (group.some((r) => r.red.ambiguousPresent)) {
        items.push(
          this.rejected(
            ctx,
            input.kind,
            'SENSITIVE_NUMERIC_AMBIGUITY',
            input.rawHash,
            now,
            group.flatMap((r) => sensitiveReview(r.red.text).map((x) => ({ ...x, row: r.rowNo }))),
          ),
        );
        continue;
      }
      // Sanitized texts of the group's rows, joined; evidence offsets are shifted into the joined text.
      let storedText = '';
      const shifted = group.map((r) => {
        const base = storedText.length + (storedText ? 2 : 0);
        storedText += (storedText ? '\n\n' : '') + r.red.text;
        return { ...r, x: shiftEvidence(r.x, base) };
      });
      const [first, ...rest] = shifted;
      if (!first) continue;
      const legs: LegCandidate[] = [...first.x.legs];
      const conflicts: QuarantineEntry[] = [];
      const warnings: string[] = [...first.x.unparsed];
      const legKey = (l: LegCandidate) =>
        JSON.stringify([
          l.date?.value,
          l.time?.value,
          l.flight?.value,
          l.pickup?.value.text,
          l.dropoff?.value.text,
        ]);
      for (const r of rest) {
        warnings.push(...r.x.unparsed);
        for (const leg of r.x.legs) {
          const same = legs.find((l) =>
            leg.direction?.value ? l.direction?.value === leg.direction.value : legKey(l) === legKey(leg),
          );
          if (!same) legs.push(leg);
          else if (legKey(same) === legKey(leg)) duplicateRows++;
          else
            conflicts.push({
              reason: 'IDENTITY_CONFLICT',
              detail: `rows ${first.rowNo} and ${r.rowNo}: same reference and direction, different content`,
            });
        }
        // Booking-level facts must agree across the rows of one booking; a difference is never resolved by choice.
        const differs = (
          ['leadName', 'adults', 'children', 'infants', 'paxTotal', 'statusRaw'] as const
        ).filter(
          (k) => first.x[k] && r.x[k] && JSON.stringify(first.x[k]?.value) !== JSON.stringify(r.x[k]?.value),
        );
        if (first.x.hotel && r.x.hotel && first.x.hotel.value.text !== r.x.hotel.value.text)
          differs.push('hotel' as never);
        if (first.x.price && r.x.price && first.x.price.value.currency !== r.x.price.value.currency)
          differs.push('currency' as never);
        if (differs.length)
          conflicts.push({
            reason: 'IDENTITY_CONFLICT',
            detail: `rows ${first.rowNo} and ${r.rowNo}: same reference, different ${differs.join(', ')}`,
          });
      }
      // Several priced rows: per-leg or per-booking price is not known → the price is left open, never summed or picked.
      const priced = shifted.filter((r) => r.x.price);
      const priceIssue = shifted.find((r) => r.x.priceIssue)?.x.priceIssue;
      const { price: _firstPrice, priceIssue: _firstIssue, ...firstBase } = first.x;
      void _firstPrice;
      void _firstIssue;
      // Booking-level facts: taken from the first row that states them (differences were raised above).
      const fill = <K extends keyof ExtractedBooking>(k: K) =>
        shifted.find((r) => r.x[k] !== undefined)?.x[k];
      const base = { ...firstBase } as { -readonly [K in keyof ExtractedBooking]: ExtractedBooking[K] };
      for (const k of [
        'externalBookingId',
        'statusRaw',
        'leadName',
        'phone',
        'email',
        'adults',
        'children',
        'infants',
        'paxTotal',
        'hotel',
        'productHint',
        'vehicle',
        'notes',
        'providerLabel',
        'roundTripMarker',
        'stay',
      ] as const) {
        const v = fill(k);
        if (v !== undefined) (base as Record<string, unknown>)[k] = v;
      }
      const extracted: ExtractedBooking = {
        ...base,
        ...(priced.length === 1 && priced[0]?.x.price ? { price: priced[0].x.price } : {}),
        ...(priceIssue ? { priceIssue } : {}),
        legs,
        passportPresent: group.some((r) => r.red.passportPresent),
        unparsed: [...new Set(warnings)].concat(priced.length > 1 ? ['!multi_row_price_unconfirmed'] : []),
      };
      const provider = recognizeProvider({
        text: `${storedText}\n${input.fileName}`,
        channel: input.kind,
        config,
        extracted,
      });
      const rowNos = group.map((r) => r.rowNo);
      const detections: Sanitized['detections'][number][] = [];
      shifted.forEach((r, i) => {
        const base0 = shifted.slice(0, i).reduce((n, q) => n + q.red.text.length + 2, 0);
        for (const d of r.red.detections)
          detections.push(
            d.start !== undefined && d.end !== undefined
              ? { ...d, start: d.start + base0, end: d.end + base0 }
              : d,
          );
      });
      items.push(
        await this.process(ctx, {
          channel: input.kind,
          storedText,
          detections,
          rawSourceReference: `upload:${input.fileName} (original not retained)`,
          passportPresent: extracted.passportPresent,
          cardPresent: group.some((r) => r.red.cardPresent),
          rawHash: input.rawHash,
          artifactRef: `artifact:${input.rawHash.slice(0, 16)}`,
          receivedAt: now,
          idempotencyKey: `file:${input.rawHash}:rows=${rowNos.join(',')}`,
          authenticated: false,
          provenance: { file: { name: input.fileName, contentType: input.kind, rows: rowNos } },
          extracted,
          provider,
          service: recognizeService(storedText, extracted),
          extraQuarantine: conflicts,
        }),
      );
    }
    return { items, summary: summarize(items, data.length, duplicateRows) };
  }
}

function signalProfile(n: NonNullable<IntakeEnvelope['layers']['normalized']>): SignalProfile {
  return {
    leadGuest: n.leadName,
    phone: (n.phone ?? '').replace(/\D/g, ''),
    email: n.email ?? '',
    legs: n.legs
      .filter((l) => l.localDate)
      .map((l) => ({
        localDate: l.localDate ?? '',
        routeFrom: l.pickup?.code ?? l.pickup?.text.toLowerCase() ?? null,
        routeTo: l.dropoff?.code ?? l.dropoff?.text.toLowerCase() ?? null,
        amountMinor: n.price?.amountMinor ?? null,
        currency: n.price?.currency ?? null,
      })),
  };
}

function allFieldConfidences(x: ExtractedBooking): number[] {
  const out: number[] = [];
  const add = (f: Field<unknown> | undefined) => f && out.push(f.confidence);
  [x.externalBookingId, x.leadName, x.adults, x.children, x.infants, x.paxTotal, x.hotel, x.price].forEach(
    add,
  );
  for (const l of x.legs) [l.direction, l.date, l.time, l.pickup, l.dropoff, l.flight].forEach(add);
  return out;
}

function dedupeReasons(rs: readonly QuarantineEntry[]): QuarantineEntry[] {
  const seen = new Set<string>();
  return rs.filter((r) => {
    const k = `${r.reason}|${r.field ?? ''}|${r.detail}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function idempotencyKeyOf(e: IntakeEnvelope): string {
  const p = e.provenance;
  if (p.connector) return `provider:${p.connector.partnerId}:${p.connector.eventId}`;
  if (p.email) return `email:${p.email.messageId}:${e.rawHash}`;
  if (p.whatsapp) return `whatsapp:${p.whatsapp.messageIds.join(',')}`;
  return `${p.file ? 'file' : e.inputChannel.toLowerCase()}:${e.rawHash}`;
}

export function summarize(items: readonly IntakeEnvelope[], rows: number, duplicateRows = 0): BulkSummary {
  const count = (f: (e: IntakeEnvelope) => boolean) => items.filter(f).length;
  return {
    rows,
    total: items.length,
    valid: count(
      (e) =>
        e.validation.errors.length === 0 &&
        e.rejection === null &&
        !e.quarantineReasons.some((q) => q.reason === 'UNSUPPORTED_SOURCE_SHAPE'),
    ),
    ready: count((e) => e.reviewState === 'READY_FOR_REVIEW' || e.reviewState === 'AUTO_READY'),
    duplicate: count((e) => e.status === 'DUPLICATE') + duplicateRows,
    conflict: count((e) => e.reviewState === 'CONFLICT'),
    quarantined: count((e) => e.reviewState === 'QUARANTINED'),
    rejected: count((e) => e.reviewState === 'REJECTED'),
  };
}

const PROVIDERS: readonly ProviderId[] = [
  'INTUI',
  'ONWAYTRANSFERS',
  'FINDTRANSFERS',
  'WORLD_TRANSFER',
  'TRAVEL_HUB_DIRECT',
  'TRIPPER',
  'B2B_PARTNER',
  'B2B_PARTNER_UNKNOWN',
  'MANUAL',
  'UNKNOWN',
];
const SERVICES: readonly ServiceType[] = [
  'TRANSFER',
  'TOUR',
  'ACTIVITY',
  'HOTEL',
  'PACKAGE',
  'GUIDE',
  'AIRPORT_ASSISTANCE',
  'OTHER',
];

/** The candidate value must occur in its span as a whole token ("1" is not supported by "10", "Ali" not by "Alice"). */
function wholeToken(span: string, value: string): boolean {
  const v = value.trim();
  if (!v) return false;
  const esc = v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![\\p{L}\\p{N}])${esc}(?![\\p{L}\\p{N}])`, 'iu').test(span);
}

/** Header lines of forwarded messages (Outlook/Gmail/Apple) are removed: they are not booking facts. */
function stripForwardHeaders(text: string): string {
  const lines = text.split('\n');
  const out: string[] = [];
  let inHeader = false;
  for (const l of lines) {
    if (/-{2,}\s*(Forwarded message|Original Message)\s*-{2,}|^Begin forwarded message:/i.test(l)) {
      inHeader = true;
      continue;
    }
    if (inHeader) {
      if (!l.trim()) {
        inHeader = false;
        continue;
      }
      if (/^\s*(From|To|Cc|Bcc|Sent|Date|Subject|Reply-To)\s*:/i.test(l)) continue;
      inHeader = false;
    }
    out.push(l);
  }
  return out.join('\n');
}

function shiftEvidence(x: ExtractedBooking, base: number): ExtractedBooking {
  if (!base) return x;
  const sh = <T>(f: Field<T> | undefined): Field<T> | undefined =>
    f?.evidence
      ? { ...f, evidence: { ...f.evidence, start: f.evidence.start + base, end: f.evidence.end + base } }
      : f;
  const out: Record<string, unknown> = { ...x };
  for (const k of [
    'externalBookingId',
    'statusRaw',
    'intent',
    'leadName',
    'phone',
    'email',
    'adults',
    'children',
    'infants',
    'paxTotal',
    'hotel',
    'roundTripMarker',
    'price',
    'productHint',
    'vehicle',
    'notes',
    'providerLabel',
  ] as const)
    if (x[k]) out[k] = sh(x[k] as Field<unknown>);
  out['legs'] = x.legs.map((l) =>
    Object.fromEntries(Object.entries(l).map(([k, f]) => [k, sh(f as Field<unknown>)])),
  );
  if (x.priceIssue)
    out['priceIssue'] = {
      ...x.priceIssue,
      evidence: {
        ...x.priceIssue.evidence,
        start: x.priceIssue.evidence.start + base,
        end: x.priceIssue.evidence.end + base,
      },
    };
  return out as unknown as ExtractedBooking;
}

function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o as Record<string, unknown>)) deepFreeze(v);
  }
  return o;
}
