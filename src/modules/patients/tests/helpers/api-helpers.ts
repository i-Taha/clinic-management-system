import request from 'supertest';
import type { TestKit } from './test-kit';
import { ValidPatient } from './test-kit';

export interface Caller {
  get(path: string): request.Test;
  post(path: string): request.Test;
  patch(path: string): request.Test;
  del(path: string): request.Test;
}

/** supertest wrapper that signs the request in as the given role (see ROLE_PERMISSIONS). */
export function As(kit: TestKit, role: string): Caller {
  const base = request(kit.app);
  return {
    get: (path) => base.get(`/api/v1${path}`).set('x-test-role', role),
    post: (path) => base.post(`/api/v1${path}`).set('x-test-role', role),
    patch: (path) => base.patch(`/api/v1${path}`).set('x-test-role', role),
    del: (path) => base.delete(`/api/v1${path}`).set('x-test-role', role),
  };
}

export interface RegisteredPatient {
  id: string;
  mrn: string;
}

/** Registers a patient as the receptionist and returns its id and MRN. */
export async function Register(
  kit: TestKit,
  overrides: Record<string, unknown> = {},
): Promise<RegisteredPatient> {
  const response = await As(kit, 'receptionist').post('/patients').send(ValidPatient(overrides));
  if (response.status !== 201)
    throw new Error(`register failed: ${response.status} ${JSON.stringify(response.body)}`);
  return { id: response.body.data.id as string, mrn: response.body.data.mrn as string };
}
