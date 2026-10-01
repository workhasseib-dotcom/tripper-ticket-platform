import { Catch, HttpException, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { Logger } from '@travel-os/observability';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { ProblemError, problem, type ProblemCode } from './problem.js';

/**
 * Framework and Fastify errors carry only a status: they map to the first code of that status in the closed list.
 * Application code raises ProblemError with the specific code. 405 and 415 are answered as 404 and 400.
 */
const BY_STATUS: Record<number, ProblemCode> = {
  400: 'malformed_request',
  401: 'unauthenticated',
  403: 'forbidden',
  404: 'not_found',
  405: 'not_found', // an unsupported method reveals nothing more than a missing route
  409: 'invalid_transition',
  412: 'version_conflict',
  413: 'payload_too_large',
  415: 'malformed_request',
  422: 'validation_failed',
  428: 'if_match_required',
  429: 'rate_limited',
  503: 'unavailable',
};

/** Every error leaves as application/problem+json; no stack traces, SQL or internal messages (CONVENTIONS §6). */
@Catch()
export class ProblemFilter implements ExceptionFilter {
  constructor(private readonly logger: Logger) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<FastifyRequest>();
    const reply = http.getResponse<FastifyReply>();

    let code: ProblemCode;
    let detail: string | undefined;
    if (exception instanceof ProblemError) {
      code = exception.code;
      detail = exception.detail;
    } else {
      const fromStatus =
        exception instanceof HttpException
          ? exception.getStatus()
          : typeof (exception as { statusCode?: unknown })?.statusCode === 'number'
            ? (exception as { statusCode: number }).statusCode
            : 500;
      code = BY_STATUS[fromStatus] ?? 'internal_error';
    }
    const body = problem(code, String(request.id), detail);
    const status = body.status;
    if (status >= 500) this.logger.error({ err: exception, request_id: request.id }, 'request failed');

    void reply
      .status(status)
      .header('content-type', 'application/problem+json; charset=utf-8')
      .send(JSON.stringify(body));
  }
}
