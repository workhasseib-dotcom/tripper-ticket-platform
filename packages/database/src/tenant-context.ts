import type { ClientBase } from 'pg';

const inTransaction = new WeakSet<ClientBase>();

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export interface TenantContext {
  readonly tenantId: string;
  readonly membershipId?: string;
  readonly actorType: 'user' | 'ai' | 'system' | 'integration' | 'automation' | 'api_client'; // contracts ActorType
  readonly requestId: string;
}

/**
 * Runs `fn` in one transaction with the tenant context set transaction-locally (05 §1 rule 2): SET LOCAL via
 * set_config(..., true), never session SET, so a pooled connection cannot leak a tenant to the next request.
 * The context comes from the authenticated session, never from request input.
 */
export async function withTenant<T>(
  client: ClientBase,
  ctx: TenantContext,
  fn: () => Promise<T>,
): Promise<T> {
  if (!UUID.test(ctx.tenantId)) throw new Error('tenant id must be a canonical uuid');
  if (ctx.membershipId !== undefined && !UUID.test(ctx.membershipId))
    throw new Error('membership id must be a canonical uuid');
  // A nested call would COMMIT the outer transaction early; one tenant transaction per connection at a time.
  if (inTransaction.has(client)) throw new Error('withTenant cannot be nested on the same connection');
  inTransaction.add(client);
  try {
    return await run(client, ctx, fn);
  } finally {
    inTransaction.delete(client);
  }
}

async function run<T>(client: ClientBase, ctx: TenantContext, fn: () => Promise<T>): Promise<T> {
  await client.query('BEGIN');
  try {
    await client.query(
      `SELECT set_config('app.tenant_id', $1, true), set_config('app.membership_id', $2, true),
              set_config('app.actor_type', $3, true), set_config('app.request_id', $4, true)`,
      [ctx.tenantId, ctx.membershipId ?? '', ctx.actorType, ctx.requestId],
    );
    const result = await fn();
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}
