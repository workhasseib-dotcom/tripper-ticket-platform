import { Controller, Get, Header, Inject } from '@nestjs/common';
import type { Pool } from 'pg';
import { ProblemError } from './problem.js';
import { PG_POOL } from './tokens.js';

/**
 * Liveness and readiness for the orchestrator. Not part of the public surfaces: the load balancer exposes only
 * /auth, /console, /field, /portal, /partner and /hooks (18-DEPLOYMENT). Answers reveal no versions or hosts.
 */
@Controller('health')
export class HealthController {
  constructor(@Inject(PG_POOL) private readonly pool: Pool) {}

  @Get('live')
  @Header('cache-control', 'no-store')
  live(): { status: 'ok' } {
    return { status: 'ok' };
  }

  @Get('ready')
  @Header('cache-control', 'no-store')
  async ready(): Promise<{ status: 'ok' }> {
    try {
      await this.pool.query('SELECT 1'); // bounded by the pool's connection and query timeouts
      return { status: 'ok' };
    } catch {
      throw new ProblemError('unavailable', 'a dependency is not ready');
    }
  }
}
