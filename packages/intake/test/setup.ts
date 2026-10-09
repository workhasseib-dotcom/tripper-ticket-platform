// SYNTHETIC tenant configurations for tests. Owner-confirmable values (date order, channel defaults, status words)
// are test values here — the real ones are owner decisions (docs/intake/UOI-1-ARCHITECTURE.md §Owner decisions).
import { readFileSync } from 'node:fs';
import {
  EGYPT_PLACES,
  IntakeService,
  type IntakeServiceOptions,
  type TenantIntakeConfig,
} from '../src/index.js';

export const NOW = '2026-10-02T12:00:00.000Z';
export const TH = { tenantId: 'travel-hub', userId: 'op-th-1' };
export const TR = { tenantId: 'tripper', userId: 'op-tr-1' };

export const TRAVEL_HUB: TenantIntakeConfig = {
  tenantId: 'travel-hub',
  mailboxes: [{ address: 'bookings@travelhub-synthetic.test', folders: ['INBOX/Partner orders'] }],
  approvedSenders: [
    { match: '@intui.test', provider: 'INTUI' },
    { match: '@synthetic-agency.test', provider: 'B2B_PARTNER' },
    { match: 'ops@travelhub-synthetic.test' },
  ],
  whatsappNumbers: ['wa:travel-hub-synthetic'],
  channelDefaults: { WHATSAPP: 'TRAVEL_HUB_DIRECT' },
  b2bPartners: [{ name: 'Synthetic Travel Agency', domains: ['synthetic-agency.test'] }],
  partnerProviders: { intui: 'INTUI' },
  places: EGYPT_PLACES,
  currencySymbols: {},
  dateOrder: 'DMY',
  review: { autoReadyEnabled: false, minFieldConfidence: 0.8, minDocumentConfidence: 0.5 },
  maxPax: 60,
  aiExtraction: false,
  ocr: false,
};

export const TRIPPER: TenantIntakeConfig = {
  ...TRAVEL_HUB,
  tenantId: 'tripper',
  mailboxes: [{ address: 'orders@tripper-synthetic.test', folders: ['INBOX'] }],
  approvedSenders: [{ match: '@tripper-partner.test', provider: 'B2B_PARTNER' }],
  whatsappNumbers: ['wa:tripper-synthetic'],
  channelDefaults: {},
  b2bPartners: [],
};
// Tripper has no owner-confirmed day/month order (numeric dates such as 03/11/2026 stay ambiguous there).
export const TRIPPER_CONFIG: TenantIntakeConfig = Object.fromEntries(
  Object.entries(TRIPPER).filter(([k]) => k !== 'dateOrder'),
) as unknown as TenantIntakeConfig;

export const STATUS_WORDS = {
  'travel-hub': { new: 'NEW', confirmed: 'CONFIRMED', cancelled: 'CANCEL', amended: 'AMEND' },
} as const;

export const service = (extra: Partial<IntakeServiceOptions> = {}) =>
  new IntakeService({
    configs: [TRAVEL_HUB, TRIPPER_CONFIG],
    statusWords: STATUS_WORDS,
    clock: () => NOW,
    ...extra,
  });

export const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
export const paste = (svc: IntakeService, name: string, ctx = TH) =>
  svc.submitText(ctx, { channel: 'PASTE', text: fixture(name) });
