import type { Request, Router } from 'express';
import { AppError, GetValidated } from '../../../shared/http';
import { DispenseSchema, IdempotencyKeySchema, type DispenseInput } from '../validation/stock-schemas';
import { ActorFrom, type RouteDeps } from './route-support';

function ReadIdempotencyKey(req: Request): string | undefined {
  const header = req.header('Idempotency-Key');
  if (header === undefined) return undefined;
  const parsed = IdempotencyKeySchema.safeParse(header);
  if (!parsed.success) {
    throw AppError.Validation('Validation failed', {
      'Idempotency-Key': [parsed.error.issues[0]?.message ?? 'Invalid Idempotency-Key'],
    });
  }
  return parsed.data;
}

/** US-INV-004: dispense worklist and dispensing (inventory.dispense only). */
export function RegisterDispensationRoutes(router: Router, { ctx, services }: RouteDeps): void {
  const { Authorize, Validate, SendOk } = ctx.http;

  router.get('/dispensations/worklist', Authorize('inventory.dispense'), (req, res) => {
    SendOk(res, services.worklist.Get(ActorFrom(req)));
  });

  router.post(
    '/dispensations',
    Authorize('inventory.dispense'),
    Validate({ body: DispenseSchema }),
    (req, res) => {
      const { body } = GetValidated<DispenseInput>(req);
      const { idempotencyKey, ...input } = body;
      const key = ReadIdempotencyKey(req) ?? idempotencyKey;
      const result = services.dispense.Dispense(ActorFrom(req), input, key);
      SendOk(res, result, {}, result.replayed ? 200 : 201);
    },
  );
}
