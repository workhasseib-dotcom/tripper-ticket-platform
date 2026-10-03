// P14-J corrections (owner review on base 1f8a568): capability vs policy, credential binding and scope,
// read-only = no business-state mutation, reconciliation strategy selection, production readiness.
// Synthetic only; nothing calls a partner.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import {
  CAPABILITIES,
  capabilityMap,
  evaluatePolicy,
  policyFromDocument,
  genericMarketplace,
  IntegrationGateway,
  INTUI_LIVE_SUPPLIER,
  INTUI_MIGRATION_READONLY,
  isMutation,
  mockIntuiHypothetical,
  mockOnway,
  OPERATIONS,
  selectReconciliation,
  type DistributionAdapter,
  type InboundAdapter,
  type OperationKind,
  type PartnerPolicy,
} from '../src/index.js';
import {
  GENERIC_LIVE_SUPPLIER,
  NOW,
  READ_SCOPE,
  conn,
  cred,
  intuiBody,
  intuiHeaders,
  lab,
} from './fixtures.js';

const ALL_OPS = Object.keys(OPERATIONS) as OperationKind[];
const op = (kind: OperationKind, key: string, extra: object = {}) => ({
  kind,
  externalBookingId: 'I-1001',
  payload: {},
  idempotencyKey: key,
  ...extra,
});

describe('J.2 capability model: tri-state, complete, no silent emulation', () => {
  it('every adapter advertises every capability as SUPPORTED / UNSUPPORTED / UNKNOWN', () => {
    for (const a of [mockIntuiHypothetical, mockOnway, genericMarketplace('g')]) {
      expect(Object.keys(a.capabilities).sort()).toEqual([...CAPABILITIES].sort());
      for (const v of Object.values(a.capabilities))
        expect(['SUPPORTED', 'UNSUPPORTED', 'UNKNOWN']).toContain(v);
    }
    expect(capabilityMap({ CONFIRM: 'SUPPORTED' }).DECLINE).toBe('UNKNOWN');
  });

  it('an UNSUPPORTED or UNKNOWN capability blocks the operation even when the owner authorized it', () => {
    const gw = new IntegrationGateway(
      {},
      { narrow: genericMarketplace('narrow', { CONFIRM: 'SUPPORTED', DECLINE: 'UNSUPPORTED' }) },
      () => [],
    );
    gw.addCredential(
      cred({ credentialId: 'cr', tenantId: 't', partnerId: 'narrow', secretReference: 'ref:x' }),
    );
    gw.addConnection(
      conn({
        tenantId: 't',
        partnerId: 'narrow',
        connectionId: 'c',
        credentialId: 'cr',
        profile: GENERIC_LIVE_SUPPLIER,
        authorizedOperations: ['accept', 'decline', 'rates'],
      }),
    );
    expect(gw.outbound('c', op('accept', 'a'), NOW)).toMatchObject({ ok: true });
    expect(gw.outbound('c', op('decline', 'd'), NOW)).toEqual({
      ok: false,
      reason: 'capability_unsupported',
      detail: 'DECLINE',
    });
    expect(gw.outbound('c', op('rates', 'r'), NOW)).toEqual({
      ok: false,
      reason: 'capability_unknown',
      detail: 'PRICE_PUSH',
    });
  });

  it('partner capability data: every partner role lists all capabilities; SUPPORTED/UNSUPPORTED cite registered evidence', () => {
    const doc = parse(
      readFileSync(
        new URL('../../../docs/integrations/partner-capabilities.v1.yaml', import.meta.url),
        'utf8',
      ),
    ) as {
      partners: {
        partner_id: string;
        role: string;
        capabilities: Record<string, { support: string; evidence?: string[] }>;
      }[];
    };
    const register = readFileSync(
      new URL('../../../docs/integrations/EVIDENCE-REGISTER.md', import.meta.url),
      'utf8',
    );
    const known = new Set([...register.matchAll(/^\| (EV-\d+) \|/gm)].map((m) => m[1]));
    const roles = new Set<string>();
    for (const p of doc.partners) {
      const id = `${p.partner_id}/${p.role}`;
      expect(roles.has(id), `duplicate ${id}`).toBe(false);
      roles.add(id);
      expect(Object.keys(p.capabilities).sort(), id).toEqual([...CAPABILITIES].sort());
      for (const [cap, c] of Object.entries(p.capabilities)) {
        expect(['SUPPORTED', 'UNSUPPORTED', 'UNKNOWN'], `${id} ${cap}`).toContain(c.support);
        if (c.support !== 'UNKNOWN') {
          expect(c.evidence?.length, `${id} ${cap} needs evidence`).toBeGreaterThan(0);
          for (const e of c.evidence ?? [])
            expect(known.has(e), `${id} ${cap} cites unknown ${e}`).toBe(true);
        }
      }
    }
    // the three Intui profiles do not inherit each other's capabilities: supplier and reseller are separate rows
    expect(roles.has('intui/SUPPLIER') && roles.has('intui/RESELLER')).toBe(true);
  });
});

describe('J.1/J.3 technical capability != commercial permission', () => {
  const policy = (permission: 'ALLOWED' | 'NOT_ALLOWED' | 'CONDITIONAL', version: string): PartnerPolicy => ({
    partnerId: 'intui',
    policyVersion: version,
    operationRules: [
      {
        ruleId: `decline-${version}`,
        operation: 'decline',
        permission,
        conditions: 'synthetic condition text',
        partnerId: 'intui',
        sourceDocument: 'synthetic agreement (test)',
        sourceClause: '§0.0',
        effectiveDate: '2026-01-01',
        verificationStatus: 'UNVERIFIED',
      },
    ],
  });
  const setup = () => {
    const gw = lab();
    gw.addCredential(
      cred({
        credentialId: 'cr-intui-a-2',
        tenantId: 'tenant-a',
        partnerId: 'intui',
        secretReference: 'ref:x',
      }),
    );
    return gw;
  };

  it('a capability the partner SUPPORTS can still be forbidden by policy, and the policy changes as data only', () => {
    const gw = setup();
    gw.addConnection(
      conn({
        tenantId: 'tenant-a',
        partnerId: 'intui',
        connectionId: 'c-intui-a-2',
        credentialId: 'cr-intui-a-2',
        profile: INTUI_LIVE_SUPPLIER,
        authorizedOperations: ['decline'],
      }),
    );
    expect(mockIntuiHypothetical.capabilities.DECLINE).toBe('SUPPORTED');
    gw.setPolicy(policy('NOT_ALLOWED', 'v1'));
    expect(gw.outbound('c-intui-a-2', op('decline', 'd1'), NOW)).toEqual({
      ok: false,
      reason: 'policy_not_allowed',
      detail: 'decline-v1',
    });
    gw.setPolicy(policy('CONDITIONAL', 'v2')); // agreement changed: new policy version, no code change
    expect(gw.outbound('c-intui-a-2', op('decline', 'd2'), NOW)).toMatchObject({
      reason: 'policy_conditions_not_attested',
    });
    expect(
      gw.outbound('c-intui-a-2', op('decline', 'd3', { attestedRuleIds: ['decline-v2'] }), NOW),
    ).toMatchObject({ ok: true });
    expect(gw.audit.at(-1)?.result).toBe('recorded:policy:decline-v2');
  });

  it('a policy document (schema-shaped, synthetic) loads into the gateway unchanged in meaning', () => {
    const doc = JSON.parse(
      readFileSync(
        new URL('../../../docs/integrations/partner-policy.example.synthetic.json', import.meta.url),
        'utf8',
      ),
    ) as Parameters<typeof policyFromDocument>[0];
    const p = policyFromDocument(doc);
    expect(evaluatePolicy(p, 'rates', [], NOW)).toEqual({
      allowed: false,
      ruleId: 'syn-rates',
      reason: 'policy_not_allowed',
    });
    expect(evaluatePolicy(p, 'decline', ['syn-decline'], NOW)).toEqual({
      allowed: true,
      ruleId: 'syn-decline',
    });
    expect(evaluatePolicy(p, 'accept', [], NOW)).toEqual({ allowed: true, ruleId: null });
  });

  it('superseded rules and rules not yet in effect do not apply', () => {
    const gw = setup();
    gw.addConnection(
      conn({
        tenantId: 'tenant-a',
        partnerId: 'intui',
        connectionId: 'c-intui-a-2',
        credentialId: 'cr-intui-a-2',
        profile: INTUI_LIVE_SUPPLIER,
        authorizedOperations: ['decline'],
      }),
    );
    const base = policy('NOT_ALLOWED', 'v1');
    const rule = base.operationRules[0];
    if (!rule) throw new Error('fixture');
    gw.setPolicy({ ...base, operationRules: [{ ...rule, verificationStatus: 'SUPERSEDED' }] });
    expect(gw.outbound('c-intui-a-2', op('decline', 's1'), NOW)).toMatchObject({ ok: true });
    gw.setPolicy({ ...base, operationRules: [{ ...rule, effectiveDate: '2027-01-01' }] });
    expect(gw.outbound('c-intui-a-2', op('decline', 's2'), NOW)).toMatchObject({ ok: true });
  });
});

describe('J.4 credential binding and scope', () => {
  const live = (connectionId: string, credentialId: string, extra: object = {}) =>
    conn({
      tenantId: 'tenant-a',
      partnerId: 'intui',
      connectionId,
      credentialId,
      profile: INTUI_LIVE_SUPPLIER,
      ...extra,
    });

  it('sharing a credential needs a partner-allowed sharing declaration, and the sharing is audited', () => {
    const gw = lab();
    expect(() => gw.addConnection(live('c-dup', 'cr-intui-a'))).toThrow(/sharing not declared/);
    gw.addCredential(
      cred({
        credentialId: 'cr-multi',
        tenantId: 'tenant-a',
        partnerId: 'intui',
        secretReference: 'ref:multi',
        purpose: 'MULTI_PURPOSE',
        allowedCapabilities: [...READ_SCOPE, 'CONFIRM'],
        sharing: { evidence: 'EV-SYNTHETIC', approvedBy: 'owner (test)' },
      }),
    );
    gw.addConnection(live('c-live-2', 'cr-multi', { authorizedOperations: ['accept'] }), NOW);
    gw.addConnection(
      conn({
        tenantId: 'tenant-a',
        partnerId: 'intui',
        connectionId: 'c-ro-2',
        credentialId: 'cr-multi',
        profile: INTUI_MIGRATION_READONLY,
        channel: 'poll',
        authorizedOperations: ['order_list'],
      }),
      NOW,
    );
    expect(gw.audit.map((a) => a.result)).toContain(
      'shared_with:c-live-2;evidence:EV-SYNTHETIC;approved_by:owner (test)',
    );
    // a read-only connection on a broader credential is allowed but recorded (separate credentials are preferred)
    expect(gw.audit.map((a) => a.result)).toContain('warning:scope_broader_than_read_only');
    // the migration connection still cannot mutate, whatever the shared credential allows
    expect(gw.outbound('c-ro-2', op('accept', 'x'), NOW)).toEqual({
      ok: false,
      reason: 'read_only_connection',
    });
  });

  it('tenant, partner, environment, purpose and scope must match the connection', () => {
    const gw = lab();
    gw.addCredential(
      cred({
        credentialId: 'cr-prod',
        tenantId: 'tenant-a',
        partnerId: 'intui',
        secretReference: 'r',
        environment: 'PRODUCTION',
      }),
    );
    gw.addCredential(
      cred({
        credentialId: 'cr-narrow',
        tenantId: 'tenant-a',
        partnerId: 'intui',
        secretReference: 'r2',
        allowedCapabilities: ['CONFIRM'],
      }),
    );
    expect(() => gw.addConnection(live('c1', 'cr-intui-b'))).toThrow(/another tenant/);
    expect(() => gw.addConnection(live('c2', 'cr-onway-a'))).toThrow(/another partner/);
    expect(() => gw.addConnection(live('c3', 'cr-prod'))).toThrow(/PRODUCTION, connection is SANDBOX/);
    expect(() => gw.addConnection(live('c4', 'cr-intui-a-migration'))).toThrow(
      /issued for MIGRATION_READONLY/,
    );
    expect(() =>
      gw.addConnection(live('c5', 'cr-narrow', { authorizedOperations: ['accept', 'driver_assignment'] })),
    ).toThrow(/scope does not cover DRIVER_UPDATE/);
  });

  it('a suspended credential stops inbound and outbound on every bound connection at once', () => {
    const gw = lab();
    gw.setCredentialStatus('cr-intui-a', 'SUSPENDED', NOW);
    const body = intuiBody();
    expect(gw.receive({ connectionId: 'c-intui-a', headers: intuiHeaders(body), body, now: NOW })[0]).toEqual(
      { outcome: 'rejected', reason: 'credential_inactive' },
    );
    expect(gw.outbound('c-intui-a', op('accept', 'k'), NOW)).toEqual({
      ok: false,
      reason: 'credential_inactive',
    });
    gw.setCredentialStatus('cr-intui-a', 'ACTIVE', NOW);
    expect(gw.outbound('c-intui-a', op('accept', 'k'), NOW)).toMatchObject({ ok: true });
  });
});

describe('J.4 (review fix) the same secret behind two bindings is sharing too', () => {
  it('never across tenants; within a tenant only with sharing declared on both bindings, audited', () => {
    const gw = lab();
    expect(() =>
      gw.addCredential(
        cred({
          credentialId: 'x-b',
          tenantId: 'tenant-b',
          partnerId: 'intui',
          secretReference: 'ref:intui-a',
        }),
      ),
    ).toThrow(/another tenant/);
    expect(() =>
      gw.addCredential(
        cred({
          credentialId: 'x-a',
          tenantId: 'tenant-a',
          partnerId: 'intui',
          secretReference: 'ref:intui-a',
        }),
      ),
    ).toThrow(/sharing not declared/);
    const sharing = { evidence: 'EV-SYNTHETIC', approvedBy: 'owner (test)' };
    gw.addCredential(
      cred({
        credentialId: 's1',
        tenantId: 'tenant-a',
        partnerId: 'intui',
        secretReference: 'ref:shared',
        sharing,
      }),
    );
    gw.addCredential(
      cred({
        credentialId: 's2',
        tenantId: 'tenant-a',
        partnerId: 'intui',
        secretReference: 'ref:shared',
        sharing,
      }),
      NOW,
    );
    expect(gw.audit.map((a) => a.result)).toContain('secret_shared_with:s1;evidence:EV-SYNTHETIC');
    // a binding is never silently replaced (tenant/secret would change under its connections)
    expect(() =>
      gw.addCredential(
        cred({
          credentialId: 'cr-intui-a',
          tenantId: 'tenant-b',
          partnerId: 'intui',
          secretReference: 'ref:other',
        }),
      ),
    ).toThrow(/already bound/);
  });
});

describe('J.3 (review fix) policy ties and dates', () => {
  const rule = (ruleId: string, permission: 'ALLOWED' | 'NOT_ALLOWED', effectiveDate = '2026-01-01') => ({
    ruleId,
    operation: 'decline' as const,
    permission,
    partnerId: 'intui',
    sourceDocument: 'synthetic',
    sourceClause: '§0',
    effectiveDate,
    verificationStatus: 'UNVERIFIED' as const,
  });
  it('on the same effective date the most restrictive rule wins, whatever the order', () => {
    const p = {
      partnerId: 'intui',
      policyVersion: 't',
      operationRules: [rule('a', 'ALLOWED'), rule('b', 'NOT_ALLOWED')],
    };
    expect(evaluatePolicy(p, 'decline', [], NOW)).toMatchObject({ allowed: false, ruleId: 'b' });
  });
  it('a malformed effective date is refused at configuration and never lifts a restriction', () => {
    const p = {
      partnerId: 'intui',
      policyVersion: 't',
      operationRules: [rule('c', 'NOT_ALLOWED', '2026-1-5')],
    };
    expect(() => lab().setPolicy(p)).toThrow(/invalid effective date in c/);
    expect(evaluatePolicy(p, 'decline', [], NOW)).toMatchObject({ allowed: false });
  });
});

describe('J.5 MIGRATION_READONLY = no external business-state mutation (not "HTTP GET")', () => {
  it('reads are allowed whatever the method (the order search is a POST); every mutation is blocked', () => {
    const gw = lab();
    expect(gw.outbound('c-intui-a-migration', op('order_list', 'l1'), NOW)).toMatchObject({
      ok: true,
      request: { method: 'POST', path: '/mock/orders/search' },
    });
    expect(gw.outbound('c-intui-a-migration', op('booking_get', 'g1'), NOW)).toMatchObject({
      ok: true,
      request: { method: 'GET' },
    });
    for (const kind of ALL_OPS.filter(isMutation))
      expect(gw.outbound('c-intui-a-migration', op(kind, `m-${kind}`), NOW)).toEqual({
        ok: false,
        reason: 'read_only_connection',
      });
  });

  it('a mutation built as GET by an adapter is still blocked on a read-only connection', () => {
    const getEverything: DistributionAdapter = {
      partnerId: 'intui',
      capabilities: mockIntuiHypothetical.capabilities,
      toPartnerRequest: (c) => ({ method: 'GET', path: `/x/${c.kind}`, body: null }),
    };
    const gw = new IntegrationGateway({ intui: mockIntuiHypothetical }, { intui: getEverything }, () => []);
    gw.addCredential(
      cred({
        credentialId: 'ro',
        tenantId: 't',
        partnerId: 'intui',
        secretReference: 'r',
        purpose: 'MIGRATION_READONLY',
        allowedCapabilities: READ_SCOPE,
      }),
    );
    gw.addConnection(
      conn({
        tenantId: 't',
        partnerId: 'intui',
        connectionId: 'ro-c',
        credentialId: 'ro',
        profile: INTUI_MIGRATION_READONLY,
        channel: 'poll',
        authorizedOperations: ['order_list'],
      }),
    );
    for (const kind of [
      'accept',
      'decline',
      'reseller_cancel',
      'rates',
      'availability',
      'driver_assignment',
    ] as const)
      expect(gw.outbound('ro-c', op(kind, kind), NOW)).toMatchObject({
        ok: false,
        reason: 'read_only_connection',
      });
    expect(gw.recordedRequests).toHaveLength(0);
  });

  it('the effect table classifies every operation and the read-only profile holds reads only', () => {
    expect(ALL_OPS.every((k) => ['READ', 'MUTATION'].includes(OPERATIONS[k].effect))).toBe(true);
    expect(INTUI_MIGRATION_READONLY.allowedOperations.some(isMutation)).toBe(false);
    for (const k of [
      'accept',
      'decline',
      'reseller_book',
      'reseller_cancel',
      'rates',
      'availability',
      'driver_assignment',
      'vehicle_assignment',
    ] as const)
      expect(isMutation(k), k).toBe(true);
    for (const k of ['order_list', 'booking_get', 'reseller_search', 'historical_export'] as const)
      expect(isMutation(k), k).toBe(false);
  });
});

describe('J.6 reconciliation strategy selection and production readiness', () => {
  it('selects by capability; a webhook ledger or settlement export alone is not safe', () => {
    expect(selectReconciliation(mockIntuiHypothetical.capabilities, [])).toEqual({
      available: ['ORDER_LIST', 'POLLING', 'WEBHOOK_LEDGER'],
      safe: 'ORDER_LIST',
    });
    const pushOnly = capabilityMap({ BOOKING_PUSH: 'SUPPORTED', WEBHOOKS: 'SUPPORTED' });
    expect(selectReconciliation(pushOnly, [])).toEqual({ available: ['WEBHOOK_LEDGER'], safe: null });
    expect(selectReconciliation(pushOnly, ['SETTLEMENT_EXPORT']).safe).toBeNull();
    expect(selectReconciliation(pushOnly, ['PARTNER_REPORT']).safe).toBe('PARTNER_REPORT');
  });

  it('a connector without a safe strategy cannot pass readiness; an unavailable strategy cannot be used', () => {
    const gw = lab();
    expect(gw.productionReadiness('c-onway-a')).toMatchObject({ ready: false, reconciliation: null });
    expect(gw.productionReadiness('c-onway-a').blockers).toContain('no_safe_reconciliation');
    expect(() => gw.reconcileWithPartner('c-onway-a', 'ORDER_LIST', [])).toThrow(/not available/);
    expect(gw.reconcileWithPartner('c-onway-a', 'WEBHOOK_LEDGER', []).pass).toBe(true);
  });

  it('the hypothetical Intui mock on a sandbox credential is never production-ready', () => {
    const r = lab().productionReadiness('c-intui-a');
    expect(r.ready).toBe(false);
    expect(r.blockers).toEqual(
      expect.arrayContaining(['payload_shape_not_documented', 'sandbox_environment']),
    );
    expect(r.reconciliation).toBe('ORDER_LIST');
  });

  it('a documented adapter on a production credential with a safe strategy passes the automated checks', () => {
    const documented: InboundAdapter = { ...mockIntuiHypothetical, payloadShape: 'DOCUMENTED' };
    const gw = new IntegrationGateway({ p: { ...documented, partnerId: 'p' } }, {}, () => []);
    gw.addCredential(
      cred({
        credentialId: 'pc',
        tenantId: 't',
        partnerId: 'p',
        secretReference: 'r',
        environment: 'PRODUCTION',
      }),
    );
    gw.addConnection(
      conn({
        tenantId: 't',
        partnerId: 'p',
        connectionId: 'pc-1',
        credentialId: 'pc',
        environment: 'PRODUCTION',
        profile: INTUI_LIVE_SUPPLIER,
        authorizedOperations: ['accept', 'order_list'],
      }),
    );
    expect(gw.productionReadiness('pc-1')).toEqual({
      ready: true,
      blockers: [],
      reconciliation: 'ORDER_LIST',
    });
  });
});
