import type { AuthContext, AuthService, AuthenticatedSession, AuthorizationService } from '@travel-os/auth';

/** What the HTTP layer needs from the auth package (lets tests substitute it). */
export type AuthPort = Pick<
  AuthService,
  | 'login'
  | 'authenticate'
  | 'rotate'
  | 'logout'
  | 'verifyMfa'
  | 'beginTotpEnrollment'
  | 'confirmTotpEnrollment'
  | 'changePassword'
>;
export type AuthorizationPort = Pick<AuthorizationService, 'require'>;

declare module 'fastify' {
  interface FastifyRequest {
    /** Set by AuthGuard from the verified session only. Never from headers, query or body. */
    auth?: AuthContext;
    /** Context plus the session proof the database requires for account operations. Never serialized or logged. */
    authSession?: AuthenticatedSession;
  }
}
