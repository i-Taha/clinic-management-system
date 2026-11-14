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
    const parserError = error as BodyParserError;
    if (parserError?.type === 'entity.too.large') {
      res.status(413).json(
        BuildErrorEnvelope(requestId, {
          code: ErrorCode.VALIDATION_FAILED,
          message: 'Request body too large',
        }),
      );
      return;
    }
    if (parserError?.type === 'entity.parse.failed') {
      res.status(400).json(
        BuildErrorEnvelope(requestId, {
          code: ErrorCode.VALIDATION_FAILED,
          message: 'Malformed JSON body',
        }),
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
