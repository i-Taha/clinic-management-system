import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { GetLogger } from '../logger';
import { AppError, ErrorCode } from './app-error';
import { BuildErrorEnvelope } from './envelope';

const logger = GetLogger('http');

interface BodyParserError {
  type?: string;
  status?: number;
}

/** True for malformed percent-encoding in a URL (router decode failure raises a URIError with status 400). */
function IsUriDecodeError(error: unknown): boolean {
  return error instanceof URIError || (error as { code?: string } | null)?.code === 'DECODE_FAILED';
}

/**
 * True when the error was caused by the client request (typed 4xx, Zod, URI decode, body-parser) and therefore
 * must not count as a module fault for the circuit breaker (F-01).
 */
export function IsClientCausedError(error: unknown): boolean {
  if (error instanceof AppError) return error.status < 500;
  if (error instanceof ZodError || IsUriDecodeError(error)) return true;
  const { type, status } = (error ?? {}) as BodyParserError;
  return type === 'entity.too.large' || type === 'entity.parse.failed' || IsClientStatus(status);
}

function IsClientStatus(status: number | undefined): boolean {
  return typeof status === 'number' && status >= 400 && status < 500;
}

function DescribeParserError(error: unknown): { status: number; message: string } | null {
  const type = (error as BodyParserError | null)?.type;
  if (type === 'entity.too.large') return { status: 413, message: 'Request body too large' };
  if (type === 'entity.parse.failed') return { status: 400, message: 'Malformed JSON body' };
  return null;
}

/** 404 for unknown API routes. */
export function ApiNotFound(): RequestHandler {
  return (req, _res, next) => next(AppError.NotFound(`No route for ${req.method} ${req.path}`));
}

/**
 * Central error handler (architecture 3.1 step 5): typed AppError -> status/code; Zod/body-parser errors -> 400/413;
 * anything else -> 500 INTERNAL_ERROR with the requestId only. Never exposes stack traces or PHI (G-06).
 */
export function ErrorHandler(): ErrorRequestHandler {
  return (error, req, res, _next) => {
    const requestId = req.requestId ?? 'unknown';
    if (error instanceof AppError) {
      res.status(error.status).json(
        BuildErrorEnvelope(requestId, {
          code: error.code,
          message: error.message,
          ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
          ...(error.extra ?? {}),
        }),
      );
      return;
    }
    if (error instanceof ZodError) {
      res
        .status(400)
        .json(
          BuildErrorEnvelope(requestId, { code: ErrorCode.VALIDATION_FAILED, message: 'Validation failed' }),
        );
      return;
    }
    if (IsUriDecodeError(error)) {
      res
        .status(400)
        .json(
          BuildErrorEnvelope(requestId, { code: ErrorCode.VALIDATION_FAILED, message: 'Malformed request path' }),
        );
      return;
    }
    const parserFailure = DescribeParserError(error);
    if (parserFailure) {
      res.status(parserFailure.status).json(
        BuildErrorEnvelope(requestId, { code: ErrorCode.VALIDATION_FAILED, message: parserFailure.message }),
      );
      return;
    }
    logger.Error('unhandled error', {
      requestId,
      route: `${req.method} ${req.path}`,
      error: error instanceof Error ? `${error.name}: ${error.message}` : 'unknown',
    });
    res.status(500).json(
      BuildErrorEnvelope(requestId, {
        code: ErrorCode.INTERNAL_ERROR,
        message: 'An unexpected error occurred.',
      }),
    );
  };
}
