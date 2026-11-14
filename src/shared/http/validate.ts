import type { Request, RequestHandler } from 'express';
import type { ZodType } from 'zod';
import { AppError, type FieldErrors } from './app-error';

export interface ValidationSchemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

function ToFieldErrors(
  issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }>,
): FieldErrors {
  const fieldErrors: FieldErrors = {};
  for (const issue of issues) {
    const key = issue.path.length > 0 ? issue.path.map(String).join('.') : '_';
    (fieldErrors[key] ??= []).push(issue.message);
  }
  return fieldErrors;
}

/**
 * Validates body/query/params with Zod. Parsed (trimmed, coerced) values are stored in res.locals.validated;
 * handlers read them with GetValidated. Use `.strict()` object schemas so unknown keys are rejected.
 */
export function Validate(schemas: ValidationSchemas): RequestHandler {
  return (req, res, next) => {
    const validated: NonNullable<typeof res.locals.validated> = {};
    const allErrors: FieldErrors = {};
    for (const part of ['params', 'query', 'body'] as const) {
      const schema = schemas[part];
      if (!schema) continue;
      const source: unknown = part === 'body' ? (req.body ?? {}) : req[part];
      const result = schema.safeParse(source);
      if (result.success) {
        validated[part] = result.data;
      } else {
        const prefix = part === 'body' ? '' : `${part}.`;
        for (const [key, messages] of Object.entries(ToFieldErrors(result.error.issues))) {
          allErrors[`${prefix}${key}`] = messages;
        }
      }
    }
    if (Object.keys(allErrors).length > 0) {
      return next(AppError.Validation('Validation failed', allErrors));
    }
    res.locals.validated = validated;
    return next();
  };
}

/** Typed accessor for validated request parts (set by Validate). */
export function GetValidated<TBody = unknown, TQuery = unknown, TParams = unknown>(
  req: Request,
): { body: TBody; query: TQuery; params: TParams } {
  const validated = req.res?.locals.validated ?? {};
  return {
    body: validated.body as TBody,
    query: validated.query as TQuery,
    params: validated.params as TParams,
  };
}
