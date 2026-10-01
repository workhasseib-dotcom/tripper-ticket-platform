import { Module, type DynamicModule } from '@nestjs/common';
import type { Pool } from 'pg';
import type { ApiConfig } from './config.js';
import { HealthController } from './health.controller.js';
import { API_CONFIG, PG_POOL } from './tokens.js';

// Nest modules are classes by design; the static factory keeps configuration explicit.
@Module({})
// eslint-disable-next-line @typescript-eslint/no-extraneous-class
export class AppModule {
  static register(config: ApiConfig, pool: Pool): DynamicModule {
    return {
      module: AppModule,
      controllers: [HealthController],
      providers: [
        { provide: API_CONFIG, useValue: config },
        { provide: PG_POOL, useValue: pool },
      ],
    };
  }
}
