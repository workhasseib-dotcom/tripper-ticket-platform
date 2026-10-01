# ProviderAdapter interface and connector contract (DRAFT v0)

```ts
// Outline only — becomes code in packages/contracts after approval.
interface ProviderAdapter {
  readonly provider: string;                 // e.g. "tripperticket"
  readonly adapterVersion: string;           // bump on any mapping change
  capabilities(): { pull: boolean; webhook: boolean; pushStatus: boolean; pushCancel: boolean; importFormats: string[] };
  verifyWebhook(headers: Record<string, string>, rawBody: Uint8Array, secret: SecretRef): VerifyResult; // signature + timestamp window
  parse(raw: RawInput): ProviderRecord[];                                   // pure
  externalId(record: ProviderRecord): { recordType: string; externalId: string; versionHint?: string };
  normalize(record: ProviderRecord, mapping: MappingConfig): { draft: CanonicalBookingDraft; warnings: string[] }; // pure, deterministic
  pull?(cursor: Cursor | null, creds: CredentialRef): Promise<{ records: RawInput[]; nextCursor: Cursor | null }>;
  push?(change: OutboundChange, creds: CredentialRef): Promise<PushResult>;
}
```

Rules: `parse` and `normalize` are pure and covered by fixture tests; I/O, retries, rate limits,
credentials and idempotency are handled by the Integration Hub, not by the adapter.

## Connector contract template (`connectors/<provider>.md`, filled during discovery)
1. Provider, official documentation link/version, agreement/terms reference
2. Capabilities (pull / webhook / push status / push cancel / import formats)
3. Authentication method; credential owner; rotation
4. Rate limits; quotas; retry semantics
5. Webhook signature algorithm; timestamp tolerance; event types; secret rotation (dual-secret overlap window)
6. Identifier stability; amendment model; cancellation model
7. Field list with types, time-zone semantics, and **field ownership** proposal
8. Sandbox/test availability; anonymized sample payloads
9. Personal data received/sent; processing basis; retention
10. Open questions and approval (owner)
