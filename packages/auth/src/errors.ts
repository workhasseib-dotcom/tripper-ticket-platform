/**
 * Public failure vocabulary. Messages are deliberately generic: the HTTP layer maps these to the closed problem
 * codes (`unauthenticated`, `session_expired`, `forbidden`, `step_up_required`) and never echoes a reason, so a
 * caller cannot learn whether an account, a tenant or a session exists.
 */
export class AuthError extends Error {
  constructor(
    readonly code:
      'unauthenticated' | 'session_expired' | 'forbidden' | 'step_up_required' | 'invalid_request',
    message: string,
  ) {
    super(message);
    this.name = 'AuthError';
  }
}

/** Wrong credentials, unknown account, unknown tenant, disabled account, locked account: all indistinguishable. */
export class InvalidCredentialsError extends AuthError {
  constructor() {
    super('unauthenticated', 'invalid credentials');
    this.name = 'InvalidCredentialsError';
  }
}

export class UnauthenticatedError extends AuthError {
  constructor() {
    super('unauthenticated', 'authentication required');
    this.name = 'UnauthenticatedError';
  }
}

export class SessionExpiredError extends AuthError {
  constructor() {
    super('session_expired', 'session expired');
    this.name = 'SessionExpiredError';
  }
}

export class ForbiddenError extends AuthError {
  constructor(readonly reason: string) {
    super('forbidden', 'forbidden');
    this.name = 'ForbiddenError';
  }
}

export class StepUpRequiredError extends AuthError {
  constructor() {
    super('step_up_required', 'multi-factor authentication required');
    this.name = 'StepUpRequiredError';
  }
}

/** Input that can never be valid (weak password, malformed code); safe to describe to the caller. */
export class InvalidRequestError extends AuthError {
  constructor(message: string) {
    super('invalid_request', message);
    this.name = 'InvalidRequestError';
  }
}
