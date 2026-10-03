# Credential binding and scope (P14-J J.4)

Replaces the earlier blanket rule "no two connections may share one credential" (owner, 2026-10-02).

## Binding

| Field | Meaning |
|---|---|
| `credential_id` | stable id of the binding (not the secret) |
| `tenant_id` | the one tenant it belongs to (Travel Hub and Tripper never share a credential) |
| `partner_id` | the one partner it is valid for |
| `environment` | `SANDBOX` or `PRODUCTION` — never mixed; a connection's environment must equal its credential's |
| `account_scope` | the partner-side account (e.g. carrier account id) — not a secret |
| `allowed_capabilities` | capabilities the credential may be used for; every operation a connection is authorized for must be covered |
| `secret_reference` | reference resolved by the secrets manager; the value never appears in Git, config, logs or the booking engine |
| `rotation_version` | increments on rotation (two active secrets during rotation ≤ 7 days) |
| `status` | `ACTIVE` · `ROTATING` · `SUSPENDED` · `REVOKED`; suspension/revocation stops inbound and outbound on every bound connection at once |
| `purpose` | `MIGRATION_READONLY` · `LIVE_SUPPLIER` · `RESELLER` · `MULTI_PURPOSE` (when the partner issues one credential for several uses) |
| `sharing` | present only when the partner allows one credential for several connections: `evidence` (register row) + `approved_by` |

## Rules (enforced in `IntegrationGateway.addConnection`, tested in `p14j-model.test.ts`)

1. Tenant, partner and environment of connection and credential must match; status must be ACTIVE/ROTATING.
2. Purpose must fit the profile (a `MIGRATION_READONLY` credential cannot back a live-supplier connection).
3. Scope must cover every capability needed by the connection's authorized operations.
4. **Prefer separate credentials** per purpose (MIGRATION_READONLY / LIVE_SUPPLIER / RESELLER) where the partner
   supports it. A read-only connection on a broader credential is allowed but audited
   (`warning:scope_broader_than_read_only`) — the gateway still blocks every mutation on it.
5. **Sharing** one credential between connections is allowed only if (a) the partner's documented behaviour allows
   it (`sharing.evidence`), (b) the scope is compatible (same tenant, partner, environment, account), and (c) the
   audit records it (`shared_with:…;evidence:…;approved_by:…`). Otherwise `addConnection` fails.
6. The same **secret reference** behind two bindings is sharing too (checked in `addCredential`): never across
   tenants, never across partners or environments, and within a tenant only when both bindings declare
   partner-allowed sharing; audited (`secret_shared_with:…`).
7. A binding id is never re-registered: a binding cannot be silently replaced under its connections (rotation and
   suspension go through status changes).
8. Sandbox credentials are requested first (G4); production credentials only after G5/G6 and the owner's approval
   (G7). Production credentials are never sent by e-mail or chat and never requested in an inquiry.
