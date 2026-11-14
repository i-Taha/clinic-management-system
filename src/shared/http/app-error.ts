export type FieldErrors = Record<string, string[]>;

export const ErrorCode = {
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  PASSWORD_POLICY: 'PASSWORD_POLICY',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  SESSION_EXPIRED: 'SESSION_EXPIRED',
  FORBIDDEN: 'FORBIDDEN',
  CSRF_INVALID: 'CSRF_INVALID',
  PASSWORD_CHANGE_REQUIRED: 'PASSWORD_CHANGE_REQUIRED',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  INVALID_STATE: 'INVALID_STATE',
  BUSINESS_RULE_VIOLATION: 'BUSINESS_RULE_VIOLATION',
  ACCOUNT_LOCKED: 'ACCOUNT_LOCKED',
  RATE_LIMITED: 'RATE_LIMITED',
  SERVER_BUSY: 'SERVER_BUSY',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  MODULE_DISABLED: 'MODULE_DISABLED',
  MODULE_DEGRADED: 'MODULE_DEGRADED',
  NOT_IMPLEMENTED: 'NOT_IMPLEMENTED',
} as const;

export type ErrorCodeValue = (typeof ErrorCode)[keyof typeof ErrorCode] | (string & {});

/** Typed application error mapped to an HTTP status and envelope by the central error handler. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCodeValue,
    message: string,
    readonly fieldErrors?: FieldErrors,
    readonly extra?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'AppError';
  }

  static Validation(message: string, fieldErrors?: FieldErrors): AppError {
    return new AppError(400, ErrorCode.VALIDATION_FAILED, message, fieldErrors);
  }
  static Unauthenticated(message = 'Authentication required'): AppError {
    return new AppError(401, ErrorCode.UNAUTHENTICATED, message);
  }
  static SessionExpired(): AppError {
    return new AppError(401, ErrorCode.SESSION_EXPIRED, 'Your session has expired. Please sign in again.');
  }
  static Forbidden(message = 'You do not have permission to perform this action'): AppError {
    return new AppError(403, ErrorCode.FORBIDDEN, message);
  }
  static CsrfInvalid(): AppError {
    return new AppError(403, ErrorCode.CSRF_INVALID, 'Invalid or missing CSRF token');
  }
  static NotFound(message = 'Resource not found'): AppError {
    return new AppError(404, ErrorCode.NOT_FOUND, message);
  }
  static Conflict(code: ErrorCodeValue, message: string, extra?: Record<string, unknown>): AppError {
    return new AppError(409, code, message, undefined, extra);
  }
  static BusinessRule(rule: string, message: string): AppError {
    return new AppError(422, ErrorCode.BUSINESS_RULE_VIOLATION, message, undefined, { rule });
  }
  static NotImplemented(feature: string): AppError {
    return new AppError(501, ErrorCode.NOT_IMPLEMENTED, `${feature} is not implemented yet`);
  }
}
