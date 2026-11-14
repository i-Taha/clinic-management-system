import type { Response } from 'express';
import type { FieldErrors } from './app-error';

export interface ResponseMeta {
  requestId?: string;
  page?: number;
  pageSize?: number;
  total?: number;
  [extra: string]: unknown;
}

export interface ErrorBody {
  code: string;
  message: string;
  fieldErrors?: FieldErrors;
  [extra: string]: unknown;
}

export interface Envelope<T> {
  success: boolean;
  data: T | null;
  error: ErrorBody | null;
  meta: ResponseMeta;
}

/** Sends `{ success: true, data, error: null, meta }` (API spec section 1). */
export function SendOk<T>(res: Response, data: T, meta: ResponseMeta = {}, status = 200): void {
  const body: Envelope<T> = {
    success: true,
    data,
    error: null,
    meta: { requestId: res.req.requestId, ...meta },
  };
  res.status(status).json(body);
}

export function BuildErrorEnvelope(requestId: string, error: ErrorBody): Envelope<never> {
  return { success: false, data: null, error, meta: { requestId } };
}
