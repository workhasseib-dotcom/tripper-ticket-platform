import type { InputChannel, ProviderId } from './types.js';

/**
 * Recognition profiles help extraction; they are NOT domain models (no `intui_booking`). A profile holds only what
 * is verified: the partner's public brand names. Layout, field names, reference formats and status vocabularies
 * are added only from captured documents or real (approved) samples — `layout: 'NONE_DOCUMENTED'` until then.
 * Profiles are versioned; operator corrections are collected as feedback and never change a profile automatically.
 */
export interface RecognitionProfile {
  readonly id: ProviderId;
  readonly version: string;
  /** Public brand names (word-boundary, case-insensitive). */
  readonly names: readonly string[];
  readonly layout: 'NONE_DOCUMENTED' | 'DOCUMENTED';
  /** Provider status vocabulary → intent/status, only from documentation or approved samples. */
  readonly statusCrosswalk: Readonly<Record<string, 'NEW' | 'CONFIRMED' | 'AMEND' | 'CANCEL'>>;
}

export const RECOGNITION_PROFILES: readonly RecognitionProfile[] = [
  { id: 'INTUI', version: 'uoi1-v1', names: ['intui'], layout: 'NONE_DOCUMENTED', statusCrosswalk: {} },
  {
    id: 'ONWAYTRANSFERS',
    version: 'uoi1-v1',
    names: ['onwaytransfers', 'onway transfers', 'onway'],
    layout: 'NONE_DOCUMENTED',
    statusCrosswalk: {},
  },
  {
    id: 'FINDTRANSFERS',
    version: 'uoi1-v1',
    names: ['findtransfers', 'find transfers'],
    layout: 'NONE_DOCUMENTED',
    statusCrosswalk: {},
  },
  {
    id: 'WORLD_TRANSFER',
    version: 'uoi1-v1',
    names: ['world transfer', 'world-transfer.com'],
    layout: 'NONE_DOCUMENTED',
    statusCrosswalk: {},
  },
  {
    id: 'TRIPPER',
    version: 'uoi1-v1',
    names: ['tripperticket', 'tripper ticket', 'tripper'],
    layout: 'NONE_DOCUMENTED',
    statusCrosswalk: {},
  },
];

export interface CatalogPlace {
  readonly kind: 'AIRPORT' | 'PLACE';
  readonly code?: string;
  /** Lower-case names matched on word boundaries (English and Arabic). */
  readonly names: readonly string[];
  readonly zone: string;
}

/**
 * Public geography: Egyptian airports (IATA) and resort cities, all in Africa/Cairo. A place not in the tenant's
 * catalogue has no zone → UNKNOWN_TIMEZONE (never assumed).
 */
export const EGYPT_PLACES: readonly CatalogPlace[] = [
  {
    kind: 'AIRPORT',
    code: 'HRG',
    names: ['hurghada airport', 'hurghada international airport', 'مطار الغردقة'],
    zone: 'Africa/Cairo',
  },
  {
    kind: 'AIRPORT',
    code: 'SSH',
    names: ['sharm el sheikh airport', 'sharm airport', 'مطار شرم الشيخ', 'مطار شرم'],
    zone: 'Africa/Cairo',
  },
  { kind: 'AIRPORT', code: 'RMF', names: ['marsa alam airport', 'مطار مرسى علم'], zone: 'Africa/Cairo' },
  {
    kind: 'AIRPORT',
    code: 'CAI',
    names: ['cairo airport', 'cairo international airport', 'مطار القاهرة'],
    zone: 'Africa/Cairo',
  },
  { kind: 'AIRPORT', code: 'LXR', names: ['luxor airport', 'مطار الأقصر'], zone: 'Africa/Cairo' },
  { kind: 'AIRPORT', code: 'ASW', names: ['aswan airport', 'مطار أسوان'], zone: 'Africa/Cairo' },
  { kind: 'AIRPORT', code: 'HBE', names: ['borg el arab airport', 'مطار برج العرب'], zone: 'Africa/Cairo' },
  { kind: 'PLACE', names: ['hurghada', 'الغردقة'], zone: 'Africa/Cairo' },
  { kind: 'PLACE', names: ['el gouna', 'gouna', 'الجونة'], zone: 'Africa/Cairo' },
  { kind: 'PLACE', names: ['makadi', 'makadi bay', 'مكادي'], zone: 'Africa/Cairo' },
  { kind: 'PLACE', names: ['sahl hasheesh', 'سهل حشيش'], zone: 'Africa/Cairo' },
  { kind: 'PLACE', names: ['soma bay', 'سوما باي'], zone: 'Africa/Cairo' },
  { kind: 'PLACE', names: ['safaga', 'سفاجا'], zone: 'Africa/Cairo' },
  { kind: 'PLACE', names: ['sharm el sheikh', 'sharm', 'شرم الشيخ', 'شرم'], zone: 'Africa/Cairo' },
  { kind: 'PLACE', names: ['dahab', 'دهب'], zone: 'Africa/Cairo' },
  { kind: 'PLACE', names: ['marsa alam', 'مرسى علم'], zone: 'Africa/Cairo' },
  { kind: 'PLACE', names: ['cairo', 'giza', 'القاهرة', 'الجيزة'], zone: 'Africa/Cairo' },
  { kind: 'PLACE', names: ['luxor', 'الأقصر'], zone: 'Africa/Cairo' },
  { kind: 'PLACE', names: ['aswan', 'أسوان'], zone: 'Africa/Cairo' },
];

/** Per-tenant intake configuration. Travel Hub and Tripper each have their own; they share code only. */
export interface TenantIntakeConfig {
  readonly tenantId: string;
  /** Approved mailboxes and folders; anything else is not ingested. */
  readonly mailboxes: readonly { readonly address: string; readonly folders: readonly string[] }[];
  /** Approved senders: an exact address or `@domain`; an optional provider the sender stands for. */
  readonly approvedSenders: readonly { readonly match: string; readonly provider?: ProviderId }[];
  /** WhatsApp business number references of this tenant (never another tenant's). */
  readonly whatsappNumbers: readonly string[];
  /**
   * OD-32: WhatsApp messages count as an external source (a possible card number is withheld and the item quarantined
   * for review against the message) only when the tenant's WhatsApp setup keeps them retrievable for a configured
   * retention period. Absent → the copy/paste rule applies (not persisted).
   */
  readonly whatsappSourceRetention?: { readonly retrievable: boolean; readonly retentionDays: number };
  /** Owner-confirmed provider for a channel when nothing else identifies one (e.g. WhatsApp → direct). */
  readonly channelDefaults: Partial<Record<InputChannel, ProviderId>>;
  readonly b2bPartners: readonly { readonly name: string; readonly domains: readonly string[] }[];
  /** Connector partner id (P14-J) → provider. */
  readonly partnerProviders: Readonly<Record<string, ProviderId>>;
  readonly places: readonly CatalogPlace[];
  /** Owner-confirmed currency symbols/words; nothing else is mapped (`$` is never assumed). */
  readonly currencySymbols: Readonly<Record<string, string>>;
  /** Owner-confirmed day/month order for numeric dates; without it, 03/11 is ambiguous. */
  readonly dateOrder?: 'DMY' | 'MDY';
  readonly review: {
    /** 23 §10 condition 4: whether the tenant enables auto-commit for authenticated structured sources at all. */
    readonly autoReadyEnabled: boolean;
    readonly minFieldConfidence: number;
    readonly minDocumentConfidence: number;
  };
  readonly maxPax: number;
  /** AI extraction needs an approved processor (OD-24 processor register) and the owner's switch. */
  readonly aiExtraction: boolean;
  /** OCR / vision for scans and images: same approval as AI. */
  readonly ocr: boolean;
}
