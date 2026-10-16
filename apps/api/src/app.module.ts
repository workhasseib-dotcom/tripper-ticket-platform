import { Module, type DynamicModule } from '@nestjs/common';
import type { Pool } from 'pg';
import type { ApiConfig } from './config.js';
import {
  AuthController,
  AuthGuard,
  AUTHORIZATION,
  AUTH_SERVICE,
  type AuthPort,
  type AuthorizationPort,
} from './auth/index.js';
import { HealthController } from './health.controller.js';
import { API_CONFIG, PG_POOL } from './tokens.js';

// Nest modules are classes by design; the static factory keeps configuration explicit.
@Module({})
// eslint-disable-next-line @typescript-eslint/no-extraneous-class
export class AppModule {
  static register(
    config: ApiConfig,
    pool: Pool,
    auth?: { readonly service: AuthPort; readonly authorization: AuthorizationPort },
  ): DynamicModule {
    return {
      module: AppModule,
      // The /auth surface exists only when an auth service is composed in (main.ts always does).
      controllers: auth ? [HealthController, AuthController] : [HealthController],
      providers: [
        { provide: API_CONFIG, useValue: config },
        { provide: PG_POOL, useValue: pool },
        ...(auth
          ? [
              { provide: AUTH_SERVICE, useValue: auth.service },
              { provide: AUTHORIZATION, useValue: auth.authorization },
              AuthGuard,
            ]
          : []),
      ],
      exports: auth ? [AUTH_SERVICE, AUTHORIZATION, AuthGuard] : [],
    };
  }
}
